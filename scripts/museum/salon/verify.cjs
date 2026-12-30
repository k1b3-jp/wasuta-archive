// Offline browser smoke test for the assembled exhibition.
const { webkit, devices } = require("playwright");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const folder = resolve(".local/museum/salon");
const html = readFileSync(folder + "/Wasuta-Salon.html", "utf8");
async function verify() {
	const browser = await webkit.launch();
	try {
		const page = await browser.newPage({
			...devices["iPhone 14"],
			reducedMotion: "reduce",
			deviceScaleFactor: 1,
		});
		const errors = [];
		page.on("pageerror", (e) => errors.push(e.message));
		await page.route("**/*", (route) => route.abort());
		await page.setContent(html);
		await page.waitForSelector("#app:visible", { timeout: 40000 });
		const snap = async (name) =>
			page.screenshot({ path: folder + "/" + name + ".png" });
		await snap("iPhone");
		const tap = (id) => page.locator("#" + id).tap({ timeout: 15000 });
		await tap("detail");
		await tap("go1");
		await tap("detail");
		await tap("reverse");
		await tap("b");
		for (let i = 0; i < 6; i++) {
			if (i) await tap("next");
			await page.waitForSelector("#loading[hidden]", { state: "attached" });
			assert.equal(await page.inputValue("#rooms"), String(i));
			assert.ok(
				await page.evaluate(
					() =>
						document.documentElement.scrollWidth <= innerWidth &&
						document.querySelector("footer").scrollWidth <= innerWidth,
				),
			);
			await tap("a");
			if (i === 3) await snap("detailPhone");
			await tap("voices");
			assert.ok((await page.locator("article a").count()) > 0);
			await tap("record");
			assert.ok((await page.locator("[data-song]").count()) > 0);
			assert.ok((await page.locator("article img").count()) > 0);
			await tap("close");
			await tap("b");
			await tap("detail");
			await tap("compare");
			await tap("close");
			console.log(i + 1, "ok");
		}
		assert.deepEqual(errors, []);
		await page.close();
		if (process.argv.includes("--stills")) {
			const desktop = await browser.newPage({
				viewport: { width: 1320, height: 880 },
				reducedMotion: "reduce",
			});
			await desktop.route("**/*", (route) => route.abort());
			await desktop.setContent(html);
			await desktop.waitForSelector("#app:visible");
			await desktop.addStyleTag({ content: "header,footer,.shade{opacity:0}" });
			for (let i = 1; i <= 6; i++) {
				if (i > 1) await desktop.click("#next");
				await desktop.waitForSelector("#loading[hidden]", {
					state: "attached",
				});
				await desktop.screenshot({
					path: folder + "/view" + i + ".jpg",
					quality: 94,
				});
			}
			await desktop.close();
			return;
		}
		const fallback = await browser.newPage({
			...devices["iPhone SE"],
			javaScriptEnabled: false,
		});
		await fallback.setContent(html);
		assert.equal(await fallback.locator("figure img:visible").count(), 6);
		console.log("6 fallback images");
	} finally {
		await browser.close();
	}
}
verify().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
