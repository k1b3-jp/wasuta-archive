const { webkit, devices } = require("playwright");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const dir = ".local/museum/chronicle/";
const still = process.argv.includes("--stills"),
	host = process.env.CHRONICLE_URL;
async function run() {
	const browser = await webkit.launch();
	try {
		const p = await browser.newPage(
			still
				? { viewport: { width: 1240, height: 800 } }
				: { ...devices["iPhone 14"], deviceScaleFactor: 1 },
		);
		const errors = [],
			requests = [];
		p.on("pageerror", (e) => {
			console.log("pageerror", e.message.slice(0, 200));
			errors.push(e.message);
		});
		p.on("console", (x) => {
			if (["warning", "error"].includes(x.type()))
				console.log(x.text().slice(0, 180));
		});
		await p.route("https://**/*", (r) => {
			requests.push(r.request().url());
			return r.abort();
		});
		if (host) await p.goto(host);
		else
			await p.setContent(readFileSync(dir + "Wasuta-Chronicle.html", "utf8"), {
				timeout: 80000,
			});
		await p.waitForSelector("#stage.ready", { timeout: 60000 });
		console.log("3D ready");
		const snap = (name) =>
			p.screenshot({ path: dir + name + ".jpg", quality: 91 });
		const click = (s) => p.locator(s).first().click({ timeout: 6000 });
		const chapter = (j) => click("#chapters button:nth-child(" + j + ")");
		if (still) {
			await snap("desktop");
			await click('[data-act="records"]');
			await click('article [data-act="post"]');
			await click('article [data-act="compare"]');
			assert.equal(await p.locator(".compare .story").count(), 2);
			await snap("compare");
			await click("#close");
			await p.addStyleTag({
				content:
					"body{display:block}header,footer,#reading,#stations,#modes,#status,#zoom{display:none!important}main,.stage,.exhibition{display:block;width:100vw;height:100vh}",
			});
			for (const [i, s] of [
				'[data-mode="hall"]',
				'[data-mode="plan"]',
				...Array.from(
					{ length: 6 },
					(_, j) => "#chapters button:nth-child(" + (j + 1) + ")",
				),
			].entries()) {
				await p.evaluate((s) => document.querySelector(s).click(), s);
				await p.waitForTimeout(480);
				await snap("still" + i);
			}
			for (let j = 0; j < 6; j++) {
				await p.evaluate((j) => {
					document.querySelector("#chapters").children[j].click();
					document.querySelector('[data-mode="wardrobe"]').click();
				}, j);
				await p.waitForTimeout(250);
				await snap("still" + (8 + j));
				for (let k = 0; k < 2; k++) {
					await p.evaluate(
						(k) =>
							document
								.querySelectorAll('#stations [data-act="closet"]')
								[k].click(),
						k,
					);
					await p.waitForTimeout(250);
					await snap("still" + (14 + j * 2 + k));
				}
			}
		} else {
			await snap("mobile");
			await test(p, click, chapter, snap, requests);
		}
		assert.deepEqual(errors, []);
		console.log("OK", still ? "stills" : "visit");
	} finally {
		await browser.close();
	}
}
run().catch((err) => {
	console.error(String(err).slice(0, 450));
	process.exitCode = 1;
});
async function test(p, click, chapter, snap, requests) {
	const expect = async (s, t) =>
		assert(
			(await p.locator(s).first().textContent()).includes(t),
			s + " missing " + t,
		);
	const close = () => click("#close");
	const stage = (a) => click('#stations [data-act="' + a + '"]');
	const modal = (a) => click('article [data-act="' + a + '"]');
	const mode = (m) => click('[data-mode="' + m + '"]');
	await expect("h1", "結成");
	assert.equal(
		await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
		true,
	);
	await click("#reading .big");
	await expect("#reading", "開催前");
	await click('#reading [data-act="person"][data-value="0"]');
	assert.equal(await p.locator(".story").count(), 1);
	await click('#reading [data-act="bookmark"]');
	await click("#pages button:last-child");
	await expect("#reading", "当日");
	await click("#pages button:last-child");
	await expect("#reading", "後年の回想");
	await click("#pages button:last-child");
	await expect("#reading", "出典と関連資料");
	await snap("first");
	await click('[data-act="saved"]');
	await modal("event");
	await chapter(4);
	await stage("records");
	await modal("post");
	await snap("journal");
	await modal("hang");
	await p.waitForSelector("dialog", { state: "hidden", timeout: 8000 });
	await expect("#status", "比較");
	await stage("sources");
	await expect("#stations", "写真の出典");
	await stage("sources");
	await modal("post");
	await close();
	await mode("wardrobe");
	await stage("closet");
	await expect("#reading", "解釈模型");
	await snap("dress");
	await click('#reading [data-act="closet"]');
	await click('#reading [data-act="chapter"]');
	await click('#tools [data-act="members"]');
	await modal("author");
	await expect("#results", "件");
	await close();
	await click('#tools [data-act="search"]');
	await p.fill("#query", "NHK");
	await expect("#results", "初めてのステージ");
	await close();
	await mode("hall");
	await mode("plan");
	for (let j = 1; j <= 6; j++) {
		await chapter(j);
		await stage("timeline");
		await modal("event");
		await click('#reading [data-value="-1"][data-act="step"]');
		await expect("#reading", "出典と関連資料");
	}
	assert.deepEqual(requests, []);
	await chapter(1);
	await stage("listen");
	await modal("work");
	await modal("play");
	assert.match(
		await p.getAttribute("article iframe", "src"),
		/^https:\/\/embed.music.apple.com\//,
	);
	await close();
	await stage("film");
	await modal("video");
	assert.match(
		await p.getAttribute("article iframe", "src"),
		/^https:\/\/www.youtube-nocookie.com\//,
	);
	await close();
	if (host) {
		await p.goto(host + "#event/117");
		await expect("h1", "卒業ライブ");
	}
}
