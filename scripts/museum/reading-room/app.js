const $ = (id) => document.getElementById(id);
const rooms = {
	origin: "結成と初披露",
	records: "舞台が作品になる",
	live: "ライブのかたち",
	transition: "卒業発表と新しい作品",
	revisit: "曲で過去をたどる",
	anniversary: "10周年と、はじまりの記憶",
};
const phases = {
	before: "開催前",
	day: "当日",
	after: "終演後",
	recollection: "後年の回想",
	other: "関連資料",
};
const kinds = {
	original: "通常投稿",
	quote: "引用投稿",
	reply: "返信",
	repost: "リポスト",
	rt: "転載の可能性",
};
const colors = {
	"x-tws_nanase": "#66ac7b",
	"x-tws_miri": "#aa87c3",
	"x-tws_ririka": "#76aed5",
	"x-tws_ruka": "#e58278",
	"x-tws_hazuki": "#edbc4b",
};
let catalog,
	wall = [],
	account = "",
	request = 0,
	current,
	editing;
const fmt = (n) => n.toLocaleString("ja-JP");
const events = new Map();
const eventLabel = (e) => e.day + "　" + e.name + "　#" + e.id;
function el(tag, text, cls) {
	const n = document.createElement(tag);
	if (text != null) n.textContent = text;
	if (cls) n.className = cls;
	return n;
}
function link(text, url) {
	const a = el("a", text);
	a.href = url;
	a.target = "_blank";
	a.rel = "noopener noreferrer";
	return a;
}
function dot(key) {
	const i = el("i", null, "dot");
	i.style.setProperty("--color", colors[key] || "#597b65");
	return i;
}
function error(message = "") {
	$("error").hidden = !message;
	$("error").textContent = message;
	if (message) $("error").scrollIntoView({ block: "nearest" });
}
async function api(path, input = {}) {
	const res = await fetch("/" + path, {
		method: "POST",
		cache: "no-store",
		headers: { "Content-Type": "application/json", "X-Reading-Room": "1" },
		body: JSON.stringify(input),
	});
	if (!res.ok)
		throw Error(
			res.status === 400
				? "検索条件や入力内容を確認してください。"
				: "ローカルDBに接続できません。起動状態を確認して再試行してください。",
		);
	return res.json();
}
function offset(day, n) {
	const date = new Date(day + "T00:00:00Z");
	date.setUTCDate(date.getUTCDate() + n);
	return date.toISOString().slice(0, 10);
}
function setRange(name) {
	const event = events.get($("event").value);
	if (event) {
		const [a, b] = {
			before: [-7, -1],
			day: [0, 0],
			after: [1, 7],
			all: [-7, 7],
			initial: [-1, 1],
		}[name];
		$("from").value = offset(event.day, a);
		$("to").value = offset(event.day, b);
	}
	for (const b of $("ranges").children) {
		b.disabled = !event;
		b.setAttribute("aria-pressed", String(b.dataset.range === name));
	}
}
function member(key) {
	account = key;
	for (const b of $("members").children)
		b.setAttribute("aria-pressed", String(b.dataset.key === key));
}
function poster(row) {
	const div = el("div", null, "by");
	div.append(dot(row.account), el("strong", row.name), el("time", row.time));
	return div;
}
function source(row) {
	return link("Xで原投稿を見る ↗", row.url);
}
function wallLink(row) {
	return link(
		"壁で見る ↗",
		"/visit/#x-" +
			row.id +
			"-" +
			row.room +
			"-" +
			row.phase +
			"-" +
			(row.event || 0),
	);
}
function render() {
	const { result, params, event } = current;
	$("count").textContent = fmt(result.count) + " 件の投稿";
	const filters = [
		params.account &&
			catalog.members.find((m) => m.account === params.account)?.name,
		(params.from || params.to) &&
			(params.from || "") + " 〜 " + (params.to || ""),
		kinds[params.type],
		params.attachment && $("attachment").selectedOptions[0].textContent,
	].filter(Boolean);
	$("hint").textContent = [
		filters.join("　·　"),
		event
			? eventLabel(event) + "　｜　日付による抽出・関連未確認"
			: "日本時間の記録です。現存・掲載可否は未確認です。",
	]
		.filter(Boolean)
		.join("\n");
	const list = $("posts");
	list.replaceChildren();
	let day = "";
	if (!result.rows.length)
		list.append(
			el(
				"p",
				"該当する史料がありません。期間や投稿の種類を変えてみてください。",
				"post",
			),
		);
	for (const row of result.rows) {
		if (row.day !== day) {
			day = row.day;
			const h = el(
				"h3",
				new Intl.DateTimeFormat("ja-JP", {
					dateStyle: "full",
					timeZone: "Asia/Tokyo",
				}).format(new Date(day)),
				"day",
			);
			if (event)
				h.append(
					el(
						"small",
						day === event.day
							? "公演登録日"
							: day < event.day
								? "登録日より前"
								: "登録日より後",
					),
				);
			list.append(h);
		}
		const article = el("article", null, "post"),
			top = poster(row),
			tags = el("div", null, "meta");
		tags.append(el("span", kinds[row.kind] || "分類未確認"));
		if (row.photo) tags.append(el("span", "写真"));
		if (row.video) tags.append(el("span", "動画・GIF"));
		if (row.attached && !row.photo && !row.video)
			tags.append(el("span", "添付あり"));
		top.append(tags);
		const p = el("p");
		if (!row.body)
			p.textContent = "本文の収録なし。投稿日時と出典を保存しています。";
		else {
			const q = params.q.trim();
			const i = q ? row.body.toLowerCase().indexOf(q.toLowerCase()) : -1;
			if (i < 0) p.textContent = row.body;
			else
				p.append(
					row.body.slice(0, i),
					el("mark", row.body.slice(i, i + q.length)),
					row.body.slice(i + q.length),
				);
		}
		const actions = el("div", null, "actions");
		actions.append(source(row));
		const candidate = wall.find((s) => s.version === row.version);
		if (candidate) {
			const picked = el("button", "✓ 展示候補", "picked");
			picked.onclick = () => switchView(true, candidate.key);
			actions.append(picked);
		} else if (row.body && ["original", "quote", "reply"].includes(row.kind)) {
			const button = el("button", "＋ 展示候補に加える");
			button.onclick = () => edit(row, event);
			actions.append(button);
		}
		article.append(top, p, actions);
		list.append(article);
	}
	const { page } = params;
	$("pages").hidden = result.count <= result.size;
	$("pages").querySelector("span").textContent =
		page + 1 + " / " + Math.ceil(result.count / result.size);
	$("prev").disabled = !page;
	$("next").disabled = (page + 1) * result.size >= result.count;
}
async function load(page = 0, scroll = false, repeat = false) {
	const id = ++request;
	const event = repeat ? current.event : events.get($("event").value);
	if (!repeat && $("event").value && !event) {
		error("公演は候補から選択するか、入力欄を空にしてください。");
		return;
	}
	const params = repeat
		? { ...current.params, page }
		: {
				page,
				account,
				from: $("from").value,
				to: $("to").value,
				q: $("query").value,
				type: $("type").value,
				attachment: $("attachment").value,
				order: $("order").value,
			};
	if (params.from && params.to && params.from > params.to) {
		error("終了日には開始日以降の日付を選んでください。");
		return;
	}
	error();
	$("count").textContent = "検索中…";
	$("hint").textContent = "";
	$("posts").replaceChildren();
	$("pages").hidden = true;
	try {
		const result = await api("search", params);
		if (id !== request) return;
		current = { params, event, result };
		render();
		if (scroll) $("results").scrollIntoView({ block: "start" });
	} catch (e) {
		if (id === request) {
			error(e.message);
			$("count").textContent = "検索できませんでした";
		}
	}
}
function renderWall() {
	$("number").textContent = wall.length;
	const root = $("walls");
	root.replaceChildren();
	if (!wall.length) root.append(el("p", "投稿から展示候補を選んでください。"));
	let index = 0;
	for (const [room, title] of Object.entries(rooms)) {
		index++;
		const rows = wall.filter((s) => s.room === room);
		if (!rows.length) continue;
		const grid = el("div", null, "grid");
		root.append(
			el("h3", "第" + index + "室　" + title + "　／　" + rows.length + "件"),
			grid,
		);
		for (const row of rows) {
			const article = el("article", null, "post");
			article.id = row.key;
			const top = poster(row);
			top.querySelector("time").textContent = row.day + " " + row.time;
			const actions = el("div", null, "actions");
			actions.append(source(row));
			if (catalog.hasGallery) actions.append(wallLink(row));
			const remove = el("button", "候補から外す");
			remove.onclick = async () => {
				if (
					!confirm(
						"この編集要約を展示候補から外しますか？ 原投稿は保存されます。",
					)
				)
					return;
				remove.disabled = true;
				try {
					await api("remove", row);
					await refresh();
				} catch (e) {
					error(e.message);
					remove.disabled = false;
				}
			};
			actions.append(remove);
			article.append(
				top,
				el("p", row.summary),
				el("div", phases[row.phase] + " ・ 編集要約（確認待ち）", "meta"),
			);
			if (row.event)
				article.append(el("div", row.event_day + "　" + row.title, "meta"));
			article.append(el("div", "該当箇所　" + row.locator, "meta"), actions);
			grid.append(article);
		}
	}
}
async function refresh() {
	wall = await api("wall");
	renderWall();
	if (current) render();
}
function switchView(saved, key) {
	$("research").hidden = saved;
	$("collection").hidden = !saved;
	$("browse").setAttribute("aria-pressed", String(!saved));
	$("saved").setAttribute("aria-pressed", String(saved));
	if (key && $(key)) $(key).scrollIntoView({ block: "center" });
	else window.scrollTo(0, 0);
}
function edit(row, event) {
	editing = row;
	$("proposal").reset();
	$("byline").textContent =
		row.name + "　" + row.day + " " + row.time + "　／　" + kinds[row.kind];
	const year = Number(row.day.slice(0, 4));
	$("room").value =
		Object.keys(rooms)[
			[2015, 2018, 2020, 2022, 2024, Infinity].findIndex((n) => year <= n)
		];
	$("relation").value = event?.id || "";
	$("phase").value = "other";
	$("status").className = "";
	$("status").textContent = "非公開の確認待ちとして保存します。";
	$("editor").showModal();
}
$("proposal").onsubmit = async (e) => {
	e.preventDefault();
	$("submit").disabled = true;
	try {
		const { changed } = await api("save", {
			version: editing.version,
			room: $("room").value,
			event: Number($("relation").value) || null,
			phase: $("phase").value,
			summary: $("summary").value.trim(),
			locator: $("locator").value.trim(),
		});
		await refresh();
		if (!changed)
			throw Error(
				"保存できません。登録済みか、公演日と投稿の関係、資料の状態を確認してください。",
			);
		$("editor").close();
	} catch (e) {
		$("status").className = "error";
		$("status").textContent = e.message;
	} finally {
		$("submit").disabled = false;
	}
};
$("close").onclick = () => $("editor").close();
$("browse").onclick = $("back").onclick = () => switchView(false);
$("saved").onclick = () => switchView(true);
$("filters").onsubmit = (e) => {
	e.preventDefault();
	load(0, true);
};
$("toggle").onclick = () => {
	const expand = $("toggle").getAttribute("aria-expanded") !== "true";
	$("toggle").setAttribute("aria-expanded", String(expand));
	$("toggle").textContent = expand ? "条件を閉じる −" : "条件を開く ＋";
};
$("reset").onclick = () => {
	HTMLFormElement.prototype.reset.call($("filters"));
	$("order").value = "asc";
	member("");
	setRange("");
	load();
};
$("prev").onclick = () => load(current.params.page - 1, true, true);
$("next").onclick = () => load(current.params.page + 1, true, true);
$("order").onchange = () => load();
$("event").oninput = () => {
	const valid = events.has($("event").value);
	if (valid || !$("event").value) {
		if (!valid) $("from").value = $("to").value = "";
		setRange("all");
		load();
	} else for (const b of $("ranges").children) b.disabled = true;
};
for (const button of $("ranges").children)
	button.onclick = () => {
		setRange(button.dataset.range);
		load();
	};
for (const id of ["from", "to"])
	$(id).onchange = () => {
		for (const b of $("ranges").children)
			b.setAttribute("aria-pressed", "false");
	};
for (const id of ["type", "attachment"]) $(id).onchange = () => load();

async function init() {
	[catalog, wall] = await Promise.all([api("catalog"), api("wall")]);
	$("inventory").textContent =
		catalog.members.length +
		"人　 /　" +
		fmt(catalog.total) +
		"投稿　 /　非公開・編集用";
	document.querySelector(".gallery").hidden = !catalog.hasGallery;
	for (const row of [{ account: "", name: "全員" }, ...catalog.members]) {
		const b = el("button");
		b.type = "button";
		b.dataset.key = row.account;
		b.append(dot(row.account), row.name);
		b.onclick = () => {
			member(row.account);
			load();
		};
		$("members").append(b);
	}
	member("");
	$("relation").add(new Option("公演を指定しない", ""));
	for (const e of catalog.events) {
		const name = eventLabel(e);
		events.set(name, e);
		const option = document.createElement("option");
		option.value = name;
		$("events").append(option);
		$("relation").add(new Option(name, e.id));
	}
	for (const [id, values] of [
		["room", rooms],
		["phase", phases],
	])
		for (const [key, label] of Object.entries(values))
			$(id).add(new Option(label, key));
	const day = new URLSearchParams(location.hash.slice(1)).get("day");
	const initial = catalog.events.find((e) => e.id === 167);
	if (day && /^\d{4}-\d\d-\d\d$/.test(day)) {
		$("from").value = $("to").value = day;
		setRange("");
	} else if (initial) {
		$("event").value = eventLabel(initial);
		setRange("initial");
		$("type").value = "original";
	}
	renderWall();
	await load();
}
init().catch((e) => error(e.message));
