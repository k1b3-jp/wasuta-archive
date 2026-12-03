import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { execFile } from "node:child_process";

const execFileAsync = promisify(execFile);
const required = [
	"SUPABASE_ACCESS_TOKEN",
	"SUPABASE_PROJECT_REF",
	"R2_ACCOUNT_ID",
	"R2_BUCKET",
	"AWS_ACCESS_KEY_ID",
	"AWS_SECRET_ACCESS_KEY",
];
for (const name of required) {
	if (!process.env[name]) throw new Error(`Missing required environment variable: ${name}`);
}

const projectRef = process.env.SUPABASE_PROJECT_REF;
const supabaseUrl = `https://${projectRef}.supabase.co`;
const endpoint = `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
const bucket = process.env.R2_BUCKET;
const timestamp = new Date().toISOString().replaceAll(":", "-").replace(/\.\d{3}Z$/, "Z");
const manifestKey = `storage/manifests/${timestamp.slice(0, 4)}/${timestamp.slice(5, 7)}/storage-manifest-${timestamp}.tsv`;
const requestTimeout = 60_000;
const concurrency = 8;

async function aws(args, options = {}) {
	return execFileAsync("aws", [...args, "--endpoint-url", endpoint], {
		maxBuffer: 16 * 1024 * 1024,
		...options,
	});
}

async function getStorageKey() {
	const response = await fetch(
		`https://api.supabase.com/v1/projects/${projectRef}/api-keys?reveal=true`,
		{ headers: { Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}` }, signal: AbortSignal.timeout(requestTimeout) },
	);
	if (!response.ok) throw new Error(`Could not get Supabase API keys (${response.status})`);
	const keys = await response.json();
	const key = keys.find((item) => item.name === "service_role")?.api_key
		?? keys.find((item) => item.type === "secret")?.api_key;
	if (!key) throw new Error("No service_role or secret API key was returned by Supabase");
	return key;
}

async function getLatestManifest() {
	const { stdout } = await aws([
		"s3api", "list-objects-v2", "--bucket", bucket,
		"--prefix", "storage/manifests/", "--output", "json",
	]);
	const objects = JSON.parse(stdout).Contents ?? [];
	const latest = objects.map((item) => item.Key).sort().at(-1);
	if (!latest) return { entries: new Map(), key: null };
	const { stdout: body } = await aws(["s3", "cp", `s3://${bucket}/${latest}`, "-"]);
	const entries = new Map();
	for (const line of body.split(/\r?\n/)) {
		const [first, second, third] = line.split("\t");
		if (!first || !second) continue;
		// Version 2 stores hash, remote updated_at, and path. Older manifests stored hash and path.
		entries.set(third ? third : second, {
			hash: first,
			updatedAt: third ? second : null,
		});
	}
	return { entries, key: latest };
}

function legacyTimestamp(key) {
	const match = key?.match(/storage-manifest-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})Z/);
	return match ? `${match[1]}T${match[2]}:${match[3]}:${match[4]}Z` : null;
}

async function listObjects(apiKey) {
	const objects = [];
	const folders = [""];
	const visitedFolders = new Set();
	for (const prefix of folders) {
		if (visitedFolders.has(prefix)) continue;
		visitedFolders.add(prefix);
		for (let offset = 0; ; offset += 100) {
			console.log(`Listing Storage folder ${prefix || "/"} (offset ${offset})`);
			const response = await fetch(`${supabaseUrl}/storage/v1/object/list/event_pics`, {
				method: "POST",
				headers: {
					apikey: apiKey,
					Authorization: `Bearer ${apiKey}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({ prefix, limit: 100, offset, sortBy: { column: "name", order: "asc" } }),
				signal: AbortSignal.timeout(requestTimeout),
			});
			if (!response.ok) throw new Error(`Storage object listing failed (${response.status})`);
			const page = await response.json();
			for (const item of page) {
				if (!item.name) continue;
				const path = prefix ? `${prefix}/${item.name}` : item.name;
				if (item.id === null || item.id === undefined) folders.push(path);
				else if (item.updated_at) objects.push({ ...item, name: path });
			}
			console.log(`Listed ${page.length} entries from ${prefix || "/"}; ${objects.length} files discovered`);
			if (page.length < 100) break;
		}
	}
	return objects;
}

async function downloadObject(apiKey, name) {
	const encodedName = name.split("/").map(encodeURIComponent).join("/");
	const response = await fetch(`${supabaseUrl}/storage/v1/object/event_pics/${encodedName}`, {
		headers: { apikey: apiKey, Authorization: `Bearer ${apiKey}` },
		signal: AbortSignal.timeout(requestTimeout),
	});
	if (!response.ok) throw new Error(`Storage download failed for ${name} (${response.status})`);
	return Buffer.from(await response.arrayBuffer());
}

const apiKey = await getStorageKey();
const { entries: previous, key: previousKey } = await getLatestManifest();
const cutoff = legacyTimestamp(previousKey);
const objects = await listObjects(apiKey);
if (objects.length === 0) throw new Error("No objects were found in event_pics");
console.log(`Discovered ${objects.length} Storage objects; processing with concurrency ${concurrency}`);

const manifest = new Array(objects.length);
let downloaded = 0;
let reused = 0;
let nextIndex = 0;
let completed = 0;
async function worker() {
	while (nextIndex < objects.length) {
		const index = nextIndex++;
		const object = objects[index];
		const path = `event_pics/${object.name}`;
		const old = previous.get(path);
		const unchanged = old && (old.updatedAt
			? old.updatedAt === object.updated_at
			: cutoff && new Date(object.updated_at) <= new Date(cutoff));
		let hash;
		if (unchanged) {
			hash = old.hash;
			reused++;
		} else {
			const contents = await downloadObject(apiKey, object.name);
			hash = createHash("sha256").update(contents).digest("hex");
			const objectKey = `storage/objects/${hash.slice(0, 2)}/${hash}`;
			const localFile = join("storage", path);
			await mkdir(dirname(localFile), { recursive: true });
			await writeFile(localFile, contents);
			try {
				await aws(["s3api", "head-object", "--bucket", bucket, "--key", objectKey]);
			} catch {
				await aws(["s3", "cp", localFile, `s3://${bucket}/${objectKey}`, "--only-show-errors"]);
			}
			downloaded++;
		}
		manifest[index] = `${hash}\t${object.updated_at}\t${path}`;
		completed++;
		if (completed % 100 === 0 || completed === objects.length) {
			console.log(`Processed ${completed}/${objects.length} Storage objects (${downloaded} downloaded, ${reused} reused)`);
		}
	}
}
await Promise.all(Array.from({ length: Math.min(concurrency, objects.length) }, () => worker()));

const manifestFile = "storage-manifest.tsv";
await writeFile(manifestFile, `${manifest.join("\n")}\n`);
await aws([
	"s3", "cp", manifestFile, `s3://${bucket}/${manifestKey}`,
	"--content-type", "text/tab-separated-values", "--only-show-errors",
]);
if (process.env.GITHUB_OUTPUT) {
	await writeFile(process.env.GITHUB_OUTPUT, `manifest_key=${manifestKey}\n`, { flag: "a" });
}
console.log(`Storage backup complete: ${objects.length} objects; ${downloaded} downloaded, ${reused} reused`);
console.log(`Manifest: ${manifestKey}`);
