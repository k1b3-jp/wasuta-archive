import { createGallery } from "./view.js";
import { phases, makeIndex, filterIndex } from "./records.mjs";

const $ = (id) => document.getElementById(id);
const { rooms, hall, pictures, stills } = JSON.parse($("data").textContent);
$("data").remove();
const reader = $("reading"),
	dialog = document.querySelector("dialog"),
	article = document.querySelector("article");
const mobile = () =>
	matchMedia("(max-width:780px), (max-height:480px)").matches;
const esc = (x) =>
	String(x ?? "")
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
const url = (key) =>
	pictures[key]
		? "data:image/jpeg;base64," + pictures[key]
		: "./photos/" + key + ".jpg";
const num = (i) => String(i + 1).padStart(2, "0");
const date = (d) => d?.replaceAll("-", ".") || "日付未確認";
const link = (href, title) =>
	'<a href="' +
	esc(href) +
	'" target="_blank" rel="noreferrer">' +
	esc(title) +
	" ↗</a>";
const btn = (act, text, value = "", cls = "") =>
	'<button data-act="' +
	act +
	'" data-value="' +
	esc(value) +
	'" class="' +
	cls +
	'">' +
	text +
	"</button>";
const thumb = (photo, alt = "") =>
	photo
		? '<img src="' + url(photo) + '" alt="' + esc(alt) + '" loading="lazy">'
		: "";
const entry = (act, value, sub, title, photo) =>
	btn(
		act,
		thumb(photo) +
			"<span><small>" +
			esc(sub) +
			"</small>" +
			esc(title) +
			"</span>",
		value,
		"entry",
	);
const refs = (items) =>
	(items || [])
		.map(([text, href]) => '<p class="muted">' + link(href, text) + "</p>")
		.join("");
const eventList = rooms.flatMap((r, i) => r.events.map((e) => ({ ...e, i })));
const eventBy = (id) => eventList.find((e) => String(e.id) === String(id));
const works = rooms.flatMap((r, i) => r.works.map((w) => ({ ...w, i })));
const findWork = (id) => works.find((w) => w.id === id);
const stories = rooms.flatMap((r, i) => r.voices.map((v) => ({ ...v, i })));
const storyBy = (id) => stories.find((v) => v.id === id);
const entries = makeIndex(rooms);
const authors = [
	...new Set(stories.flatMap((v) => v.posts.map((p) => p.author))),
];
const icons = {
	timeline: '<path d="M3 5q4-2 9 1 5-3 9-1v14q-4-2-9 1-5-3-9-1zM12 6v14"/>',
	records: '<path d="M4 4h16v12H9l-5 4zM8 8h8M8 12h5"/>',
	listen:
		'<path d="M3 15v-3a9 9 0 0118 0v3M3 14q0-2 4-2v8q-4 0-4-2zM21 14q0-2-4-2v8q4 0 4-2z"/>',
	film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M10 9v6l5-3zM6 4v16M18 4v16"/>',
	sources:
		'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 17l6-6 4 4 3-3 5 5"/><circle cx="15" cy="8.5" r="1"/>',
	closet: '<path d="M9 5a3 3 0 116 0c0 2-3 2-3 5L2 17v2h20v-2l-10-7"/>',
};
const dock = (a, t, val = "") =>
	btn(
		a,
		'<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[a] + "</svg>" + t,
		val,
	);
let i = 0,
	mode = "wing",
	focus = -1,
	gallery,
	current = null,
	step = -1,
	person = -1,
	loading = true;
const getStored = (key) => {
	try {
		return new Set(
			JSON.parse(localStorage.getItem("chronicle." + key) || "[]"),
		);
	} catch {
		return new Set();
	}
};
const saved = getStored("saved"),
	read = getStored("read");
function store(key, set) {
	try {
		localStorage.setItem("chronicle." + key, JSON.stringify([...set]));
	} catch {}
	$("count").textContent = saved.size;
}
$("count").textContent = saved.size;
function panel(title, body, label = rooms[i].title) {
	$("heading").textContent = title;
	$("eyebrow").textContent = label;
	article.innerHTML = body;
	if (!dialog.open) dialog.showModal();
	dialog.scrollTop = 0;
}
function closeDialog() {
	if (dialog.open) {
		dialog.close();
		article.replaceChildren();
	}
}
function photo(item, caption, href, alt, compare = true) {
	return (
		'<figure><img src="' +
		url(item.key) +
		'" alt="' +
		esc(alt || caption) +
		'"><figcaption>' +
		esc(caption) +
		"　" +
		link(href, "原典") +
		"</figcaption>" +
		(compare && gallery
			? '<div class="actions">' +
				btn("hang", "左の額へ", item.key + ":0") +
				btn("hang", "右の額へ", item.key + ":1") +
				"</div>"
			: "") +
		"</figure>"
	);
}
const videoRecord = (e) =>
	e.videos
		?.map((_, j) =>
			entry(
				"video",
				e.id + "." + j,
				"年表の関連リンク　/　YouTube",
				e.name + "　" + num(j),
			),
		)
		.join("") || "";
function video(id) {
	const [key, n] = id.split("."),
		e = eventBy(key),
		v = e.videos[n];
	panel(
		e.name,
		'<p>年表の公演記録に紐付いた映像です。収録日や映像の公開日は公演日と異なる場合があります。</p><iframe class="film" title="関連映像" referrerpolicy="strict-origin-when-cross-origin" allow="encrypted-media; fullscreen" src="https://www.youtube-nocookie.com/embed/' +
			v +
			'"></iframe><p>' +
			link("https://www.youtube.com/watch?v=" + v, "YouTubeで開く") +
			"</p>" +
			btn("event", "この日の記録へ", key, "pill"),
		date(e.date) + "　/　関連映像",
	);
}
function workButton(id) {
	const w = findWork(id);
	return entry(
		"work",
		id,
		date(w.photos[0].releaseDate),
		w.photos[0].work,
		w.photos[0].key,
	);
}
function recordButton(v, n = 0) {
	const p = v.posts[n];
	return entry(
		"post",
		v.id + "." + n,
		date(p.date) + "　" + p.author + "　" + p.medium,
		v.title,
		p.images[0]?.key,
	);
}
function eventButton(e) {
	const cover =
		e.records.flatMap((p) => p.images)[0]?.key ||
		findWork(e.works[0]).photos[0].key;
	return entry(
		"event",
		e.id,
		date(e.date) +
			(e.kind ? "　" + e.kind : "") +
			(read.has(String(e.id)) ? "　✓" : "") +
			(e.venue ? "　" + e.venue : ""),
		e.name,
		cover,
	);
}
function syncView() {
	document.querySelectorAll("[data-mode]").forEach((b) => {
		b.classList.toggle(
			"active",
			b.dataset.mode === (mode === "look" ? "wardrobe" : mode),
		);
	});
	const poster =
		mode === "hall"
			? 0
			: mode === "plan"
				? 1
				: mode === "wardrobe"
					? 8 + i
					: mode === "look"
						? 14 + i * 2 + focus
						: i + 2;
	$("poster").src = stills[poster] || "./still" + poster + ".jpg";
	const wardrobe = mode === "look" || mode === "wardrobe",
		wide = mode === "plan" || mode === "hall";
	const changed = [0, 1].some((k) => gallery?.loan(i, k));
	$("stations").innerHTML = wide
		? dock("timeline", "第" + (i + 1) + "章へ") +
			dock("sources", "展示案内", "guide") +
			dock("records", "みんなの記録")
		: wardrobe
			? dock("closet", "左の衣装", "0") +
				dock("closet", "右の衣装", "1") +
				dock("timeline", "歴史展示へ") +
				dock("listen", "試聴席")
			: dock("timeline", "出来事") +
				dock("records", "メンバーの記録") +
				dock("listen", "試聴席") +
				dock("film", "映像と告知") +
				dock(
					"sources",
					changed ? "比較を終了" : "写真の出典",
					changed ? "clear" : "",
				);
	$("status").textContent = loading
		? "3Dを準備中　資料はすぐに読めます"
		: !gallery
			? "撮影画像で表示中　下のボタンで資料を開けます"
			: changed
				? "紫の銘板は比較用の資料です"
				: wide
					? "ドラッグで見回し、壁を選んで移動"
					: wardrobe
						? "衣装を選択して回転・拡大"
						: "額や展示台を選んで資料を開く";
	$("zoom").hidden = !gallery;
	gallery?.go(i, mode, focus);
}
function setView(m, k = -1) {
	mode = m;
	focus = k;
	syncView();
}
function chapter(n, move = true) {
	closeDialog();
	i = (n + 6) % 6;
	current = null;
	const r = rooms[i];
	setView("wing");
	$("chapters").innerHTML = rooms
		.map((c, j) =>
			btn(
				"chapter",
				"<strong>" + c.years + "</strong><span>" + c.title + "</span>",
				j,
				j === i ? "active" : "",
			),
		)
		.join("");
	const tab = $("chapters").children[i];
	tab.setAttribute("aria-current", "step");
	$("chapters").scrollLeft =
		tab.offsetLeft -
		$("chapters").offsetLeft -
		($("chapters").clientWidth - tab.offsetWidth) / 2;
	reader.innerHTML =
		'<div class="kicker">CHAPTER ' +
		num(i) +
		"　/　" +
		r.years +
		"</div><h1>" +
		r.title +
		"</h1><h3>" +
		r.lead +
		'</h3><p class="intro">' +
		r.intro +
		"</p>" +
		btn("event", "当時をたどる", r.events[0].id, "big") +
		'<div class="list">' +
		r.events.map(eventButton).join("") +
		"</div>" +
		"<section><h3>メンバーの記録</h3>" +
		r.voices.map((v) => recordButton(v)).join("") +
		"</section>" +
		"<section><h3>章の出典</h3>" +
		refs(r.links) +
		r.works.map((w) => workButton(w.id)).join("") +
		"</section>" +
		"<section>" +
		btn(
			i === 5 ? "end" : "chapter",
			i === 5 ? "出口へ" : "次章　" + rooms[(i + 1) % 6].title,
			i + 1,
			"big",
		) +
		"</section>";
	reader.scrollTop = 0;
	if (move) {
		setRoute("chapter/" + (i + 1));
		if (mobile()) window.scrollTo(0, 0);
	}
}
function setRoute(path) {
	if (location.hash !== "#" + path)
		try {
			history.replaceState(null, "", "#" + path);
		} catch {}
}
function jump(id, all = false) {
	const e = eventBy(id);
	if (!e) return;
	closeDialog();
	if (e.i !== i || mode !== "wing") chapter(e.i, false);
	current = e;
	person = -1;
	step = all ? -1 : 0;
	read.add(String(e.id));
	store("read", read);
	setRoute("event/" + e.id);
	drawEvent(true);
}
function record(p, inline = false) {
	const source = p.medium === "関連資料";
	return (
		'<div class="story"><small>' +
		date(p.date) +
		"　/　" +
		esc(p.medium) +
		"</small><h4>" +
		esc(p.author) +
		"</h4>" +
		(p.images.length
			? photo(
					p.images[0],
					p.author + "　記事内写真 " + p.images[0].order,
					p.url,
					p.author,
					false,
				)
			: "") +
		"<p>" +
		esc(p.summary) +
		'</p><div class="note">編集要約　·　' +
		link(p.url, "原典を開く") +
		"</div>" +
		(!inline && !source
			? btn(
					"post",
					"記事の写真・関連作品へ　→",
					p.story +
						"." +
						storyBy(p.story).posts.findIndex((q) => q.url === p.url),
					"link",
				)
			: "") +
		"</div>"
	);
}
function drawEvent(scroll = false) {
	const e = current,
		all = step < 0,
		pages = phases(e),
		visible = all ? pages : [pages[step]],
		last = all || step === pages.length - 1;
	let body =
		'<div class="row">' +
		btn("chapter", "← " + rooms[i].title, i, "link") +
		btn(
			"bookmark",
			saved.has(String(e.id)) ? "✓ 保存済み" : "＋ しおり",
			e.id,
			"pill",
		) +
		"</div>" +
		'<div class="kicker">' +
		date(e.date) +
		(e.kind ? "　" + e.kind : "") +
		"</div><h1>" +
		esc(e.name) +
		'</h1><div class="muted">' +
		esc(e.eventTitle) +
		"<br>" +
		esc(e.venue) +
		"</div>" +
		'<div class="pills">' +
		btn("step", "当時をたどる", 0, !all ? "active" : "") +
		btn("step", "一覧で見る", -1, all ? "active" : "") +
		"</div>";
	if (!all)
		body +=
			'<div class="note">' +
			(step + 1) +
			" / " +
			pages.length +
			"　" +
			(last ? "最後の記録です" : "この先の記録はまだ表示していません") +
			"</div>";
	for (const p of visible) {
		body += "<section><h3>" + p.label + "</h3>";
		if (p.key === "day") {
			body += "<p>" + esc(last ? e.body : e.day) + "</p>";
			if (e.eventTitle)
				body +=
					'<p class="note">出典　わーすたアーカイブ年表　#' + e.id + "</p>";
		}
		if (p.posts.length > 1 && !all)
			body +=
				'<div class="pills">' +
				btn("person", "全員", -1, person === -1 ? "active" : "") +
				p.posts
					.map((post, j) =>
						btn("person", esc(post.author), j, person === j ? "active" : ""),
					)
					.join("") +
				"</div>";
		body +=
			p.posts
				.filter((_, j) => all || person < 0 || person === j)
				.map((post) => record(post, !last))
				.join("") + "</section>";
	}
	if (!all && last && e.day !== e.body)
		body +=
			"<section><h3>この日の記録をつなぐ</h3><p>" +
			esc(e.body) +
			"</p></section>";
	if (!all)
		body +=
			'<div id="pages">' +
			btn(
				"step",
				step ? "‹ 一つ前へ" : "章の入口",
				step ? step - 1 : "back",
				"pill",
			) +
			(last
				? btn("step", "一覧・出典へ", -1, "pill")
				: btn(
						"step",
						"次へ　" + pages[step + 1].label + " ›",
						step + 1,
						"pill active",
					)) +
			"</div>";
	if (last) {
		const missing = ["開催前", "当日", "終演後", "後年の回想"].filter(
			(_, j) =>
				!e.records.some(
					(p) => p.phase === ["before", "day", "after", "later"][j],
				),
		);
		if (!e.kind && missing.length)
			body +=
				'<p class="muted">この展示で未収録の発信　' +
				missing.join("・") +
				"</p>";
		body +=
			'<section><h3>関連する音と映像</h3><p class="note">作品は聴き比べ用です。当日の演奏曲とは限りません。</p>' +
			e.works.map(workButton).join("") +
			videoRecord(e) +
			"</section>" +
			"<section><h3>出典と関連資料</h3>" +
			refs([
				...(rooms[i].links || []),
				...(e.refs || []),
				...e.records.map((p) => [
					date(p.date) + "　" + p.author + "　" + p.medium,
					p.url,
				]),
			]) +
			"</section>" +
			"<section><h3>別の舞台へ</h3>" +
			e.related.map((id) => eventButton(eventBy(id))).join("") +
			"</section>";
	}
	const at = eventList.findIndex((v) => v.id === e.id);
	if (last)
		body +=
			"<section>" +
			(at + 1 < eventList.length
				? btn(
						"event",
						"次の記録　" + eventList[at + 1].name,
						eventList[at + 1].id,
						"big",
					)
				: btn("end", "出口へ", "", "big")) +
			"</section>";
	reader.innerHTML = body;
	if (scroll) {
		reader.scrollTop = 0;
		if (mobile()) reader.scrollIntoView({ block: "start" });
	}
}
function compare(story) {
	const v = storyBy(story);
	panel(
		v.title,
		"<p>" +
			esc(v.lead) +
			'</p><div class="compare">' +
			v.posts
				.map(
					(p, j) =>
						"<section>" +
						record(p, true) +
						btn("post", "個別の資料へ", story + "." + j, "pill") +
						"</section>",
				)
				.join("") +
			"</div>",
		"読み比べ　/　" + rooms[v.i].title,
	);
}
function post(id) {
	const [story, n] = id.split("."),
		v = storyBy(story),
		p = v.posts[+n];
	panel(
		v.title,
		"<p>" +
			esc(v.lead) +
			'</p><div class="pills">' +
			v.posts
				.map((a, j) =>
					btn(
						"post",
						a.author + "　" + a.medium,
						v.id + "." + j,
						+n === j ? "active" : "",
					),
				)
				.join("") +
			"</div>" +
			'<div class="row"><h3>' +
			p.author +
			"</h3><small>" +
			p.date +
			"　" +
			p.medium +
			"</small></div>" +
			(p.images[0]
				? photo(
						p.images[0],
						p.author + "　掲載写真 " + p.images[0].order,
						p.url,
						p.author,
					)
				: '<p class="note">Xの添付画像は未確認です。ブログ写真の掲載元は別に表示します。</p>') +
			"<small>編集要約</small><p>" +
			esc(p.summary) +
			"</p>" +
			link(p.url, p.medium + "で原文を読む") +
			(v.posts.length > 1
				? "<p>" + btn("compare", "並べて読み比べる", v.id, "big") + "</p>"
				: "") +
			p.images
				.slice(1)
				.map((f) =>
					photo(f, p.author + "　掲載写真 " + f.order, p.url, p.author),
				)
				.join("") +
			"<section><h3>関連する展示</h3>" +
			eventList
				.filter((e) => e.records.some((x) => x.url === p.url))
				.map(eventButton)
				.join("") +
			workButton(v.piece) +
			(v.related ? workButton(v.related) : "") +
			"</section>" +
			btn("records", "この章の記録へ", v.i, "link"),
		rooms[v.i].title,
	);
}
function costumeSources(w) {
	if (!w.costumes.length) return "";
	return (
		'<section><h3>公式衣装博物館の関連資料</h3><p class="note">公開目録へのリンクです。詳細の閲覧には会員登録が必要な場合があります。着用日は告知で確認できた例を示します。</p>' +
		w.costumes
			.map(
				(c) =>
					"<p>" +
					link(c.sourceUrl, c.name) +
					"</p>" +
					(c.event
						? '<p class="muted">着用日　' +
							date(c.event.appearanceDate) +
							"<br>" +
							link(c.event.sourceUrl, c.event.sourceTitle) +
							"</p>"
						: ""),
			)
			.join("") +
		"</section>"
	);
}
function work(id) {
	const w = findWork(id);
	panel(
		w.photos[0].work,
		"<h3>" +
			esc(w.title) +
			"</h3>" +
			photo(
				w.photos[0],
				date(w.photos[0].releaseDate) + "　" + w.photos[0].caption,
				w.photos[0].sourceUrl,
				w.photos[0].caption,
			) +
			"<p>" +
			esc(w.text) +
			"</p><section><h3>聴きどころ</h3><p>" +
			esc(w.listen) +
			"</p><small>オンライン試聴　/　Apple Music</small>" +
			w.songs
				.map(
					([a, b, t, version]) =>
						"<section><strong>" +
						esc(t) +
						'</strong><p class="note">' +
						esc(version) +
						"</p>" +
						btn("play", "試聴する", a + "." + b, "pill") +
						"　" +
						link(
							"https://music.apple.com/jp/album/" + a + "?i=" + b,
							"Apple Music",
						) +
						"<div></div></section>",
				)
				.join("") +
			"</section>" +
			w.photos
				.slice(1)
				.map((p) =>
					photo(
						p,
						date(p.releaseDate) + "　" + p.caption,
						p.sourceUrl,
						p.caption,
					),
				)
				.join("") +
			costumeSources(w) +
			stories
				.filter((v) => v.piece === id || v.related === id)
				.map((v) => recordButton(v))
				.join("") +
			"<section>" +
			btn("listen", "この章の全作品", w.i, "pill") +
			"</section>",
		rooms[w.i].title,
	);
}
function search(author = "", type = "") {
	const options = (xs, first) =>
		'<option value="">' +
		first +
		"</option>" +
		xs.map((x) => "<option>" + x + "</option>").join("");
	panel(
		"資料検索",
		'<input id="query" type="search" placeholder="公演・会場・曲名・日付を検索" aria-label="検索"><div class="split" style="margin:12px 0"><select id="filterMember" aria-label="メンバー">' +
			options(authors, "歴代メンバー全員") +
			'</select><select id="filterType" aria-label="資料の種類">' +
			options([...new Set(entries.map((x) => x.type))], "全資料") +
			'</select></div><select id="filterRoom" aria-label="年代"><option value="">全期間</option>' +
			rooms
				.map(
					(r, j) =>
						'<option value="' +
						j +
						'">' +
						r.years +
						"　" +
						r.title +
						"</option>",
				)
				.join("") +
			'</select><div id="results"></div>',
		"2015 — 2025　/　収録資料",
	);
	$("filterMember").value = author;
	$("filterType").value = type;
	function update() {
		const hits = filterIndex(entries, {
			query: $("query").value,
			chapter: $("filterRoom").value,
			author: $("filterMember").value,
			type: $("filterType").value,
		});
		$("results").innerHTML =
			'<p class="note">' +
			hits.length +
			" 件　/　この企画展に収録した資料が対象です。</p>" +
			hits
				.map((e) =>
					e.type === "出典"
						? "<p>" + link(e.key, e.title) + "</p>"
						: entry(
								{
									出来事: "event",
									映像: "video",
									衣装: "costume",
									作品: "work",
								}[e.type] || "post",
								e.type === "衣装" ? e.i + "." + e.key : e.key,
								e.date + "　" + e.type + "　" + e.authors.join("・"),
								e.title,
								e.photo,
							),
				)
				.join("");
	}
	for (const key of ["filterMember", "filterRoom", "filterType", "query"])
		$(key).oninput = update;
	update();
}

const photos = new Map();
for (const v of stories)
	v.posts.forEach((p, n) => {
		for (const f of p.images)
			photos.set(f.key, {
				...f,
				name: p.author,
				type: p.medium,
				date: p.date,
				source: p.url,
				act: "post",
				value: v.id + "." + n,
				caption: "記事内写真 " + f.order,
			});
	});
for (const w of works)
	for (const f of w.photos)
		photos.set(f.key, {
			...f,
			name: f.work,
			type: "作品",
			date: f.releaseDate,
			source: f.sourceUrl,
			act: "work",
			value: w.id,
		});
function onWall(k) {
	return gallery?.loan(i, k) || photos.get(rooms[i].art[k].key);
}
function sources(slot) {
	const slots = slot == null ? [0, 2, 1] : [slot];
	panel(
		"展示写真と出典",
		"<p>左右の額には、記事の写真やジャケットを選んで並べられます。中央の写真はそのまま残ります。</p>" +
			slots
				.map((k) => {
					const p = onWall(k);
					return (
						"<section><small>" +
						["左", "右", "中央"][k] +
						"の額　/　" +
						p.type +
						"</small><h3>" +
						esc(p.name) +
						"</h3>" +
						photo(p, date(p.date) + "　" + p.caption, p.source, p.name, false) +
						btn(
							p.act,
							p.act === "work" ? "作品と音楽へ" : "この記事を読む",
							p.value,
							"big",
						) +
						"</section>"
					);
				})
				.join("") +
			"<section>" +
			btn("records", "別の写真を探す", i, "pill") +
			" " +
			btn("listen", "作品から選ぶ", i, "pill") +
			"</section>",
	);
}
function costume(n, k) {
	if (n !== i) chapter(n);
	const r = rooms[i],
		[title, id, song, copy] = r.looks[k],
		f = r.wardrobe[k];
	closeDialog();
	setView("look", k);
	reader.innerHTML =
		'<div class="row">' +
		btn("chapter", "← 歴史展示へ", i, "link") +
		btn("closet", "もう一着を見る", 1 - k, "pill") +
		"</div><small>衣装習作　/　" +
		r.years +
		"</small><h1>" +
		esc(title) +
		"</h1><h3>" +
		esc(song) +
		"</h3><p>" +
		esc(copy) +
		'</p><p class="note">公式写真の配色やシルエットから制作した解釈模型です。背面や細部には推定を含みます。</p>' +
		photo(f, date(f.date) + "　" + f.caption, f.source, song, false) +
		workButton(id);
	reader.scrollTop = 0;
	current = null;
	setRoute("chapter/" + (i + 1));
	if (mobile()) window.scrollTo(0, 0);
}
function records(n) {
	const r = rooms[n];
	panel(
		"メンバーの記録",
		r.voices
			.map(
				(v) =>
					"<section><h3>" +
					esc(v.title) +
					"</h3><p>" +
					esc(v.lead) +
					"</p>" +
					v.posts.map((_, j) => recordButton(v, j)).join("") +
					"</section>",
			)
			.join("") +
			"<section>" +
			btn("members", "年代をこえて読む", "", "big") +
			"</section>",
		r.title,
	);
}
function listen(n) {
	const r = rooms[n];
	panel(
		"試聴席",
		"<p>作品を選ぶと、ジャケットや聴きどころを見ながら収録曲を試聴できます。冒頭はこの章に合わせて選んだ作品です。試聴にはインターネット接続が必要です。</p>" +
			[
				...r.tracks.map(findWork),
				...r.works.filter((w) => !r.tracks.includes(w.id)),
			]
				.map(
					(w) =>
						workButton(w.id) +
						'<p class="muted">' +
						w.songs.map((s) => esc(s[2])).join("　/　") +
						"</p>",
				)
				.join(""),
		r.title,
	);
}
function film() {
	const r = rooms[i],
		videos = r.events.map(videoRecord).join("");
	panel(
		"映像と告知",
		"<h3>関連映像</h3>" +
			(videos || "<p>この章に紐づく映像は未収録です。</p>") +
			btn("videos", "全章の映像を見る", "", "pill") +
			r.history
				.map(
					([, id, d, t, b, h, ...links]) =>
						"<section><small>" +
						d +
						"</small><h3>" +
						esc(t) +
						"</h3><p>" +
						esc(b) +
						"</p><p>" +
						esc(h) +
						"</p>" +
						refs(links) +
						"</section>",
				)
				.join("") +
			"<section><h3>この時代を読む</h3>" +
			refs(r.links) +
			r.events
				.map(
					(e) =>
						refs(e.refs) +
						e.records
							.filter((p) => p.medium === "関連資料")
							.map((p) => record(p, true))
							.join(""),
				)
				.join("") +
			"</section>",
	);
}
function guide() {
	panel(
		"館内案内",
		"<p>展示壁の額を押すと、写真と掲載元が開きます。手前のレコードは音楽、本は出来事、映写機は映像と告知の入口です。</p><p>大広間でドラッグすると周囲を見回せます。俯瞰では壁を選んで移動できます。各章の「衣装」で模型を選び、横にドラッグすると一周できます。</p>" +
			rooms
				.map((r, j) =>
					entry(
						"chapter",
						j,
						num(j) + "　/　" + r.years,
						r.title,
						r.art[2].key,
					),
				)
				.join("") +
			'<section><p class="muted">非公式の個人鑑賞用企画展。本文は編集要約です。写真・音楽・映像の権利は各権利者に帰属します。原典の掲載日と出来事の日付は異なる場合があります。閲覧記録としおりはこのブラウザに保存されます。</p>' +
			btn("end", "観覧の記録", "", "pill") +
			"</section>",
		"わーすたの10年展　/　記憶の回廊",
	);
}
function choose({ i: n, k, kind }) {
	if (mode === "hall" || mode === "plan" || n !== i || kind === "wing") {
		chapter(n);
		return;
	}
	if (kind === "dress") costume(n, k);
	if (kind === "print") sources(k);
	if (kind === "Chronology") actions.timeline();
	if (kind === "Listening") listen(n);
	if (kind === "Cinema") film();
}
const actions = {
	chapter: (v) => chapter(+v),
	event: (v) => jump(v),
	post,
	compare,
	work,
	video,
	film,
	guide,
	search: () => search(),
	videos: () => search("", "映像"),
	author: (v) => search(v),
	members: () =>
		panel(
			"メンバーから読む",
			authors
				.map((a) => {
					const posts = stories
						.flatMap((v) => v.posts)
						.filter((p) => p.author === a);
					return entry(
						"author",
						a,
						posts.length + "件の発信と関連展示",
						a,
						posts.find((p) => p.images.length)?.images[0].key,
					);
				})
				.join(""),
			"全章　/　ブログ・X",
		),
	step(v) {
		if (v === "back") return chapter(i);
		step = Number(v);
		person = -1;
		drawEvent(true);
	},
	person(v) {
		person = Number(v);
		drawEvent();
	},
	bookmark(id) {
		if (saved.has(id)) saved.delete(id);
		else saved.add(id);
		store("saved", saved);
		drawEvent();
	},
	saved: () =>
		panel(
			"しおり",
			eventList
				.filter((e) => saved.has(String(e.id)))
				.map(eventButton)
				.join("") ||
				"<p>出来事のページで「＋ しおり」を押すと、ここから読み返せます。</p>",
			"このブラウザの記録",
		),
	end: () =>
		panel(
			"観覧の記録",
			"<p>開いた出来事　" +
				read.size +
				" / " +
				eventList.length +
				"</p>" +
				btn("saved", "しおりを見る", "", "pill") +
				eventList.map(eventButton).join("") +
				btn("chapter", "最初の章に戻る", 0, "big"),
			"わーすたの10年展　/　出口",
		),
	records: (v) => records(v === "" ? i : +v),
	listen: (v) => listen(v === "" ? i : +v),
	timeline() {
		if (mode !== "wing") return chapter(i);
		panel(
			"出来事",
			rooms[i].events.map(eventButton).join("") +
				"<section>" +
				btn("end", "全章の出来事", "", "pill") +
				"</section>",
		);
	},
	sources(v) {
		if (v === "guide") return guide();
		if (v === "clear") {
			gallery.reset(i);
			syncView();
			return;
		}
		sources();
	},
	closet: (v) => costume(i, +v),
	costume: (v) => costume(...v.split(".").map(Number)),
	plus: () => gallery?.mag(1.2),
	minus: () => gallery?.mag(1 / 1.2),
	reset: () => syncView(),
	play(v, b) {
		const [album, song] = v.split(".");
		article.querySelectorAll("iframe").forEach((x) => x.remove());
		b.parentElement.lastElementChild.innerHTML =
			'<iframe title="Apple Music 試聴" allow="autoplay; encrypted-media" src="https://embed.music.apple.com/jp/album/' +
			album +
			"?i=" +
			song +
			'"></iframe>';
		b.parentElement.lastElementChild.scrollIntoView({ block: "nearest" });
	},
	async hang(v, b) {
		const [key, k] = v.split(":"),
			n = i;
		b.disabled = true;
		try {
			await gallery.hang(n, +k, photos.get(key), url(key));
			if (n === i) {
				closeDialog();
				if (mode !== "wing") chapter(n);
				else syncView();
				if (mobile()) window.scrollTo(0, 0);
			}
		} catch {
			b.textContent = "写真の読み込みを再試行";
			b.disabled = false;
		}
	},
};
document.addEventListener("click", (e) => {
	const b = e.target.closest("button");
	if (!b) return;
	const { act, value = "", mode: m } = b.dataset;
	if (act) {
		actions[act](value, b);
	} else if (m) {
		if (mode === "look") chapter(i);
		setView(m);
	}
});
$("brand").onclick = guide;
$("prev").onclick = () => chapter(i - 1);
$("next").onclick = () => chapter(i + 1);
$("close").onclick = closeDialog;
dialog.addEventListener("cancel", closeDialog);
document.addEventListener("keydown", (e) => {
	if (dialog.open) return;
	if (e.key === "Escape") chapter(i);
	else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
		const d = e.key === "ArrowRight" ? 1 : -1;
		if (e.target === $("world")) gallery?.drag(0.075 * d, 0);
		else chapter(i + d);
	} else if (e.key === "+") actions.plus();
	else if (e.key === "-") actions.minus();
});
function route() {
	const [, kind, v] = location.hash.match(/^#(event|chapter)\/(\w+)$/) || [];
	chapter(kind === "chapter" && /^[1-6]$/.test(v) ? +v - 1 : 0, false);
	if (kind === "event") jump(v);
}
window.addEventListener("hashchange", route);
route();
async function load() {
	try {
		const compressed = hall
			? new Blob([Uint8Array.from(atob(hall), (c) => c.charCodeAt(0))]).stream()
			: (await fetch("./hall.glb.gz")).body;
		const buffer = await new Response(
			compressed.pipeThrough(new DecompressionStream("gzip")),
		).arrayBuffer();
		gallery = await createGallery($("world"), buffer, choose);
		$("world").addEventListener(
			"webglcontextlost",
			() => {
				gallery = null;
				$("stage").classList.remove("ready");
				syncView();
			},
			{ once: true },
		);
		$("stage").classList.add("ready");
	} catch (error) {
		console.warn("3D", error);
	}
	loading = false;
	syncView();
}
load();
