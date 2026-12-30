import { readFileSync as read, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";
const root = resolve(".local/museum/atrium") + "/";
const deps = resolve(".local/museum/checks/node_modules");
const rooms = JSON.parse(read(root + "catalog.json"));
const pictures = {};
for (const r of rooms) {
	const refs = [
		...r.works.flatMap((w) => w.photos),
		...r.voices.flatMap((v) => v.posts.flatMap((p) => p.images)),
	];
	for (const p of refs)
		pictures[p.key] ??= read(root + "proofs/" + p.key + ".jpg").toString(
			"base64",
		);
	if (r.art.some((a) => !pictures[a.key])) throw Error(r.title);
}
const hall = gzipSync(read(root + "hall.glb"), { level: 6 }).toString("base64");
const views = ["回廊の全景", "上から見た企画室", ...rooms.map((r) => r.title)]
	.map((t, i) => {
		const path = root + "still" + i + ".jpg";
		return existsSync(path)
			? "<figure><figcaption>" +
					t +
					'</figcaption><img src="data:image/jpeg;base64,' +
					read(path).toString("base64") +
					'" alt="' +
					t +
					'"></figure>'
			: "";
	})
	.join("");
const code = createRequire(import.meta.url)(resolve(deps, "esbuild")).buildSync(
	{
		entryPoints: ["scripts/museum/atrium/visit.js"],
		bundle: true,
		format: "iife",
		minify: true,
		write: false,
		target: "es2020",
		nodePaths: [deps],
	},
).outputFiles[0].text;
const file = read(new URL("./hall.html", import.meta.url), "utf8")
	.replace("<!--views-->", () => views)
	.replace("<!--data-->", () =>
		JSON.stringify({ rooms, hall, pictures }).replaceAll("<", "\\u003c"),
	)
	.replace("/*bundle*/", () => code.replace(/<\/script/gi, "<\\/script"))
	.replace(
		"</html>",
		() =>
			"<!--\n" + read(resolve(deps, "three/LICENSE"), "utf8") + "-->\n</html>",
	);
writeFileSync(root + "Wasuta-Rotunda.html", file);
console.log(
	Object.keys(pictures).length,
	"photos",
	Math.ceil(file.length / 1024),
	"KiB",
);
