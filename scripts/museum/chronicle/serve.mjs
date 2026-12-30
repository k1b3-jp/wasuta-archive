import { createServer } from "node:http";
import { readFileSync, statSync, createReadStream } from "node:fs";
import { root } from "./catalog.mjs";
const assets = new Set(JSON.parse(readFileSync(root + "assets.json")));
createServer((req, res) => {
	const path = req.url.split("?")[0],
		name = path === "/" ? "index.html" : path.slice(1);
	res.setHeader("Cache-Control", "private, no-store");
	res.setHeader("X-Content-Type-Options", "nosniff");
	res.setHeader("X-Robots-Tag", "noindex, nofollow");
	if (!["GET", "HEAD"].includes(req.method)) {
		res.writeHead(405);
		res.end();
		return;
	}
	const file = root + "web/" + name;
	const info = assets.has(name) && statSync(file, { throwIfNoEntry: false });
	if (!info || !info.isFile()) {
		res.writeHead(404);
		res.end();
		return;
	}
	res.writeHead(200, {
		"Content-Type":
			name === "index.html"
				? "text/html; charset=utf-8"
				: name.endsWith(".jpg")
					? "image/jpeg"
					: "application/gzip",
		"Content-Length": info.size,
	});
	if (req.method === "HEAD") res.end();
	else
		createReadStream(file)
			.on("error", () => res.destroy())
			.pipe(res);
}).listen(
	Number(process.env.PORT || 3000),
	process.env.HOST || "127.0.0.1",
	() => console.log("Chronicle preview ready"),
);
