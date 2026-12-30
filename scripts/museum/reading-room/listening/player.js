(() => {
	const el = (id) => document.getElementById(id);
	const exhibits = JSON.parse(el("data").textContent);
	const count = (n) => String(n).padStart(2, "0");
	function node(tag, content, parent) {
		const element = document.createElement(tag);
		element.textContent = content;
		parent.append(element);
		return element;
	}
	function link(parent, label, url) {
		const a = node("a", label + " ↗", parent);
		a.href = url;
		a.target = "_blank";
		a.rel = "noopener noreferrer";
		return a;
	}
	let current, photoIndex;
	for (const dialog of document.querySelectorAll("dialog")) {
		dialog.querySelector(".close").onclick = () => dialog.close();
	}
	el("toc").onclick = () => el("index").showModal();
	for (const [i, item] of exhibits.entries()) {
		if (item.room !== exhibits[i - 1]?.room) {
			const tab = node("a", item.years, document.querySelector("nav"));
			tab.href = "#" + item.id;
			tab.dataset.room = item.room;
			node("h3", item.years + "　" + item.roomTitle, el("entries"));
		}
		const jump = node("a", count(i + 1) + "　" + item.title, el("entries"));
		jump.href = "#" + item.id;
		jump.onclick = () => el("index").close();
	}
	function photo(parent, index, zoom = false) {
		const p = current.photos[index];
		const fig = node("figure", "", parent);
		const frame = node(zoom ? "div" : "button", "", fig);
		frame.className = "frame";
		if (!zoom) {
			frame.setAttribute("aria-label", p.caption + "を拡大");
			frame.onclick = () => {
				magnify(index);
				el("zoom").showModal();
			};
		}
		const img = node("img", "", frame);
		img.alt = p.caption;
		img.onerror = () => {
			frame.replaceChildren();
			node(
				"span",
				"写真を読み込めません。公式作品ページをご覧ください。",
				frame,
			);
		};
		img.src = p.url;
		const caption = node("figcaption", "", fig);
		node("b", count(index + 1), caption);
		node("span", p.caption, caption);
		if (zoom) link(fig, p.work + " ｜ " + p.releaseDate, p.sourceUrl);
	}
	function enlarge(on) {
		const box = el("print").querySelector(".frame");
		box.classList.toggle("large", on);
		el("enlarge").setAttribute("aria-pressed", String(on));
		el("enlarge").textContent = on ? "全体を見る −" : "衣装をさらに拡大 ＋";
		box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
		box.scrollTop = (box.scrollHeight - box.clientHeight) / 2;
	}
	el("enlarge").onclick = () =>
		enlarge(el("enlarge").getAttribute("aria-pressed") !== "true");
	function magnify(i) {
		const total = current.photos.length;
		photoIndex = (i + total) % total;
		el("print").replaceChildren();
		photo(el("print"), photoIndex, true);
		enlarge(false);
		el("position").textContent = count(photoIndex + 1) + " / " + count(total);
	}
	el("left").onclick = () => magnify(photoIndex - 1);
	el("right").onclick = () => magnify(photoIndex + 1);
	el("zoom").onclose = () => el("print").replaceChildren();
	el("zoom").onkeydown = (e) => {
		if (e.key === "ArrowRight") magnify(photoIndex + 1);
		if (e.key === "ArrowLeft") magnify(photoIndex - 1);
	};
	function song([album, id, title, edition]) {
		const path = "/jp/album/" + album + "?i=" + id;
		const row = node("div", "", el("songs"));
		const button = node("button", "", row);
		const icon = node("b", "▶", button);
		icon.ariaHidden = "true";
		const caption = node("span", title, button);
		node("small", edition, caption);
		button.setAttribute("aria-expanded", "false");
		button.setAttribute("aria-controls", "player");
		button.onclick = () => {
			const open = button.getAttribute("aria-expanded") === "true";
			el("player").replaceChildren();
			for (const other of el("songs").querySelectorAll("button")) {
				other.setAttribute("aria-expanded", "false");
				other.querySelector("b").textContent = "▶";
			}
			if (open) return;
			button.setAttribute("aria-expanded", "true");
			icon.textContent = "×";
			const frame = node("iframe", "", el("player"));
			frame.title = title + " " + edition + " ／ Apple Music";
			frame.allow = "encrypted-media";
			frame.src = "https://embed.music.apple.com" + path;
		};
		const outside = link(row, "", "https://music.apple.com" + path);
		outside.setAttribute(
			"aria-label",
			title + " " + edition + "をApple Musicで開く",
		);
	}
	function render(focus) {
		el("zoom").close();
		el("index").close();
		const i = Math.max(
			0,
			exhibits.findIndex((x) => "#" + x.id === location.hash),
		);
		current = exhibits[i];
		for (const id of [
			"photos",
			"rail",
			"wardrobe",
			"sources",
			"songs",
			"player",
		])
			el(id).replaceChildren();
		for (const tab of document.querySelectorAll("nav a"))
			tab.setAttribute(
				"aria-current",
				String(tab.dataset.room === current.room),
			);
		el("room").textContent =
			"第" + current.roomNumber + "室　" + current.roomTitle;
		el("number").textContent = count(i + 1) + " / " + count(exhibits.length);
		el("date").textContent =
			current.photos[0].releaseDate.replaceAll("-", ".") +
			"　" +
			current.photos[0].work;
		for (const key of ["title", "text", "listen"])
			el(key).textContent = current[key];
		document.title = current.title + "｜わーすたの10年";
		const sources = new Set();
		current.photos.forEach((p, j) => {
			photo(j < 2 ? el("photos") : el("rail"), j);
			if (sources.has(p.sourceUrl)) return;
			sources.add(p.sourceUrl);
			link(
				el("sources"),
				"公式作品　" + p.releaseDate + "　" + p.work,
				p.sourceUrl,
			);
		});
		if (current.costumes.length) node("h3", "衣装博物館で探す", el("wardrobe"));
		for (const c of current.costumes) {
			link(el("wardrobe"), c.name, c.sourceUrl);
			if (c.event)
				link(
					el("sources"),
					"衣装の告知　" + c.event.appearanceDate + "　" + c.event.sourceTitle,
					c.event.sourceUrl,
				);
		}
		current.songs.forEach(song);
		const prev = exhibits[i - 1] || exhibits.at(-1);
		const next = exhibits[i + 1] || exhibits[0];
		el("prev").href = "#" + prev.id;
		el("next").href = "#" + next.id;
		el("prev").textContent = i ? "←　" + prev.title : "←　最後の展示";
		el("next").textContent =
			(i === exhibits.length - 1 ? "最初の展示へ" : next.title) + "　→";
		if (focus) el("title").focus({ preventScroll: true });
		window.scrollTo(0, 0);
	}
	window.addEventListener("hashchange", () => render(true));
	render(false);
})();
