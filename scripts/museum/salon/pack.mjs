import { rooms } from "./program.mjs";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";

const base = resolve(".local/museum/salon");
const deps = resolve(".local/museum/checks/node_modules");
const { buildSync } = createRequire(import.meta.url)(resolve(deps, "esbuild"));
const code = buildSync({
	entryPoints: ["scripts/museum/salon/visit.js"],
	nodePaths: [deps],
	bundle: true,
	write: false,
	minify: true,
	format: "iife",
	target: "es2020",
}).outputFiles[0].text;
const models = rooms.map((_, i) =>
	gzipSync(readFileSync(resolve(base, "room" + (i + 1) + ".glb")), {
		level: 7,
	}).toString("base64"),
);
const fallback = rooms
	.map(({ title, years }, i) => {
		const path = resolve(base, "view" + (i + 1) + ".jpg");
		return existsSync(path)
			? "<figure><figcaption>" +
					years +
					"　" +
					title +
					'</figcaption><img src="data:image/jpeg;base64,' +
					readFileSync(path).toString("base64") +
					'" alt="' +
					title +
					'"></figure>'
			: "";
	})
	.join("");
const license = readFileSync(resolve(deps, "three/LICENSE"), "utf8");
const file = readFileSync(new URL("./shell.html", import.meta.url), "utf8")
	.replace("<!--views-->", () => fallback)
	.replace("<!--data-->", () =>
		JSON.stringify({ rooms, models }).replaceAll("<", "\\u003c"),
	)
	.replace("</html>", () => "<!--\n" + license + "-->\n</html>")
	.replace("/*bundle*/", () => code.replace(/<\/script/gi, "<\\/script"));
writeFileSync(resolve(base, "Wasuta-Salon.html"), file);
console.log("Wasuta-Salon.html", Math.ceil(file.length / 1024), "KiB");
