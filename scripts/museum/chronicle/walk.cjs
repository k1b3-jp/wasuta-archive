// Capture the actual WebGL view and verify picking on the model, independently of the button shortcuts.
const { webkit } = require("playwright");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { writeFileSync } = require("node:fs");
const dir = ".local/museum/chronicle/";
async function capture() {
	const browser = await webkit.launch();
	try {
		const p = await browser.newPage({ viewport: { width: 1240, height: 800 } });
		const errors = [];
		p.on("pageerror", (e) => errors.push(e.message));
		await p.route("https://**/*", (r) => r.abort());
		const base = process.env.CHRONICLE_URL || "http://127.0.0.1:3000/";
		await p.goto(base);
		await p.waitForSelector("#stage.ready", { timeout: 60000 });
		const snap = async (name) => {
			await p.waitForTimeout(320);
			await p.screenshot({ path: dir + name + ".jpg", quality: 92 });
		};
		const click = (s) => p.locator(s).first().click({ timeout: 5000 });
		const canvas = await p.locator("#world").boundingBox();
		for (const [x, y, title, name] of [
			[0.5, 0.48, "展示写真と出典", "pictures"],
			[0.5, 0.83, "出来事", "timeline"],
			[0.22, 0.82, "試聴席", "listen"],
			[0.78, 0.82, "映像と告知", "film"],
		]) {
			await p.mouse.click(
				canvas.x + x * canvas.width,
				canvas.y + y * canvas.height,
			);
			assert.equal(await p.textContent("#heading"), title);
			console.log("Opened", title);
			await snap(name);
			if (name === "listen") {
				await click('article [data-act="work"]');
				await snap("work");
			}
			await click("#close");
		}
		for (const [id, name] of [
			[117, "graduation"],
			[120, "news"],
			["ten", "anniversary"],
		]) {
			await p.goto(base + "#event/" + id);
			await click('#reading [data-act="step"][data-value="-1"]');
			await snap(name);
			if (id === 120) {
				await click('#reading [data-act="post"]');
				await snap("newsX");
				await click('article [data-act="compare"]');
				await snap("newsBoth");
				await click("#close");
			}
		}
		await click('[data-mode="hall"]');
		await snap("rotunda");
		assert.deepEqual(errors, []);
		await p.route("**/hall.glb.gz", (r) => r.abort());
		await p.goto(base + "?fallback");
		await p.waitForFunction(
			() => document.querySelector("#status").textContent.includes("撮影画像"),
			null,
			{ timeout: 10000 },
		);
		await click('[data-mode="wardrobe"]');
		await click('#stations [data-act="closet"]');
		await p.waitForFunction(
			() => document.querySelector("#poster").naturalWidth > 500,
		);
		assert.match(await p.getAttribute("#poster", "src"), /still14.jpg/);
		console.log("Fallback OK");
	} finally {
		await browser.close();
	}
}
async function main() {
	await capture();
	const files = [
		"rotunda",
		"still1",
		"desktop",
		"timeline",
		"compare",
		"listen",
		"work",
		"still3",
		"still9",
		"still4",
		"film",
		"still5",
		"graduation",
		"newsX",
		"newsBoth",
		"still20",
		"still6",
		"still12",
		"still7",
		"anniversary",
		"still24",
		"still0",
	];
	writeFileSync(
		dir + "walk.txt",
		files
			.map(
				(f) =>
					"file '" + f + ".jpg'\nduration " + (f.startsWith("still") ? 2.5 : 4),
			)
			.join("\n") + "\nfile 'still0.jpg'\n",
	);
	execFileSync(
		"ffmpeg",
		[
			"-loglevel",
			"error",
			"-y",
			"-f",
			"concat",
			"-i",
			"walk.txt",
			"-vf",
			"fps=24,format=yuv420p",
			"-c:v",
			"libx264",
			"-threads",
			"2",
			"-preset",
			"veryfast",
			"-crf",
			"16",
			"-movflags",
			"+faststart",
			"Wasuta-Chronicle.mp4",
		],
		{ cwd: dir, stdio: "inherit" },
	);
}
main().catch((e) => {
	console.error(e.message.slice(0, 350));
	process.exitCode = 1;
});
