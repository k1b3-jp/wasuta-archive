import { stories, members } from "./voices.mjs";

export const esc = (x) =>
	x.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

const byline = (p) =>
	p.author + "　" + p.medium + "　" + p.date.replaceAll("-", ".");
const postLink = (p) =>
	`<a target="_blank" rel="noopener noreferrer" href="${esc(p.url)}">${esc(byline(p))} ↗</a>`;
const hasX = (story) => story.posts.some((p) => p.medium === "X");
function entry(p, direct) {
	return `<div class="entry" data-member="${esc(p.author)}">
 <b>${esc(p.author)}</b> <small>${p.medium}　<time datetime="${p.date}">${p.date.replaceAll("-", ".")}</time></small>
 <p>${esc(p.summary)}</p>
 ${direct ? `<a target="_blank" rel="noopener noreferrer" href="${esc(p.url)}">${p.medium === "X" ? "Xの投稿" : "ブログ記事"}を読む ↗</a>` : ""}
 </div>`;
}

export function storyCard(story) {
	const { id, title, lead, posts, piece } = story;
	return `<article data-voice id="story-${id}"><small>${hasX(story) ? "Xと翌日のブログ" : "メンバーのブログ"}　／　編集要約</small><h3>${esc(title)}</h3><p>${esc(lead)}</p>
 ${posts.map((p) => entry(p, false)).join("")}
 <details><summary>原文を読む</summary>${posts.map(postLink).join(" ")}</details>
 <a href="/visit/voices.html#story-${id}">メンバーの記録へ</a><a href="/#${piece}">写真と音楽へ</a></article>`;
}

const filters = `const filter=document.querySelector("#filter");
const items=Array.from(document.querySelectorAll("[data-voice]"));
function refresh(){
 let count=0;
 for(const item of items){
 const keep=filter.value==="all"||(filter.value==="pair"?item.hasAttribute("data-pair"):
 Array.from(item.querySelectorAll(".entry")).some(e=>e.dataset.member===filter.value));
 item.hidden=!keep;
 if(keep)count++;
 }
 document.querySelector("output").textContent=count+"テーマ";
}
if(new URLSearchParams(location.search).get("pair")==="1")filter.value="pair";
filter.addEventListener("change",()=>{
 if(location.protocol.startsWith("http"))history.replaceState(null,"",location.pathname+(filter.value==="pair"?"?pair=1":""));
 refresh();
});
refresh();
document.querySelector(".filters").hidden=false;`;

export function readingPage(exhibits, css, offline = false) {
	const posts = stories.flatMap((s) => s.posts);
	const cards = stories
		.map((s, i) => {
			const x = exhibits.find((x) => x.id === s.piece);
			const extra = exhibits.find((x) => x.id === s.related);
			const crossLink = extra
				? `<a href="/#${extra.id}">第${extra.roomNumber}室　${esc(extra.photos[0].work)}を聴く →</a>`
				: "";
			const id = "story-" + s.id;
			return `<article data-voice ${hasX(s) ? "data-pair" : ""} id="${id}">
 <small>${String(i + 1).padStart(2, "0")}　／　第${x.roomNumber}室　${x.years}　${hasX(s) ? "Xと翌日のブログ" : "公式ブログ"}</small>
 <h2>${esc(s.title)}</h2><p>${esc(s.lead)}</p>
 <div class="letters">${s.posts.map((p) => entry(p, true)).join("")}</div>
 ${offline ? "" : `<div class="related"><a href="/visit/#${id}">3Dでこの展示へ</a><a href="/#${s.piece}">写真と音楽　${esc(x.title)} →</a>${crossLink}</div>`}
 <a class="top" href="#start">↑ 先頭に戻る</a></article>`;
		})
		.join("");
	return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow"><title>メンバーの記録｜わーすたの10年展</title><style>${css}</style></head>
 <body><main class="reader" id="start">
 <header><small>わーすたの10年展　／　2015 — 2025</small>
 <h1>メンバーの記録</h1>
 <p>初舞台の前の緊張、試着室でのひらめき、五年越しに届いた歓声。歴代五人のブログ${posts.filter((p) => p.medium === "ブログ").length}件と廣川奈々聖のX投稿${posts.filter((p) => p.medium === "X").length}件から、舞台の前後をたどります。</p>
 ${offline ? "" : '<a href="/visit/">3D館内ツアー</a>　<a href="/visit/guide.html">全室一覧</a>　<a href="/">写真帖</a>'}</header>
 <p class="note">非公式・編集要約です。日付はリンク先の表示日で、移転前の投稿日や公演日と異なる場合があります。Xは当時のTwitterです。</p>
 <div class="filters" hidden><select aria-label="テーマを絞り込む" id="filter"><option value="all">全員の記録</option><option value="pair">Xと翌日のブログ</option>${members.map((m) => `<option value="${m}">${m}を含む展示</option>`).join("")}</select><output aria-live="polite"></output></div>
 ${cards}</main><script>${filters}</script></body></html>`;
}
