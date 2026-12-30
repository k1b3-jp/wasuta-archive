import {
	readFileSync as read,
	writeFileSync as write,
	copyFileSync as copy,
	mkdirSync,
} from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { exhibits, render } from "../reading-room/listening/build.mjs";
import { costumes, history } from "./rooms.mjs";
import { stories } from "./voices.mjs";
import { esc, storyCard, readingPage } from "./reading.mjs";
const modules = resolve(process.env.TOUR_DEPS || "node_modules");
const { buildSync } = createRequire(import.meta.url)(
	resolve(modules, "esbuild"),
);
const dir = resolve(process.argv[2] || ".local/museum/preview") + "/";
const target = dir + "visit/";
mkdirSync(target, { recursive: true });
const base = "scripts/museum/reading-room/";
const guide = [
	[
		"結成と初披露",
		"NHKホールから始まる",
		"2015年4月29日、東京・NHKホールで初披露。秋には会場限定盤が登場した。五人が初めて観客の前に立った年を、一枚の写真からたどる。",
		"https://wa-suta.world/tws_en/profile/",
	],
	[
		"舞台が作品になる",
		"五人の名前を掲げて",
		"2016年5月4日、グループ名を英字で掲げたアルバム『The World Standard』が登場する。翌年にはアニメの主題歌へ。衣装と絵の中を行き来しよう。",
	],
	[
		"ライブのかたち",
		"野外ステージから配信へ",
		"2019年10月、代々木公園の野外ステージにNEKONOTEBANDと並ぶ公演名。翌年8月には「サンデー！サンシャイン！」の配信ミニライブが年表に記されている。",
	],
	[
		"卒業発表と新しい作品",
		"五人の夏、四人の冬",
		"2021年、坂元葉月の卒業が発表された。夏のひまわりの前に並んだ五人と、翌年の「ミライバルダンス」に並んだ四人。同じ歌が新しい声で響く。",
		"https://wa-suta.world/news/detail.php?id=1092006",
	],
	[
		"曲で過去をたどる",
		"もう一度、犬と猫の歌を",
		"2015年の「いぬねこ。青春真っ盛り」と、2023年のシングル「すまん、犬。」。さらに二つの夏の歌へ。別々の年に生まれた曲を、同じ言葉でつないでみよう。",
	],
	[
		"10周年と、はじまりの記憶",
		"十周年に、名前を歌う",
		"2025年、ひらがなでグループの名をつづったシングル「わーるどすたんだーど」。最初のアルバムと並べてから、街角を歩く四人の写真へ。",
		"https://www.entax.news/interview/202503071800.html",
	],
];
const source = (label, url) =>
	`<a href="${esc(url)}" target="_blank" rel="noreferrer">${esc(label)}</a>`;
const ref = (...links) =>
	"<details><summary>出典・関連資料</summary>" +
	links.map(([label, url]) => source(label, url)).join(" ") +
	"</details>";
const info = (id, tag, title, text, notes, links) =>
	`<article id="${id}"><small>${tag}</small><h3>${title}</h3><p>${text}</p>${notes ? "<p>" + notes + "</p>" : ""}${links}</article>`;
let contents = "",
	nav = "";
for (const [i, [name, title, desc, url]] of guide.entries()) {
	const pieces = exhibits.filter((e) => e.roomNumber === i + 1),
		{ room, years } = pieces[0];
	nav += `<a href="#${room}">第${i + 1}室　${years}</a>`;
	const intro = info(
		"intro-" + room,
		"第" + (i + 1) + "室　" + years,
		title,
		desc,
		"",
		ref([
			i === 0
				? "公式プロフィール"
				: i === 3
					? "卒業発表"
					: i === 5
						? "小玉梨々華インタビュー"
						: "関連作品",
			url || pieces[0].photos[0].sourceUrl,
		]),
	);
	const records = history
		.filter((h) => h[0] === room)
		.map(([, id, tag, t, body, note, ...refs]) =>
			info("story-" + id, tag, t, body, note, ref(...refs)),
		);
	const [dress, art, work, about] = costumes[i];
	const picture = pieces.find((x) => x.id === art).photos[0];
	const model = `<article data-dress id="dress-${room}"><small>衣装研究　／　解説用の創作模型</small><h3>${dress}</h3><p>${about}</p><p>「${work}」の写真を参考にした模型です。背面や装飾、寸法には独自の解釈を含みます。上下左右にドラッグしてご覧ください。</p><a class="open-model" href="/visit/#dress-${room}">館内で模型を見る</a><a href="/#${art}">写真と見比べる</a>${ref(["参考ジャケット", picture.sourceUrl])}</article>`;
	const works = pieces.flatMap((x) => {
		const p = x.id === "anniversary-3" ? x.photos[1] : x.photos[0];
		const workCard = `<article id="piece-${x.id}" data-listening="/#${x.id}"><small>${p.releaseDate}</small><h3>${esc(x.title)}</h3><figure class="exhibit-photo"><img loading="lazy" src="${p.url}" alt="${esc(p.caption)}"></figure><p>${esc(x.text)}</p><a href="/#${x.id}">写真を見比べて聴く</a>${ref(["公式ジャケット", p.sourceUrl])}</article>`;
		const paired = stories.filter((s) => s.piece === x.id).map(storyCard);
		if (x.id === "origin-1") paired.push(...records);
		return [workCard, ...paired];
	});
	const sequence = [intro, model, ...works];
	if (i === 5) sequence.push(...records);
	contents += `<section id="${room}"><small>${years}</small><h2>${name}</h2>${sequence.join("")}</section>`;
}
const header =
	'<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><title>企画展｜わーすたの10年展</title><link rel="stylesheet" href="/visit/tour.css"><body>';
const gallery =
	'<main><a href="/visit/">3D館内ツアー</a>　・　<a href="/">衣装と音の写真帖</a>　・　<a href="/visit/voices.html">メンバーの記録</a><h1>わーすたの10年展</h1><p>2015 — 2025　非公式・編集プレビュー</p><nav>' +
	nav +
	"</nav>" +
	contents +
	"</main>";
write(
	target + "index.html",
	header +
		'<a href="/visit/guide.html">全室を読む</a><main hidden>' +
		contents +
		'</main><dialog><form method="dialog"><button>閉じる</button></form><div></div></dialog><script type="module" src="/visit/tour.js"></script></body></html>',
);
write(target + "guide.html", header + gallery + "</body></html>");
const exhibitCss = read("scripts/museum/exhibition/exhibit.css", "utf8");
write(target + "voices.html", readingPage(exhibits, exhibitCss));
copy(".local/museum/museum.glb", target + "museum.glb");
copy(resolve(modules, "three/LICENSE"), target + "three-license.txt");
const sourceCode =
	'import * as exhibitionModule from "./mount.js";window.museumExhibition=exhibitionModule;\n' +
	read(base + "tour.js", "utf8")
		.replaceAll("/visit/addons/", "three/addons/")
		.replaceAll("/gallery/#floor-guide", "/visit/guide.html")
		.replace("わーすたの10年<span>", "わーすたの10年展<span>")
		.replace(">X資料室<", '>写真帖</a><a href="/visit/voices.html">記録<')
		.replace(
			'\t\t\t: "資料を読む";',
			'\t\t\t: stop.card?.hasAttribute("data-voice") ? "記録を読む" : "資料を読む";',
		)
		.replace(
			'window.open(card.dataset.listening, "_blank", "noopener,noreferrer");',
			"location.href = card.dataset.listening;",
		)
		.replace(
			"スクロールで進む・左右ドラッグで見回す",
			"上下スワイプ・スクロールで進む",
		)
		.replace("見て聴く ↗", "見て聴く")
		.replace(
			'innerWidth <= 750\n\t\t\t\t\t? ""',
			'innerWidth <= 750\n\t\t\t\t\t? " " + section.querySelector("small").textContent',
		);
buildSync({
	stdin: {
		contents: sourceCode,
		resolveDir: resolve("scripts/museum/exhibition"),
	},
	nodePaths: [modules],
	outfile: target + "tour.js",
	bundle: true,
	minify: true,
	format: "esm",
	target: "es2020",
});
write(target + "tour.css", read(base + "tour.css", "utf8") + exhibitCss);
const topics = Object.fromEntries(
	exhibits.map((x) => [
		x.id,
		stories
			.filter((s) => s.piece === x.id || s.related === x.id)
			.map((s) => [s.id, s.title]),
	]),
);
write(
	dir + "index.html",
	(await render(true))
		.replace(
			'<p id="text"></p>',
			'<p id="text"></p><div id="voices" class="sources"></div>',
		)
		.replace(
			'el("date").textContent =',
			() => `
 const relatedVoices = ${JSON.stringify(topics).replaceAll("<", "\\u003c")}[current.id];
 el("voices").replaceChildren();
 if(relatedVoices.length){
 for(const [id,title] of relatedVoices){
 const a=node("a","メンバーの記録　"+title,el("voices"));
 a.href="/visit/voices.html#story-"+id;
 }
 }else{
 node("a","メンバーの記録を読む",el("voices")).href="/visit/voices.html";
 }
 el("date").textContent =`,
		)
		.replace(
			'<button id="toc">目次を開く</button>',
			'<a id="tour" style="font-size:14px;white-space:nowrap" href="/visit/">3D企画展</a><button id="toc">目次</button>',
		)
		.replace(
			'el("date").textContent =',
			'el("tour").href = location.hash ? "/visit/#piece-" + current.id : "/visit/";\n el("date").textContent =',
		),
);
