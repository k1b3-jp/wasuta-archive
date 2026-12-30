import assert from "node:assert/strict";
import test from "node:test";
import { exhibits } from "./reading-room/listening/build.mjs";
import { costumes, history } from "./exhibition/rooms.mjs";
import { readFile } from "node:fs/promises";

test("all 2015–2025 releases represented, aligned with all six wardrobe stops", async () => {
	const { releases } = JSON.parse(
		await readFile(
			new URL("../../data/research/official-discography.json", import.meta.url),
			"utf8",
		),
	);
	const primary = new Set(exhibits.map((item) => item.photos[0].sourceUrl));
	for (const r of releases.filter((r) => r.releaseDate < "2026"))
		assert.ok(primary.has(r.sourceUrl), r.title);
	assert.equal(costumes.length, 6);
	costumes.forEach(([, id], i) =>
		assert.equal(exhibits.find((item) => item.id === id).roomNumber, i + 1),
	);
	const ids = new Set(history.map(([room, id]) => room + id));
	assert.equal(ids.size, history.length);
	for (const [room, , , , , , ...sources] of history) {
		assert.ok(exhibits.some((item) => item.room === room));
		for (const [, href] of sources)
			assert.equal(new URL(href).protocol, "https:");
	}
});

import { stories, members } from "./exhibition/voices.mjs";
import { storyCard, readingPage } from "./exhibition/reading.mjs";

test("member summaries have unique public citations and matching galleries", () => {
	const seen = new Set(),
		authors = new Set(),
		rooms = new Set();
	const ids = new Set(history.map(([, id]) => id));
	for (const story of stories) {
		assert.match(story.id, /^[a-z-]+$/);
		assert.ok(!ids.has(story.id));
		ids.add(story.id);
		rooms.add(exhibits.find((x) => x.id === story.piece).roomNumber);
		if (story.related) assert.ok(exhibits.some((x) => x.id === story.related));
		const card = storyCard(story);
		assert.ok(card.includes('id="story-' + story.id + '"'));
		assert.match(card, /編集要約/);
		for (const p of story.posts) {
			assert.ok(card.includes(p.url));
			authors.add(p.author);
			assert.ok(!seen.has(p.url));
			seen.add(p.url);
			assert.ok(p.summary.length > 0);
			assert.equal(new Date(p.date).toISOString().slice(0, 10), p.date);
			if (p.medium === "ブログ") {
				assert.match(p.url, /^https:\/\/ameblo\.jp\/wasuta\/entry-\d+\.html$/);
			} else {
				assert.equal(p.medium, "X");
				assert.match(p.url, /^https:\/\/x\.com\/\w+\/status\/\d+$/);
				const timestamp = Number(
					(BigInt(p.url.split("/").at(-1)) >> 22n) + 1288834974657n,
				);
				assert.equal(
					new Date(timestamp + 9 * 3600000).toISOString().slice(0, 10),
					p.date,
				);
				assert.ok(
					story.posts.some(
						(q) =>
							q.author === p.author &&
							q.medium === "ブログ" &&
							Date.parse(q.date) - Date.parse(p.date) === 86400000,
					),
				);
			}
		}
	}
	assert.deepEqual(authors, new Set(members));
	assert.equal(rooms.size, 6);
	const file = readingPage(exhibits, "", true);
	for (const url of seen) assert.ok(file.includes(url));
	assert.doesNotMatch(
		file,
		/href="\/|<iframe|<blockquote|<script src=|\.local\/|museum\.zip/,
	);
});
