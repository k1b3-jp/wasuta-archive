import { readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { rooms, tracks } from "./program.mjs";

import { additions, recordings } from "./collection.mjs";
const allTracks = { ...tracks, ...recordings };
const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const research = async (key) =>
	JSON.parse(await read("../../../../data/research/official-" + key + ".json"));
const { releases } = await research("discography");
const { costumes } = await research("costumes");
const { appearances } = await research("costume-appearances");

function resolvePhoto([id, caption]) {
	const url = "https://img.imageimg.net/artist/tws/img/product_" + id + ".jpg";
	const release = releases.find((r) => r.imageUrls.includes(url));
	if (!release) throw Error("Unknown jacket " + id);
	const { releaseDate, sourceUrl, title } = release;
	const work = title.split("\n").at(-1).split(" （イベント")[0];
	return { url, caption, releaseDate, sourceUrl, work };
}
function resolveCostume(id) {
	const item = costumes.find((c) => c.sourceUrl.endsWith("/" + id));
	if (!item) throw Error("Unknown costume " + id);
	const { name, sourceUrl } = item;
	const event = appearances.find((a) => a.costumeName === name);
	return { name, sourceUrl, event };
}

export const exhibits = rooms.flatMap((room, index) =>
	[...room.works, ...additions.filter((x) => x.room === index + 1)]
		.map((item, number) => ({
			...item,
			room: room.id,
			roomNumber: index + 1,
			roomTitle: room.title,
			years: room.years,
			id: room.id + "-" + (number + 1),
			photos: item.photos.map(resolvePhoto),
			costumes: item.costumes.map(resolveCostume),
			songs: item.songs.map((key) => {
				if (!allTracks[key]) throw Error("Unknown track " + key);
				return allTracks[key];
			}),
		}))
		.sort((a, b) =>
			a.photos[0].releaseDate.localeCompare(b.photos[0].releaseDate),
		),
);

export const json = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");
export const wallData = json(
	exhibits.map(({ room, id, title, text, photos }) => ({
		room,
		id,
		title,
		text,
		photo: photos[0],
	})),
);

export async function render(standalone = false) {
	const html = await read("index.html");
	return html
		.replace("<!--styles-->", () => "<style>" + styles + "</style>")
		.replace("<!--exhibits-->", () => json(exhibits))
		.replace("<!--player-->", () =>
			standalone
				? "<script>" + player + "</script>"
				: '<script src="/listening/player.js"></script>',
		);
}
const styles = await read("listening.css");
export const player = await read("player.js");

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	if (process.env.NODE_ENV === "production") throw Error("Editorial use only");
	const directory = new URL("../../../../.local/museum/", import.meta.url);
	await mkdir(directory, { recursive: true });
	const file = new URL("listening.html", directory);
	await writeFile(file, await render(true));
	console.log(fileURLToPath(file));
}
