import {
	readFileSync as read,
	writeFileSync as write,
	existsSync,
	mkdirSync,
} from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";
import { root, media } from "./catalog.mjs";

const dir = "scripts/museum/chronicle/",
	web = root + "web/";
const deps = resolve(".local/museum/checks/node_modules");
const rooms = JSON.parse(read(root + "catalog.json"));
mkdirSync(web + "photos", { recursive: true });
const pictures = {};
for (const r of rooms) {
	const refs = [
		...r.works.flatMap((w) => w.photos),
		...r.voices.flatMap((v) => v.posts.flatMap((p) => p.images)),
	];
	for (const { key } of refs) {
		if (!/^[a-f0-9]{14}$/.test(key)) throw Error("Invalid image ID");
		const file = "photos/" + key + ".jpg",
			jpg = read(media + "proofs/" + key + ".jpg");
		pictures[key] = jpg.toString("base64");
		write(web + file, jpg);
	}
	if (r.art.some((p) => !pictures[p.key]))
		throw Error("Missing wall photograph");
}
const gz = gzipSync(read(root + "hall.glb"));
write(web + "hall.glb.gz", gz);
const stills = Array.from({ length: 26 }, (_, i) => {
	const name = "still" + i + ".jpg";
	if (!existsSync(root + name)) {
		if (!process.argv.includes("--draft")) throw Error("Generate stills first");
		return "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
	}
	const file = read(root + name);
	write(web + name, file);
	return "data:image/jpeg;base64," + file.toString("base64");
});
const code = createRequire(import.meta.url)(resolve(deps, "esbuild")).buildSync(
	{
		entryPoints: [dir + "app.js"],
		bundle: true,
		format: "iife",
		minify: true,
		write: false,
		nodePaths: [deps],
	},
).outputFiles[0].text;
function page(single) {
	const data = {
		rooms,
		hall: single ? gz.toString("base64") : null,
		pictures: single ? pictures : {},
		stills: single ? stills : [],
	};
	return read(dir + "index.html", "utf8")
		.replace("/*STYLES*/", () => read(dir + "style.css", "utf8"))
		.replace("<!--STILLS-->", () =>
			["大広間", "俯瞰", ...rooms.map((r) => r.title)]
				.map(
					(t, i) =>
						"<figure><figcaption>" +
						t +
						'</figcaption><img src="' +
						(single ? stills[i] : "./still" + i + ".jpg") +
						'" alt="' +
						t +
						'"></figure>',
				)
				.join(""),
		)
		.replace("<!--CATALOG-->", () =>
			JSON.stringify(data).replaceAll("<", "\\u003c"),
		)
		.replace(
			"/*SCRIPT*/",
			() =>
				"/*\n" +
				read(resolve(deps, "three/LICENSE"), "utf8") +
				"*/\n" +
				code.replace(/<\/script/gi, "<\\/script"),
		);
}
write(web + "index.html", page(false));
write(root + "Wasuta-Chronicle.html", page(true));
write(
	root + "assets.json",
	JSON.stringify([
		"index.html",
		"hall.glb.gz",
		...stills.map((_, i) => "still" + i + ".jpg"),
		...Object.keys(pictures).map((k) => "photos/" + k + ".jpg"),
	]),
);
console.log(
	"Packaged",
	rooms.length,
	"chapters,",
	Object.keys(pictures).length,
	"images",
);
