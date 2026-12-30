import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { exhibits } from "../reading-room/listening/build.mjs";
import { chapters, onTheDay } from "./chapters.mjs";
import { history } from "../exhibition/rooms.mjs";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
export const root = ".local/museum/chronicle/";
export const media = ".local/museum/atrium/";

// Only project the public event index and linked video IDs. Never serialize raw SQL or event descriptions.
export function eventIndex(sql) {
	function section(name) {
		const text = sql.split('INSERT INTO "public"."' + name + '"')[1];
		assert(text, "Unknown seed table " + name);
		return text.split("INSERT INTO")[0];
	}
	const movies = new Map(
		[
			...section("youtube_links").matchAll(
				/\((\d+), 'https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})'\)/g,
			),
		].map((m) => [m[1], m[2]]),
	);
	const joins = [
		...section("event_youtube_links").matchAll(/\((\d+), (\d+)\)/g),
	];
	const events = new Map();
	for (const [, id, title, date, location] of section("events").matchAll(
		/^\s*\((\d+), '((?:[^']|'')*)', '(20\d\d-\d\d-\d\d)', (?:'((?:[^']|'')*)'|NULL),/gm,
	)) {
		const videos = joins
			.filter((m) => m[1] === id && movies.has(m[2]))
			.map((m) => movies.get(m[2]));
		events.set(+id, {
			eventTitle: title.replaceAll("''", "'"),
			date,
			venue: location?.replaceAll("''", "'").replace(/\s+/g, " ") || "",
			videos,
		});
	}
	return events;
}
export function curate(rooms, seed) {
	const stories = new Map(rooms.flatMap((r) => r.voices.map((v) => [v.id, v])));
	const works = new Set(rooms.flatMap((r) => r.works.map((w) => w.id)));
	const ids = chapters.flatMap((c) => c.events.map((e) => e.id));
	assert.equal(new Set(ids).size, ids.length);
	return rooms.map((r, i) => {
		const c = chapters[i];
		const art = c.frames.map(([story, n, order]) => {
			const p = stories.get(story).posts[n],
				f = p.images.find((a) => a.order === order);
			assert(f && r.voices.some((v) => v.id === story), story);
			return {
				key: f.key,
				source: p.url,
				name: p.author,
				date: p.date,
				story,
				n,
				caption: "公式ブログ　写真 " + order,
			};
		});
		const events = c.events.map((e) => {
			const meta = seed.get(e.id);
			if (typeof e.id === "number")
				assert.equal(meta?.date, e.date, "Archive mismatch " + e.id);
			for (const ref of e.works) assert(works.has(ref), ref);
			for (const id of e.related) assert(ids.includes(id));
			const records = (e.posts || []).map(([key, n, phase]) => {
				const post = stories.get(key).posts[n];
				assert(post);
				assert(
					phase === "before"
						? post.date < e.date
						: phase === "day"
							? post.date === e.date
							: post.date >= e.date,
				);
				return { ...post, phase, story: key };
			});
			for (const [phase, date, title, summary, url] of e.docs || [])
				records.push({
					phase,
					date,
					title,
					summary,
					url,
					author: title,
					medium: "関連資料",
					images: [],
				});
			const day = onTheDay[e.id] || e.body;
			if (records.some((p) => p.phase === "after" || p.phase === "later"))
				assert(onTheDay[e.id]);
			return { ...meta, ...e, day, records };
		});
		const items = r.works.map((w) => {
			const entry = exhibits.find((x) => x.id === w.id);
			assert(entry);
			return { ...w, costumes: entry.costumes };
		});
		return {
			...r,
			...c,
			works: items,
			art,
			events,
			wardrobe: r.art,
			history: history.filter((h) =>
				r.works.some((w) => w.id.startsWith(h[0] + "-")),
			),
		};
	});
}
export function buildCatalog() {
	mkdirSync(root, { recursive: true });
	const rooms = curate(
		JSON.parse(readFileSync(media + "catalog.json")),
		eventIndex(readFileSync("supabase/seed.sql", "utf8")),
	);
	writeFileSync(root + "catalog.json", JSON.stringify(rooms));
	return rooms;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
	buildCatalog();
