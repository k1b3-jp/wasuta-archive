import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
const $ = (id) => document.getElementById(id);
const { rooms, hall, pictures } = JSON.parse($("data").textContent);
$("data").remove();
const scene = new T.Scene(),
	camera = new T.PerspectiveCamera(45, 1, 0.038, 96);
const canvas = document.querySelector("canvas"),
	dialog = document.querySelector("dialog"),
	article = document.querySelector("article");
const vec = (...v) => new T.Vector3(...v);
const clamp = T.MathUtils.clamp;
const num = (i) => String(i + 1).padStart(2, "0");
const names = ["ガラスの回廊", "大広間を見渡す", ...rooms.map((r) => r.title)];
const wings = [],
	dresses = [],
	targets = [];
let renderer,
	roof,
	piazza,
	index = 0,
	mode = "hall",
	focus = -1,
	yaw = 0,
	tilt = 0,
	zoom = 1,
	queued = false,
	selected = 0;
const namesForModes = ["hall", "plan"];
function prepare(model) {
	scene.add(model);
	roof = model.getObjectByName("Canopy");
	piazza = model.getObjectByName("Piazza");
	model.traverse((o) => {
		if (!o.isMesh) return;
		const m = o.material;
		// Embedded GLB textures can be blocked in restricted file viewers.
		if (m.name.startsWith("Print_") && !m.map?.image?.width) {
			throw new Error("Embedded exhibition photo unavailable");
		}
		if (m.map) {
			m.map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
			o.material = new T.MeshBasicMaterial({ map: m.map, side: T.DoubleSide });
		} else if (m.name.startsWith("!")) {
			o.material = new T.MeshBasicMaterial({
				color: m.color,
				side: T.DoubleSide,
			});
		} else {
			m.metalness = Math.min(0.32, m.metalness);
			m.roughness = Math.max(0.36, m.roughness);
		}
	});
	const hemi = new T.HemisphereLight(0xfff6df, 0xffd1c0, 1.37);
	scene.add(hemi);
	const sun = new T.DirectionalLight(0xffeacd, 1.385);
	sun.position.set(-5, 10, 3);
	scene.add(sun);
	const edge = new T.DirectionalLight(0xc6ebff, 1.13);
	edge.position.set(3, 7, -6);
	scene.add(edge);
	const light = new T.PointLight(0xffecd6, 29, 13, 1.75);
	light.position.set(0, 4.35, 0);
	scene.add(light);
	const face = new T.PointLight(0xfff6ed, 8, 8, 1.65);
	face.position.set(0, 2.55, 0);
	face.name = "Fill";
	scene.add(face);
	const ct = document.createElement("canvas");
	ct.width = ct.height = 128;
	const ctx = ct.getContext("2d"),
		grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
	for (const [r, a] of [
		[0, 1],
		[0.3, 0.76],
		[0.54, 0.46],
		[0.8, 0.09],
		[1, 0],
	])
		grad.addColorStop(r, "rgba(255,255,255," + a + ")");
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, 128, 128);
	const spot = new T.CanvasTexture(ct);
	function shade(parent, x, y, z, w, d, opacity = 0.72) {
		const m = new T.Mesh(
			new T.PlaneGeometry(w, d),
			new T.MeshBasicMaterial({
				map: spot,
				color: 0x251023,
				transparent: true,
				opacity,
				depthWrite: false,
			}),
		);
		m.rotation.x = -Math.PI / 2;
		m.position.set(x, y, z);
		parent.add(m);
	}
	shade(piazza.getObjectByName("Anniversary"), 0, 0.017, 0, 6.38, 6.38);
	for (let i = 0; i < 6; i++) {
		const wing = model.getObjectByName("Wing" + i);
		wings.push(wing);
		dresses.push([0, 1].map((k) => model.getObjectByName("Dress" + i + k)));
		for (let k = 0; k < 3; k++) {
			for (const kind of ["Archive", "Caption"]) {
				const archive = model.getObjectByName(kind + "_" + i + "_" + k);
				archive.userData.action = { i, k, kind: "print" };
				targets.push(archive);
			}
			if (k === 2) break;
			const dress = dresses[i][k];
			dress.traverse((o) => {
				if (o.isMesh) {
					o.userData.action = { i, k, kind: "dress" };
					targets.push(o);
				}
			});
			const x = dress.position.x;
			shade(wing, x, 0.019, 1.46, 2.94, 2.98);
			shade(wing, x, 0.46, 1.46, 1.49, 1.49, 0.59);
			shade(wing, x * 2.95, 0.013, 1, 1.49, 1.49);
		}
		shade(wing, 0, 0.012, 0.086, 14, 2.86, 0.42);
		wing.traverse((o) => {
			if (o.isMesh && o.parent.name.includes("Millwork")) {
				o.userData.action = { i, kind: "wing" };
				targets.push(o);
			}
		});
	}
}
function render() {
	if (!roof) return;
	const aspect = camera.aspect;
	const hallMode = mode === "hall",
		map = mode === "plan",
		close = mode === "look";
	roof.visible = !map;
	piazza.getObjectByName("Anniversary").visible = map || hallMode;
	for (let i = 0; i < 6; i++) {
		wings[i].visible =
			hallMode ||
			map ||
			index === i ||
			(!close && [1, 5].includes((i - index + 6) % 6));
		for (let j = 0; j < 2; j++)
			dresses[i][j].rotation.y = close && i === index && j === focus ? yaw : 0;
	}
	const polar = (r, h, a) => vec(r * Math.sin(a), h, r * Math.cos(a));
	const fill = scene.getObjectByName("Fill");
	let eye, to, depth;
	if (hallMode) {
		const a = 0.381 + yaw;
		eye = polar(6.98, 3.43 + tilt * 4.3, a);
		to = polar(-3.644, 2.35 + tilt * 1.38, a - 0.245);
		depth = Math.max(1.02, 1.54 / aspect);
	} else if (map) {
		const e = 0.96 + tilt * 0.92;
		eye = polar(26 * Math.cos(e), 26 * Math.sin(e), 0.192 + yaw);
		to = vec(0, 1.18, 0);
		depth = Math.max(1.09, 1.05 / aspect);
	} else {
		const wing = wings[index],
			toWorld = (v) => v.applyQuaternion(wing.quaternion).add(wing.position);
		if (close) {
			const s = focus ? 1 : -1;
			eye = toWorld(vec(s * 2.64, 1.92 + tilt * 3.1, 4.88));
			to = toWorld(vec(s * 2.42, 1.84 + tilt * 1.87, 1.1));
			depth = Math.max(0.928, 1.056 / aspect);
		} else {
			eye = toWorld(
				vec(
					3.36 * Math.sin(yaw),
					2.05 + 3.15 * tilt,
					6.66 - 0.783 * Math.abs(yaw),
				),
			);
			to = toWorld(vec(0.84 * Math.sin(yaw), 2.17 + tilt * 1.73, 0.18));
			depth = Math.max(0.929, 1.742 / aspect);
		}
		fill.position.copy(toWorld(vec(0, 3.5, 4.81)));
	}
	fill.visible = !map && !hallMode;
	camera.position.copy(eye);
	camera.lookAt(to);
	camera.fov = (2 * Math.atan(depth / (2 * zoom)) * 180) / Math.PI;
	camera.updateProjectionMatrix();
	renderer.render(scene, camera);
}
function redraw() {
	if (!queued) {
		queued = true;
		requestAnimationFrame(() => {
			queued = false;
			render();
		});
	}
}
function resize() {
	const w = innerWidth,
		h = innerHeight;
	const view = Math.min(
		h,
		Math.round(w * (mode === "wing" ? 1.01 : mode === "hall" ? 1.07 : 1.28)),
	);
	canvas.style.height = view + "px";
	canvas.style.top = (h - view) / 2 + "px";
	renderer.setPixelRatio(
		Math.min(2, devicePixelRatio, Math.sqrt(1840000 / (w * view))),
	);
	renderer.setSize(w, view, false);
	camera.aspect = w / view;
	render();
}
function show(next, n = index, k = -1) {
	index = (n + 6) % 6;
	mode = next;
	focus = k;
	yaw = 0;
	tilt = 0;
	zoom = 1;
	const r = rooms[index],
		look = r.looks[k],
		wide = mode === "hall" || mode === "plan";
	const i = wide ? Number(mode === "plan") : index + 2;
	$("rooms").value = i;
	$("label").textContent =
		"わーすたの10年展　 /　" + (wide ? "2015 — 2025" : r.years);
	$("title").textContent = look ? look[0] : names[i];
	$("hint").textContent = wide
		? mode === "hall"
			? "ドラッグで見回す　·　展示壁をタップして移動"
			: "真上まで回転できます　·　見たい壁をタップ"
		: look
			? "ドラッグで衣装を回転　·　額をタップして原典へ"
			: "左右は公式ジャケット、中央はブログ掲載写真です";
	for (const id of ["a", "b", "works", "voices", "source"]) $(id).hidden = wide;
	const changed = loans.has(tag(index, 0)) || loans.has(tag(index, 1));
	$("reset").hidden = wide || !changed;
	if (changed && !wide)
		$("hint").textContent = "紫の銘板は比較用です。衣装との対応は示しません";
	$("home").hidden = mode === "hall";
	$("map").hidden = mode !== "hall";
	$("enter").hidden = !wide;
	$("enter").textContent = "第1展示へ　→";
	$("a").textContent = focus === 0 ? "両方を見る" : "左の衣装";
	$("b").textContent = focus === 1 ? "両方を見る" : "右の衣装";
	$("source").textContent = look ? "衣装と写真" : "3枚の出典";
	$("home").textContent = mode === "plan" ? "大広間へ" : "大広間";
	selected = look ? r.works.findIndex((w) => w.id === look[1]) : 0;
	resize();
}
function move(delta) {
	const current = mode === "hall" ? 0 : mode === "plan" ? 1 : index + 2;
	const i = (current + delta + 8) % 8;
	show(i === 0 ? "hall" : i === 1 ? "plan" : "wing", i - 2);
}
function esc(v) {
	return String(v)
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll('"', "&quot;");
}
const link = (url, t) =>
	'<a href="' +
	esc(url) +
	'" rel="noreferrer" target="_blank">' +
	esc(t) +
	" ↗</a>";
const pic = (key, alt) =>
	'<img src="data:image/jpeg;base64,' +
	pictures[key] +
	'" alt="' +
	esc(alt) +
	'">';
function panel(title, html) {
	$("category").textContent = num(index) + "　/　" + rooms[index].title;
	$("heading").textContent = title;
	article.innerHTML = html;
	if (!dialog.open) dialog.showModal();
	dialog.scrollTop = 0;
}
function select(list, i, fn) {
	$("item").onchange = (e) => fn(+e.target.value);
	$("back").onclick = () => fn(i - 1);
	$("forward").onclick = () => fn(i + 1);
	$("back").disabled = i === 0;
	$("forward").disabled = i === list.length - 1;
}
function menu(list, i) {
	return (
		'<select id="item" aria-label="資料を選ぶ">' +
		list
			.map(
				(s, j) =>
					'<option value="' +
					j +
					'" ' +
					(j === i ? "selected" : "") +
					">" +
					num(j) +
					"　" +
					esc(s.title) +
					"</option>",
			)
			.join("") +
		"</select>"
	);
}
const pager =
	'<section><button id="back">‹ 前へ</button><button id="forward">次へ ›</button></section>';
// Changes are confined to the current session. A loan always brings its own label.
const loans = new Map();
let replacementRequest = 0;
function tag(i, k) {
	return i + "_" + k;
}
function printNode(i, k, type = "Archive") {
	return wings[i].getObjectByName(type + "_" + tag(i, k));
}
function placement(id) {
	return (
		'<div class="placement"><button data-slot="0" data-id="' +
		id +
		'">左の額で比較</button><button data-slot="1" data-id="' +
		id +
		'">右の額で比較</button></div>'
	);
}
function attach(items) {
	for (const btn of article.querySelectorAll("[data-slot]")) {
		btn.onclick = () => hang(+btn.dataset.slot, items[btn.dataset.id]);
	}
}
function restore(i, k) {
	const entry = loans.get(tag(i, k));
	if (!entry) return;
	for (const [node, old] of [
		[printNode(i, k), entry.old],
		[printNode(i, k, "Caption"), entry.caption],
	]) {
		node.material.map.dispose();
		node.material.map = old;
		node.scale.setScalar(1);
	}
	loans.delete(tag(i, k));
}
function labelTexture(item) {
	const c = document.createElement("canvas");
	c.width = 1024;
	c.height = 182;
	const g = c.getContext("2d");
	g.fillStyle = "#43293c";
	g.fillRect(0, 0, c.width, c.height);
	g.textAlign = "center";
	g.fillStyle = "#ebc98d";
	g.font = "36px sans-serif";
	g.fillText("比較資料　 /　" + item.type + "　 /　" + item.date, 512, 59);
	g.fillStyle = "#fff7e4";
	g.font = "57px serif";
	g.fillText(item.name, 512, 140, 970);
	const tex = new T.CanvasTexture(c);
	tex.colorSpace = T.SRGBColorSpace;
	tex.flipY = false;
	return tex;
}
async function hang(k, item) {
	const i = index,
		id = ++replacementRequest;
	const map = await new T.TextureLoader().loadAsync(
		"data:image/jpeg;base64," + pictures[item.key],
	);
	if (id !== replacementRequest || index !== i || !dialog.open) {
		map.dispose();
		return;
	}
	map.flipY = false;
	map.colorSpace = T.SRGBColorSpace;
	restore(i, k);
	const frame = printNode(i, k),
		cap = printNode(i, k, "Caption");
	const box = new T.Box3().setFromBufferAttribute(
		frame.geometry.getAttribute("position"),
	);
	const size = box.getSize(vec());
	const ratio = 1.948 / Math.max(map.image.width, map.image.height);
	frame.scale.set(
		(map.image.width * ratio) / size.x,
		(map.image.height * ratio) / size.y,
		1,
	);
	loans.set(tag(i, k), {
		item,
		old: frame.material.map,
		caption: cap.material.map,
	});
	frame.material.map = map;
	cap.material.map = labelTexture(item);
	dialog.close();
	show("wing", i);
}
function reset() {
	for (let k = 0; k < 2; k++) restore(index, k);
	show("wing", index);
}
function currentArt(k) {
	return loans.get(tag(index, k))?.item || rooms[index].art[k];
}
function selectedSource(k, item) {
	panel(
		item.name,
		"<small>比較資料　/　隣の衣装の着用を示す資料ではありません</small><figure>" +
			pic(item.key, item.caption) +
			"<figcaption>" +
			esc(item.caption) +
			"<br>" +
			item.date +
			"　" +
			link(item.source, item.type) +
			"</figcaption></figure><p>" +
			esc(item.copy) +
			'</p><button id="origin">元の資料へ</button><button id="return">この額を元に戻す</button>',
	);
	$("origin").onclick = () =>
		item.type === "公式ブログ" ? voices(item.idx) : works(item.idx);
	$("return").onclick = () => {
		restore(index, k);
		dialog.close();
		show("wing");
	};
}

function source(k) {
	if (loans.has(tag(index, k))) return selectedSource(k, currentArt(k));
	const room = rooms[index],
		a = room.art[k],
		look = room.looks[k];
	const archiveIndex = room.voices.findIndex((v) =>
		v.posts.some((p) => p.url === a.source),
	);
	const copy = look
		? "<p>" +
			esc(look[3]) +
			"</p><small>公式写真を手掛かりにした衣装の解釈模型です。</small>"
		: "<p>" +
			esc(
				room.voices[archiveIndex].posts.find((p) => p.url === a.source).summary,
			) +
			"</p><small>本文は編集要約です。</small>";
	panel(
		a.name,
		'<div class="thumbs">' +
			[0, 2, 1]
				.map(
					(j) =>
						'<button data-print="' +
						j +
						'" class="' +
						(j === k ? "on" : "") +
						'">' +
						pic(currentArt(j).key, currentArt(j).name) +
						"</button>",
				)
				.join("") +
			"</div><figure>" +
			pic(a.key, a.caption) +
			"<figcaption>" +
			esc(a.caption) +
			"<br>" +
			a.date +
			"　" +
			link(a.source, look ? "公式作品ページ" : "公式ブログ") +
			"</figcaption></figure>" +
			copy +
			'<button id="open">' +
			(look ? "別の写真と音楽" : "同じテーマの記録") +
			"</button>" +
			(look ? '<button id="inspect">この衣装を見る</button>' : "") +
			"<section><small>この展示について</small><p>" +
			esc(room.note) +
			"</p></section>",
	);
	for (const button of article.querySelectorAll("[data-print]"))
		button.onclick = () => source(+button.dataset.print);
	$("open").onclick = () =>
		look
			? works(room.works.findIndex((w) => w.id === look[1]))
			: voices(archiveIndex);
	if (look)
		$("inspect").onclick = () => {
			dialog.close();
			show("look", index, k);
		};
}
function works(i) {
	selected = i;
	const r = rooms[index],
		list = r.works,
		w = list[i],
		related = r.voices.findIndex((v) => v.piece === w.id);
	const photos = w.photos.map(
		(p, j) =>
			"<figure>" +
			pic(p.key, p.caption) +
			"<figcaption>" +
			esc(p.caption) +
			"<br>" +
			esc(p.releaseDate) +
			"　" +
			link(p.sourceUrl, p.work) +
			"</figcaption>" +
			placement(j) +
			"</figure>",
	);
	const songs = w.songs
		.map(
			([a, b, title, edition], j) =>
				"<section><h3>" +
				esc(title) +
				"</h3><small>" +
				esc(edition) +
				'</small><button data-song="' +
				j +
				'">試聴する</button>' +
				link(
					"https://music.apple.com/jp/album/" + a + "?i=" + b,
					"Apple Music",
				) +
				"<div></div></section>",
		)
		.join("");
	panel(
		"写真と音楽",
		menu(list, i) +
			"<h3>" +
			esc(w.title) +
			"</h3>" +
			photos[0] +
			"<p>" +
			esc(w.text) +
			"</p>" +
			photos.slice(1).join("") +
			(related < 0
				? ""
				: '<button id="related">関連するメンバーの記録</button>') +
			"<section><small>聴きどころ　/　試聴には通信が必要です</small><p>" +
			esc(w.listen) +
			"</p></section>" +
			songs +
			pager,
	);
	select(list, i, works);
	attach(
		w.photos.map((p) => ({
			key: p.key,
			type: "公式作品ページ",
			idx: i,
			source: p.sourceUrl,
			date: p.releaseDate,
			name: p.work,
			caption: p.caption,
			copy: w.text,
		})),
	);
	if (related >= 0) $("related").onclick = () => voices(related);
	for (const el of article.querySelectorAll("[data-song]"))
		el.onclick = () => {
			article.querySelectorAll("iframe").forEach((f) => f.remove());
			const [a, b, title] = w.songs[+el.dataset.song],
				f = document.createElement("iframe");
			f.title = title;
			f.allow = "encrypted-media";
			f.src = "https://embed.music.apple.com/jp/album/" + a + "?i=" + b;
			el.parentElement.lastElementChild.append(f);
		};
}
function voices(i) {
	const r = rooms[index],
		list = r.voices,
		v = list[i];
	const available = [];
	panel(
		"ブログ・X",
		menu(list, i) +
			"<h3>" +
			esc(v.title) +
			"</h3><p>" +
			esc(v.lead) +
			"</p><small>以下の文章は編集要約です。写真の番号は記事内の掲載順です。</small>" +
			v.posts
				.map((p) => {
					const figures = p.images.map((f) => {
						const id =
							available.push({
								key: f.key,
								type: "公式ブログ",
								idx: i,
								source: p.url,
								date: p.date,
								name: p.author,
								caption: p.author + "　公式ブログ　写真 " + f.order,
								copy: "編集要約　" + p.summary,
							}) - 1;
						return (
							"<figure>" +
							pic(f.key, p.author + "　" + p.date + "　写真" + f.order) +
							"<figcaption>公式ブログ　/　写真 " +
							f.order +
							"</figcaption>" +
							placement(id) +
							"</figure>"
						);
					});
					return (
						"<section><small>" +
						p.date +
						"　/　" +
						esc(p.medium) +
						"</small><h3>" +
						esc(p.author) +
						"</h3>" +
						(figures[0] ||
							"<small>Xの添付画像は未確認です。原投稿をご覧ください。</small>") +
						"<p>" +
						esc(p.summary) +
						"</p>" +
						link(p.url, p.medium + "で原文を読む") +
						figures.slice(1).join("") +
						"</section>"
					);
				})
				.join("") +
			'<section><button id="record">関連する作品へ</button></section>' +
			pager,
	);
	select(list, i, voices);
	attach(available);
	$("record").onclick = () => works(r.works.findIndex((w) => w.id === v.piece));
}
function bind() {
	$("rooms").innerHTML = names
		.map(
			(name, i) =>
				'<option value="' +
				i +
				'">' +
				(i < 2 ? name : num(i - 2) + "　" + name) +
				"</option>",
		)
		.join("");
	$("rooms").onchange = (e) => {
		const i = +e.target.value;
		show(i < 2 ? namesForModes[i] : "wing", Math.max(i - 2, 0));
	};
	$("reset").onclick = reset;
	$("home").onclick = () => show("hall", 0);
	$("map").onclick = () => show("plan", 0);
	$("enter").onclick = () => show("wing", 0);
	$("next").onclick = () => move(1);
	$("prev").onclick = () => move(-1);
	for (let k = 0; k < 2; k++)
		$(k ? "b" : "a").onclick = () =>
			focus === k ? show("wing") : show("look", index, k);
	$("source").onclick = () => source(focus < 0 ? 2 : focus);
	$("works").onclick = () => works(selected);
	$("voices").onclick = () =>
		voices(
			Math.max(
				0,
				rooms[index].voices.findIndex(
					(v) => v.piece === rooms[index].works[selected].id,
				),
			),
		);
	$("close").onclick = () => dialog.close();
	dialog.onclose = () => article.replaceChildren();
	window.onresize = resize;
	const points = new Map();
	let travel = 0,
		distance = 0;
	function gap() {
		const [a, b] = [...points.values()];
		return Math.hypot(a.x - b.x, a.y - b.y);
	}
	function mag(n) {
		zoom = clamp(zoom * n, 0.78, mode === "plan" ? 3.85 : 2.72);
		redraw();
	}
	function drag(dx, dy) {
		yaw =
			mode === "wing"
				? clamp(yaw + dx * 2, -1.1, 1.1)
				: yaw + dx * (mode === "look" ? 6.28 : -4.8);
		tilt = clamp(tilt + dy * 1.84, mode === "plan" ? -0.55 : -0.38, 0.64);
		redraw();
	}
	canvas.onwheel = (e) => {
		e.preventDefault();
		mag(Math.exp(-e.deltaY * 0.00125));
	};
	canvas.onpointerdown = (e) => {
		canvas.setPointerCapture(e.pointerId);
		points.set(e.pointerId, e);
		travel = points.size > 1 ? 20 : 0;
		if (points.size === 2) distance = gap();
	};
	canvas.onpointermove = (e) => {
		const p = points.get(e.pointerId);
		if (!p) return;
		points.set(e.pointerId, e);
		if (points.size === 2) {
			const g = gap();
			if (distance > 0) mag(g / distance);
			distance = g;
			return;
		}
		travel += Math.hypot(e.x - p.x, e.y - p.y);
		if (travel > 4) drag((e.x - p.x) / innerWidth, (e.y - p.y) / innerHeight);
	};
	canvas.onpointercancel = (e) => points.delete(e.pointerId);
	canvas.onpointerup = (e) => {
		points.delete(e.pointerId);
		if (travel > 5) return;
		const r = canvas.getBoundingClientRect(),
			ray = new T.Raycaster();
		ray.setFromCamera(
			{
				x: ((e.x - r.left) / r.width) * 2 - 1,
				y: 1 - ((e.y - r.top) / r.height) * 2,
			},
			camera,
		);
		const hit = ray
			.intersectObjects(targets, false)
			.find((h) => wings[h.object.userData.action.i].visible);
		if (!hit) {
			if (mode === "look") show("wing");
			return;
		}
		const { i, kind, k } = hit.object.userData.action;
		if (mode === "plan" || mode === "hall" || index !== i)
			return show("wing", i);
		if (kind === "print" || (kind === "dress" && focus === k)) source(k);
		else if (kind === "dress") show("look", i, k);
		else show("wing", i);
	};
	window.onkeydown = (e) => {
		if (dialog.open || e.target.tagName === "SELECT") return;
		if (e.key === "Escape") show(mode === "look" ? "wing" : "hall");
		if (e.key === "ArrowRight" || e.key === "ArrowLeft")
			move(e.key === "ArrowRight" ? 1 : -1);
		if (e.key === "+" || e.key === "-") mag(e.key === "+" ? 1.14 : 0.88);
	};
}
async function start() {
	$("loading").hidden = false;
	renderer = new T.WebGLRenderer({ canvas, antialias: true });
	renderer.setClearColor(0x122e32);
	const bytes = Uint8Array.from(atob(hall), (c) => c.charCodeAt(0));
	const stream = new Blob([bytes])
		.stream()
		.pipeThrough(new DecompressionStream("gzip"));
	const gltf = await new GLTFLoader().parseAsync(
		await new Response(stream).arrayBuffer(),
		"",
	);
	prepare(gltf.scene);
	bind();
	show("hall", 0);
	$("loading").hidden = $("fallback").hidden = true;
	$("app").hidden = false;
}
start().catch((e) => {
	console.error(e);
	$("loading").hidden = true;
	$("notice").textContent = "3Dを開けませんでした。以下は館内の撮影画像です。";
});
