// Loaded before the prototype counts its stations, only on the local editor.
(() => {
	const items = JSON.parse(document.getElementById("selections").textContent);
	const labels = {
		before: "開催前",
		day: "当日",
		after: "終演後",
		recollection: "後年の回想",
		other: "関連資料",
	};
	const accents = {
		廣川奈々聖: "#417752",
		松田美里: "#694c94",
		三品瑠香: "#a3484b",
		小玉梨々華: "#306995",
		坂元葉月: "#945e19",
	};
	function node(tag, text) {
		const n = document.createElement(tag);
		n.textContent = text;
		return n;
	}
	function link(label, href) {
		const n = node("a", label);
		n.href = href;
		n.target = "_blank";
		n.rel = "noopener noreferrer";
		return n;
	}
	function print(row) {
		const canvas = document.createElement("canvas");
		canvas.width = 1184;
		canvas.height = 672;
		const c = canvas.getContext("2d");
		c.scale(2, 2);
		const color = accents[row.name] || "#365945";
		c.fillStyle = "#fff9e8";
		c.fillRect(0, 0, 592, 336);
		c.fillStyle = color;
		c.fillRect(0, 0, 12, 336);
		c.font = "bold 30px sans-serif";
		c.fillText(row.name, 36, 51);
		c.font = "20px sans-serif";
		c.fillText(row.day.replaceAll("-", ".") + "　" + row.time, 345, 48);
		for (let y = 75; y < 312; y += 44) {
			c.fillStyle = "#dfd5bb";
			c.fillRect(36, y, 520, 1);
		}
		c.fillStyle = "#382f25";
		let font = 33,
			lines;
		do {
			c.font = "bold " + font + "px serif";
			lines = [""];
			for (const ch of row.summary) {
				if (ch === "\n" || c.measureText(lines.at(-1) + ch).width > 520)
					lines.push("");
				if (ch !== "\n") lines[lines.length - 1] += ch;
			}
			if (lines.length <= 5) break;
			font -= 2;
		} while (font >= 17);
		lines.slice(0, 5).forEach((line, i) => {
			c.fillText(line, 36, 111 + i * 44);
		});
		c.font = "bold 18px sans-serif";
		c.fillStyle = color;
		c.fillText(
			"X  ／  " + labels[row.phase] + "　・　編集要約（確認待ち）",
			36,
			321,
		);
		const figure = node("figure", "");
		figure.className = "exhibit-photo";
		figure.hidden = true;
		const img = new Image();
		img.alt = "";
		img.src = canvas.toDataURL();
		figure.append(img);
		return figure;
	}
	const anchors = {
		origin: "NHKホールの初披露",
		records: "初ワンマンとデビュー盤",
		live: "代々木公園の生バンド公演",
		transition: "同じ日の二つの公演",
		revisit: "楽曲を年代で分けたツアー",
		anniversary: "10周年公演の案内",
	};
	const tails = {};
	for (const row of items) {
		const section = document.getElementById(row.room);
		if (!section) continue;
		const card = node("article", "");
		card.dataset.kind = "voices";
		card.id =
			"x-" + row.id + "-" + row.room + "-" + row.phase + "-" + (row.event || 0);
		const heading = row.name + "の投稿 ・ " + labels[row.phase];
		const details = node("details", "");
		details.append(
			node("summary", "出典と該当箇所"),
			node(
				"p",
				row.title ? row.event_day + "　" + row.title : "公演との対応は未指定",
			),
			link(row.name + " ／ Xの原投稿 ↗", row.url),
			node("p", "該当箇所　" + row.locator),
			link("同じ日の投稿を読む →", "/#day=" + row.day),
		);
		card.append(
			node("small", row.day + " " + row.time + " JST · 編集要約・確認待ち"),
			node("h3", heading),
			print(row),
			node("p", row.summary),
			details,
		);
		const group =
			row.room +
			(row.room === "origin" && row.phase === "before" ? "-before" : "");
		const anchor =
			group === "origin-before" ? "初披露を待つメンバー" : anchors[row.room];
		const base =
			tails[group] ||
			[...section.querySelectorAll("article")].find(
				(a) => a.querySelector("h3").textContent === anchor,
			) ||
			section.querySelector("article:last-child");
		base.after(card);
		tails[group] = card;
	}
	// Keep X selections beside their original anchors and add a photo sequence
	// at the beginning of each room, before the tour enumerates the stations.
	const program = JSON.parse(
		document.getElementById("listening-data").textContent,
	);
	for (const item of program.reverse()) {
		const first = document.getElementById(item.room)?.querySelector("article");
		if (!first) continue;
		const card = node("article", "");
		card.id = "listening-" + item.id;
		card.dataset.kind = "music";
		card.dataset.listening = "/listening/#" + item.id;
		const figure = node("figure", "");
		figure.className = "exhibit-photo";
		figure.hidden = true;
		const img = new Image();
		img.alt = item.photo.caption;
		img.src = item.photo.url;
		figure.append(img);
		const details = node("details", "");
		details.append(
			node("summary", "写真帖と出典"),
			link("写真を見比べて聴く ↗", card.dataset.listening),
			link("公式ジャケット ↗", item.photo.sourceUrl),
		);
		card.append(
			node("small", item.photo.releaseDate + "　衣装と音の写真帖"),
			node("h3", item.title),
			figure,
			node("p", item.text),
			details,
		);
		first.before(card);
	}
	document
		.querySelector(".hero nav")
		.append(link("衣装と音の写真帖 ↗", "/listening/"));
	const entry = link("X史料を探す →", "/");
	document.querySelector(".hero nav").append(entry);
	document
		.querySelector("#catalog h2")
		.after(link("メンバーのX資料室へ ↗", "/"));
	const target = document.getElementById(location.hash.slice(1));
	if (location.pathname === "/gallery/" && target?.matches("article[id^=x-]")) {
		window.addEventListener(
			"load",
			() => {
				const gallery = document.querySelector("#gallery");
				if (gallery.hidden) {
					target.scrollIntoView();
					return;
				}
				const cards = [...document.querySelectorAll("article")];
				const extent =
					gallery.offsetHeight -
					gallery.querySelector(".gallery-sticky").offsetHeight;
				window.scrollTo({
					top:
						window.scrollY +
						gallery.getBoundingClientRect().top +
						(extent * cards.indexOf(target)) / (cards.length - 1),
					behavior: "instant",
				});
			},
			{ once: true },
		);
	}
})();
