const { webkit, devices } = require("playwright");
const { readFileSync } = require("node:fs");
const assert = require("node:assert/strict");
const dir = ".local/museum/atrium/";
const html = readFileSync(dir + "Wasuta-Rotunda.html", "utf8");
async function run() {
	const browser = await webkit.launch();
	try {
		const still = process.argv.includes("--stills");
		const p = await browser.newPage(
			still
				? { viewport: { width: 1320, height: 856 } }
				: { ...devices["iPhone 14"], deviceScaleFactor: 1 },
		);
		const errors = [],
			requests = [];
		p.on("pageerror", (e) => {
			console.log(e.message.slice(0, 210));
			errors.push(e.message);
		});
		p.on("console", (x) => {
			if (x.type() === "error") console.log(x.text().slice(0, 180));
		});
		await p.route("https://**/*", (r) => {
			requests.push(r.request().url());
			return r.abort();
		});
		await p.setContent(html);
		await p.waitForSelector("#app:visible", { timeout: 45000 });
		const snap = (name) =>
			p.screenshot({ path: dir + name + ".jpg", quality: 92 });
		const choose = (i) => p.selectOption("#rooms", String(i));
		if (still) {
			await p.addStyleTag({ content: "header,footer,.shade{opacity:0}" });
			for (let i = 0; i < 8; i++) {
				if (i) await choose(i);
				await snap("still" + i);
				console.log("still", i);
				if (i === 2 || i === 5 || i === 7) {
					await p.click("#a");
					await snap("detail" + i);
				}
			}
		} else {
			const tap = (s) => p.locator("#" + s).tap();
			await snap("phone");
			await tap("map");
			await snap("map");
			await tap("enter");
			for (let i = 2; i <= 7; i++) {
				if (i > 2) await tap("next");
				assert.equal(await p.inputValue("#rooms"), String(i));
				if (i === 2) await snap("room");
				await tap("a");
				if (i === 5) await snap("close");
				await tap("source");
				await tap("open");
				await p.waitForFunction(
					() => document.querySelector("article figure img")?.naturalWidth > 10,
				);
				await tap("close");
				await tap("b");
				await tap("source");
				await tap("inspect");
				await tap("voices");
				await p.waitForFunction(
					() => document.querySelector("article figure img")?.naturalWidth > 10,
				);
				if (i === 5) {
					await snap("journal");
					await p.locator("[data-slot='0']").first().tap();
					await p.waitForSelector("#reset:visible");
					await tap("works");
					await p.locator("[data-slot='1']").first().tap();
					await p.waitForSelector("dialog", { state: "hidden" });
					await snap("compare");
					await tap("reset");
					assert.equal(await p.locator("#reset:visible").count(), 0);
					await tap("voices");
				}
				await tap("record");
				await tap("close");
				assert.ok(
					await p.evaluate(
						() =>
							document.documentElement.scrollWidth <= innerWidth &&
							document.querySelector("footer").scrollWidth <= innerWidth,
					),
				);
				console.log("ok", i);
			}
			assert.equal(requests.length, 0);
			assert.deepEqual(errors, []);
			await p.close();
			const fallback = await browser.newPage({
				...devices["iPhone SE"],
				javaScriptEnabled: false,
			});
			await fallback.setContent(html);
			assert.equal(await fallback.locator("figure img:visible").count(), 8);
		}
	} finally {
		await browser.close();
	}
}
run().catch((e) => {
	console.error(e.message.slice(0, 350));
	process.exitCode = 1;
});
