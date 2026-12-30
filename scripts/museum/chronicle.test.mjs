import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rooms } from "./salon/program.mjs";
import { chapters } from "./chronicle/chapters.mjs";
import { curate, eventIndex } from "./chronicle/catalog.mjs";
import { phases, makeIndex, filterIndex } from "./chronicle/records.mjs";
const seed = eventIndex(readFileSync("supabase/seed.sql", "utf8"));
// No downloaded images or private research needed. Stand in for selection by article order.
const input = structuredClone(rooms);
for (const [i, r] of input.entries()) {
	for (const v of r.voices) for (const p of v.posts) p.images = [];
	for (const [id, n, order] of chapters[i].frames) {
		const p = r.voices.find((v) => v.id === id).posts[n];
		assert.equal(p.medium, "ブログ");
		p.images.push({ key: id + "." + n + "." + order, order });
	}
	r.art = r.looks.map(([, id]) => ({
		date: r.works.find((w) => w.id === id).photos[0].releaseDate,
		key: id,
	}));
}
const catalog = curate(input, seed);
const index = makeIndex(catalog);
test("chronicle joins only the selected timeline records", () => {
	const events = catalog.flatMap((r) => r.events);
	assert.equal(catalog.length, 6);
	assert.equal(events.length, 18);
	assert.equal(events.filter((e) => e.eventTitle).length, 16);
	assert.equal(events.flatMap((e) => e.videos || []).length, 6);
	assert.deepEqual(Object.keys(seed.get(167)).sort(), [
		"date",
		"eventTitle",
		"venue",
		"videos",
	]);
	const bad = new Map(seed);
	bad.delete(167);
	assert.throws(() => curate(input, bad), /Archive mismatch/);
	for (const r of catalog) {
		assert.equal(r.art.length, 3);
		assert.equal(r.looks.length, 2);
		for (const id of r.tracks) assert(index.some((x) => x.key === id));
		for (const e of r.events) assert(e.works.length && e.related.length);
	}
});
test("the start, retrospective accounts, and publication dates stay distinct", () => {
	const first = phases(catalog[0].events[0]);
	assert.deepEqual(
		first.map((p) => p.key),
		["before", "day", "later"],
	);
	assert.equal(first[0].posts.length, 2);
	assert.equal(first[2].posts.length, 2);
	assert.equal(phases(catalog[4].events[1])[0].label, "掲載記事");
	assert(!catalog[0].events[0].day.includes("年末"));
	for (const e of catalog.flatMap((r) => r.events)) {
		assert.equal(phases(e).flatMap((p) => p.posts).length, e.records.length);
	}
});
test("search covers all member posts, recordings, photos and dated costume references", () => {
	const hits = (type, opts = {}) => filterIndex(index, { type, ...opts });
	assert.equal(hits("ブログ").length, 25);
	assert.equal(hits("X", { author: "廣川奈々聖", chapter: "3" }).length, 2);
	assert.equal(hits("衣装").length, 12);
	assert.equal(hits("作品").length, 35);
	assert.equal(hits("映像").length, 6);
	assert.equal(
		hits("出来事", { query: "ｎｈｋ 2015", chapter: "0" })[0].key,
		"167",
	);
	assert.equal(
		hits("作品", { query: "2021-09-04 詠み人" })[0].key,
		"transition-1",
	);
	assert.equal(
		new Set(
			catalog.flatMap((r) => r.works.flatMap((w) => w.songs.map((s) => s[1]))),
		).size,
		55,
	);
});
