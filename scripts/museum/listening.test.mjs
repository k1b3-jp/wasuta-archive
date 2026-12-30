import assert from "node:assert/strict";
import test from "node:test";
import { exhibits, render, wallData } from "./reading-room/listening/build.mjs";

test("the six rooms share their order and targets with the photo book", () => {
	assert.deepEqual(
		[...new Set(exhibits.map((item) => item.room))],
		["origin", "records", "live", "transition", "revisit", "anniversary"],
	);
	const ids = exhibits.map((item) => item.id);
	assert.equal(ids.length, new Set(ids).size);
	assert.deepEqual(
		JSON.parse(wallData).map((item) => item.id),
		ids,
	);
	for (const item of exhibits) {
		assert.ok(item.photos.length >= 2 && item.songs.length);
		for (const { url, caption, sourceUrl } of item.photos) {
			assert.equal(new URL(url).origin, "https://img.imageimg.net");
			assert.equal(new URL(sourceUrl).origin, "https://wa-suta.world");
			assert.ok(caption);
		}
		for (const [album, id, title, edition] of item.songs) {
			assert.ok(Number.isSafeInteger(album) && Number.isSafeInteger(id));
			assert.ok(title && edition);
		}
	}
});

test("download and reading-room versions share content without private assets", async () => {
	for (const standalone of [false, true]) {
		const html = await render(standalone);
		assert.equal(html.includes('src="/listening/player.js"'), !standalone);
		assert.doesNotMatch(
			html,
			/\.local\/museum|id="selections"|<iframe|<audio|\.m4[ap]/,
		);
		const data = html.match(/id="data">(.+?)<\/script>/)[1];
		assert.equal(JSON.stringify(JSON.parse(data)), JSON.stringify(exhibits));
	}
});
