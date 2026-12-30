import { createServer } from "node:http";
import { readFile, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { BadRequest, catalog, search, selections, change } from "./db.mjs";
import { player, render, wallData } from "./listening/build.mjs";

const local = new URL("../../../.local/museum/", import.meta.url);
const host = "127.0.0.1:4317";
const assets = new Set([
	"three.module.js",
	"three.core.js",
	"paper-cat.js",
	"paper-scenery.js",
	"gallery.js",
	"addons/renderers/CSS3DRenderer.js",
	"exhibition-catalog.js",
	"exhibition-catalog.json",
	"addons/loaders/GLTFLoader.js",
	"addons/utils/BufferGeometryUtils.js",
	"addons/utils/SkeletonUtils.js",
	"museum.glb",
]);
const prototype = new URL("exhibition-prototype.html", local);
const hasGallery = await access(prototype).then(
	() => true,
	() => false,
);

async function exhibition(tour) {
	const html = await readFile(prototype, "utf8");
	const start = html.indexOf("<script>\nconst dialog");
	if (start < 0) throw Error("Gallery template changed");
	const rows = JSON.stringify(await selections()).replaceAll("<", "\\u003c");
	const page =
		html.slice(0, start) +
		`<script type="application/json" id="selections">${rows}</script><script type="application/json" id="listening-data">${wallData}</script><script src="/wall.js"></script>` +
		html.slice(start);
	if (!tour) return page;
	return page
		.replace("<header>", '<link rel="stylesheet" href="/tour.css"><header>')
		.replace(
			'<script type="module" src="./gallery.js"></script><script type="module" src="./exhibition-catalog.js"></script>',
			'<script type="module" src="/tour.js"></script>',
		);
}

async function handle(req, res) {
	const send = (status, data = "", type = "text/plain") => {
		res.writeHead(status, { "Content-Type": type + "; charset=utf-8" });
		res.end(data);
	};
	const json = (value) => send(200, JSON.stringify(value), "application/json");
	res.setHeader("Cache-Control", "private, no-store, max-age=0");
	res.setHeader("Referrer-Policy", "no-referrer");
	res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
	res.setHeader("X-Content-Type-Options", "nosniff");
	res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
	res.setHeader(
		"Content-Security-Policy",
		`default-src 'none'; ${req.url === "/listening/" ? "frame-src https://embed.music.apple.com;" : ""} base-uri 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' ${["/gallery/", "/visit/"].includes(req.url) ? "'unsafe-inline'" : ""}; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://stat.ameba.jp https://img.imageimg.net https://tws-tws.com`,
	);
	if (
		req.socket.remoteAddress !== "127.0.0.1" ||
		req.headers.host !== host ||
		req.headers.forwarded ||
		Object.keys(req.headers).some((k) => k.startsWith("x-forwarded-")) ||
		(req.headers.origin && req.headers.origin !== "http://" + host)
	)
		return send(403);
	if (req.method === "GET") {
		if (req.url === "/listening/")
			return send(200, await render(), "text/html");
		if (req.url === "/listening/player.js")
			return send(200, player, "text/javascript");
		if (req.url === "/")
			return send(
				200,
				await readFile(new URL("index.html", import.meta.url)),
				"text/html",
			);
		if (
			["/app.js", "/wall.js", "/room.css", "/tour.js", "/tour.css"].includes(
				req.url,
			)
		) {
			return send(
				200,
				await readFile(new URL(req.url.slice(1), import.meta.url)),
				req.url.endsWith("js") ? "text/javascript" : "text/css",
			);
		}
		if (hasGallery && ["/gallery/", "/visit/"].includes(req.url))
			return send(200, await exhibition(req.url === "/visit/"), "text/html");
		const name = req.url.match(/^\/(?:gallery|visit)\/(.+)$/)?.[1];
		if (hasGallery && assets.has(name))
			return send(
				200,
				await readFile(new URL(name, local)),
				name.endsWith("glb")
					? "model/gltf-binary"
					: name.endsWith("json")
						? "application/json"
						: "text/javascript",
			);
		return send(404);
	}
	if (
		req.method !== "POST" ||
		req.headers.origin !== "http://" + host ||
		req.headers["content-type"] !== "application/json" ||
		req.headers["x-reading-room"] !== "1"
	)
		return send(403);
	let raw = "";
	req.setEncoding("utf8");
	for await (const part of req) {
		raw += part;
		if (raw.length > 4096) return send(413);
	}
	let input;
	try {
		input = JSON.parse(raw);
	} catch {
		return send(400);
	}
	if (!input || typeof input !== "object" || Array.isArray(input))
		return send(400);
	switch (req.url) {
		case "/catalog":
			return json({ ...(await catalog()), hasGallery });
		case "/search":
			return json(await search(input));
		case "/wall":
			return json(await selections());
		case "/save":
		case "/remove":
			return json({ changed: await change(input, req.url === "/remove") });
		default:
			return send(404);
	}
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
	if (process.env.NODE_ENV === "production")
		throw Error("Local editorial preview only");
	await catalog();
	createServer((req, res) =>
		handle(req, res).catch((err) => {
			res.writeHead(err instanceof BadRequest ? 400 : 503);
			res.end();
		}),
	).listen(4317, "127.0.0.1", () =>
		console.log("わーすた史料館・編集用 http://" + host + "/"),
	);
}
