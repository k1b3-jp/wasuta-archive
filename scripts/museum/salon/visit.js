import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const $ = (id) => document.getElementById(id);
const { models, rooms } = JSON.parse($("data").textContent);
$("data").remove();
const canvas = document.querySelector("canvas"),
	dialog = document.querySelector("dialog"),
	article = document.querySelector("article");
const scene = new T.Scene(),
	camera = new T.PerspectiveCamera(36, 1, 0.055, 32);
let renderer,
	current,
	looks,
	index = 0,
	focus = -1,
	yaw = 0,
	tilt = 0,
	zoom = 1,
	revision = 0,
	work = 0,
	raf = 0;
const clamp = T.MathUtils.clamp;
const loader = new GLTFLoader();
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const number = (i) => String(i + 1).padStart(2, "0");

function light() {
	scene.add(new T.HemisphereLight(0xfff7f5, 0xf1b5dc, 1.01));
	const sun = new T.DirectionalLight(0xffe5cb, 1.78);
	sun.position.set(-2.6, 5.5, 3.25);
	sun.castShadow = true;
	Object.assign(sun.shadow.camera, {
		left: -4,
		right: 4,
		bottom: -4,
		top: 4,
		near: 0.3,
		far: 15,
	});
	sun.shadow.mapSize.set(1024, 1024);
	sun.shadow.normalBias = 0.009;
	sun.shadow.bias = -0.00018;
	scene.add(sun);
	const fill = new T.DirectionalLight(0xc1deff, 1.4);
	fill.position.set(4, 2, 2);
	scene.add(fill);
	const rim = new T.PointLight(0xffdb9d, 6, 6, 2);
	rim.position.set(0, 3.4, -1.26);
	scene.add(rim);
	const hair = new T.DirectionalLight(0xffe7b7, 2.24);
	hair.position.set(0.1, 1, -2);
	scene.add(hair);
}
function radial() {
	const c = document.createElement("canvas");
	c.width = c.height = 128;
	const ctx = c.getContext("2d"),
		g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
	for (const [x, y] of [
		[0, 1],
		[0.13, 0.72],
		[0.38, 0.27],
		[0.65, 0.09],
		[1, 0],
	])
		g.addColorStop(x, "rgba(255,255,255," + y + ")");
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, 128, 128);
	return new T.CanvasTexture(c);
}
const gradient = radial();
function glow(parent, x, y, z, size, color, opacity) {
	const obj = new T.Sprite(
		new T.SpriteMaterial({
			map: gradient,
			color,
			transparent: true,
			opacity,
			blending: T.AdditiveBlending,
			depthWrite: false,
		}),
	);
	obj.position.set(x, y, z);
	obj.scale.set(size, size, 1);
	parent.add(obj);
}
function shadow(x, y, z, w, d, intensity) {
	const m = new T.Mesh(
		new T.PlaneGeometry(w, d),
		new T.MeshBasicMaterial({
			color: 0x10051c,
			opacity: intensity,
			transparent: true,
			map: gradient,
			depthWrite: false,
		}),
	);
	m.rotation.x = -Math.PI / 2;
	m.position.set(x, y, z);
	current.add(m);
}
function decorate() {
	current.traverse((o) => {
		if (!o.isMesh) return;
		o.castShadow =
			!o.material.name.startsWith("!") &&
			!o.parent.name.includes("enclosure") &&
			!o.parent.name.includes("Balcony") &&
			!o.parent.name.includes("Scenography");
		o.receiveShadow =
			!o.parent.name.includes("enclosure") &&
			!o.parent.name.includes("Scenography");
		if (o.material.name.startsWith("!")) o.material.emissiveIntensity = 0.68;
		if (o.material.metalness > 0.4) {
			o.material.metalness = 0.31;
			o.material.roughness = 0.32;
		}
	});
	for (const s of [-1, 1]) {
		const x = s * 0.973,
			y = s < 0 ? 0.601 : 0.522;
		shadow(x, 0.256, 0, 2.7, 2.7, 0.96);
		shadow(x, y + 0.016, 0, 1.65, 1.45, 0.75);
		for (let k = 0; k < 2; k++)
			glow(
				current,
				s * (2.84 + k * 0.55),
				2.95 + 0.44 * k,
				-0.665 + k * 0.42,
				1.54,
				0xffac56,
				0.47,
			);
		glow(current, x, y - 0.086, 0.78, 1.18, 0xffb13e, 0.17);
		const spot = new T.PointLight(
			[0x29ffeb, 0xff536d, 0x62b6ff, 0xff9c83, 0xff2785, 0xff94fc][index],
			6,
			4,
			2,
		);
		spot.position.set(s * 2.17, 1.35, -1.1);
		current.add(spot);
	}
}
function fit() {
	const w = innerWidth,
		h = innerHeight;
	const viewHeight = Math.min(h, Math.round(w * 1.48));
	canvas.style.height = viewHeight + "px";
	canvas.style.top = (h - viewHeight) / 2 + "px";
	renderer.setPixelRatio(
		Math.min(devicePixelRatio, 2, Math.sqrt(2000000 / (w * viewHeight))),
	);
	renderer.setSize(w, viewHeight, false);
	camera.aspect = w / viewHeight;
	draw();
}
function draw() {
	if (!current) return;
	const close = focus !== -1;
	const a = close ? 0.12 * (focus === 0 ? -1 : 1) : yaw;
	const span = close
		? Math.max(2.97, 1.82 / camera.aspect)
		: Math.max(4.32, 4.52 / camera.aspect);
	const rad = (close ? 3.45 : 5.76) / zoom;
	const v = tilt + (close ? 0.115 : 0.092);
	const x = close ? looks[focus].position.x : 0;
	const y = close ? 1.58 - 0.079 * focus : 1.63;
	camera.fov = (2 * Math.atan(span / (close ? 6.9 : 11.52)) * 180) / Math.PI;
	camera.updateProjectionMatrix();
	camera.position.set(
		x + Math.sin(a) * rad * Math.cos(v),
		y + rad * Math.sin(v),
		rad * Math.cos(a) * Math.cos(v),
	);
	camera.lookAt(x, y, 0);
	for (let i = 0; i < 2; i++) looks[i].rotation.y = focus === i ? yaw : 0;
	if (close) renderer.shadowMap.needsUpdate = true;
	renderer.render(scene, camera);
}
function schedule() {
	if (!raf)
		raf = requestAnimationFrame(() => {
			raf = 0;
			draw();
		});
}

async function load(request) {
	const id = ++revision;
	const next = (request + rooms.length) % rooms.length;
	$("loading").hidden = false;
	const raw = Uint8Array.from(atob(models[next]), (c) => c.charCodeAt(0));
	const stream = new Blob([raw])
		.stream()
		.pipeThrough(new DecompressionStream("gzip"));
	const gltf = await loader.parseAsync(
		await new Response(stream).arrayBuffer(),
		"",
	);
	if (id !== revision) return;
	if (current) {
		scene.remove(current);
		current.traverse((o) => {
			if (!o.isSprite) o.geometry?.dispose();
			o.material?.dispose();
		});
	}
	index = next;
	current = gltf.scene.getObjectByName("Room" + (index + 1));
	current.position.x = 0;
	looks = [0, 1].map((i) =>
		current.getObjectByName("Look" + (index + 1) + "_" + i),
	);
	scene.add(current);
	decorate();
	renderer.shadowMap.needsUpdate = true;
	$("rooms").value = index;
	setFocus(-1);
	$("loading").hidden = true;
	$("app").hidden = false;
	$("fallback").hidden = true;
}
function setFocus(to) {
	if (focus >= 0) renderer.shadowMap.needsUpdate = true;
	focus = to;
	yaw = tilt = 0;
	zoom = 1;
	const room = rooms[index],
		piece = room.looks[to];
	work = piece ? room.works.findIndex((w) => w.id === piece[1]) : 0;
	$("label").textContent =
		"わーすたの10年展　 /　" +
		room.years +
		(piece ? "　 /　" + (to ? "B" : "A") : "");
	$("title").textContent = piece ? piece[0] : room.title;
	$("hint").textContent = piece
		? "ドラッグで回転　•　上下で角度を変更　•　ピンチで拡大"
		: "衣装をタップして鑑賞　•　ドラッグで見回す";
	$("detail").hidden = false;
	for (let i = 0; i < 2; i++) {
		const el = $(i ? "b" : "a");
		el.textContent = i === to ? "全景" : "衣装 " + (i ? "B" : "A");
		el.classList.toggle("on", i === to);
		el.setAttribute(
			"aria-label",
			i === to ? "全景" : "衣装 " + (i ? "B" : "A") + " " + room.looks[i][0],
		);
	}
	fit();
	if (!reduced)
		canvas.animate([{ opacity: 0.48 }, { opacity: 1 }], { duration: 260 });
}
function esc(s) {
	return String(s)
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll('"', "&quot;");
}
const link = (url, text) =>
	'<a href="' +
	esc(url) +
	'" rel="noreferrer" target="_blank">' +
	esc(text) +
	" ↗</a>";
function panel(name, html) {
	$("category").textContent = number(index) + "　/　" + rooms[index].title;
	$("heading").textContent = name;
	article.innerHTML = html;
	if (!dialog.open) dialog.showModal();
	dialog.scrollTop = 0;
}
function selector(list, chosen) {
	return (
		'<select id="item" aria-label="展示を選択">' +
		list
			.map(
				(w, i) =>
					'<option value="' +
					i +
					'" ' +
					(i === chosen ? "selected" : "") +
					">" +
					number(i) +
					"　" +
					esc(w.title) +
					"</option>",
			)
			.join("") +
		"</select>"
	);
}
function controls(i, list) {
	return (
		'<section><button id="back" ' +
		(i ? "" : "disabled") +
		'>‹ 前へ</button><button id="forward" ' +
		(i === list.length - 1 ? "disabled" : "") +
		">次へ ›</button>　" +
		(i + 1) +
		" / " +
		list.length +
		"</section>"
	);
}
function bind(i, fn) {
	$("item").onchange = (e) => fn(+e.target.value);
	$("back").onclick = () => fn(i - 1);
	$("forward").onclick = () => fn(i + 1);
}
function detail() {
	if (focus === -1) {
		const room = rooms[index];
		panel(
			"二着の見どころ",
			"<p>" +
				esc(room.note) +
				"</p><small>衣装と舞台装置は写真から着想した解釈模型です。</small>" +
				room.looks
					.map(
						([title, , song], i) =>
							"<section><small>" +
							esc(song) +
							'</small><button id="go' +
							i +
							'">' +
							(i ? "B" : "A") +
							"　" +
							esc(title) +
							"</button></section>",
					)
					.join(""),
		);
		for (let i = 0; i < 2; i++)
			$("go" + i).onclick = () => {
				dialog.close();
				setFocus(i);
			};
		return;
	}
	const [title, , song, copy] = rooms[index].looks[focus];
	panel(
		title,
		"<small>衣装の解釈模型　/　実物の複製ではありません</small><h3>" +
			esc(song) +
			"</h3><p>" +
			esc(copy) +
			'</p><button id="compare">公式写真と音楽へ</button><button id="reverse">背面を見る</button>',
	);
	$("compare").onclick = () => works(work);
	$("reverse").onclick = () => {
		yaw = Math.PI;
		dialog.close();
		draw();
	};
}
function works(i) {
	const list = rooms[index].works,
		w = list[i];
	work = i;
	const related = rooms[index].voices.findIndex((v) => v.piece === w.id);
	const photos = w.photos
		.map(
			(p) =>
				'<figure><img loading="lazy" referrerpolicy="no-referrer" alt="' +
				esc(p.caption) +
				'" src="' +
				esc(p.url) +
				'"><figcaption>' +
				esc(p.caption) +
				"<br>" +
				esc(p.releaseDate) +
				"　" +
				link(p.sourceUrl, p.work) +
				"</figcaption></figure>",
		)
		.join("");
	const music = w.songs
		.map(
			([a, b, title, version], i) =>
				"<section><h3>" +
				esc(title) +
				"</h3><small>" +
				esc(version) +
				'</small><button data-song="' +
				i +
				'">試聴プレーヤー</button> ' +
				link(
					"https://music.apple.com/jp/album/" + a + "?i=" + b,
					"Apple Music",
				) +
				"<div></div></section>",
		)
		.join("");
	panel(
		"写真と音楽",
		selector(list, i) +
			"<h3>" +
			esc(w.title) +
			"</h3><p>" +
			esc(w.text) +
			"</p><small>聴きどころ</small><p>" +
			esc(w.listen) +
			"</p>" +
			(related >= 0
				? '<button id="related">この作品の記録を読む</button>'
				: "") +
			music +
			"<section><small>公式ジャケット　/　画像・試聴はオンラインで読み込みます</small>" +
			photos +
			"</section>" +
			controls(i, list),
	);
	bind(i, works);
	if (related >= 0) $("related").onclick = () => voices(related);
	for (const img of article.querySelectorAll("img"))
		img.onerror = () => {
			img.alt = "画像を取得できません。下の公式ページでご覧ください。";
		};
	for (const btn of article.querySelectorAll("[data-song]"))
		btn.onclick = () => {
			article.querySelectorAll("iframe").forEach((f) => f.remove());
			const [a, b, title] = w.songs[btn.dataset.song],
				f = document.createElement("iframe");
			f.title = title;
			f.allow = "encrypted-media";
			f.src = "https://embed.music.apple.com/jp/album/" + a + "?i=" + b;
			btn.parentElement.lastElementChild.append(f);
		};
}
function voices(i) {
	const list = rooms[index].voices,
		v = list[i];
	panel(
		"メンバーの記録",
		selector(list, i) +
			"<h3>" +
			esc(v.title) +
			"</h3><p>" +
			esc(v.lead) +
			"</p><small>以下は編集要約です。リンク先で原文を読めます。</small>" +
			v.posts
				.map(
					(p) =>
						"<section><small>" +
						esc(p.date) +
						"</small><h3>" +
						esc(p.author) +
						"</h3><p>" +
						esc(p.summary) +
						"</p>" +
						link(p.url, p.medium + "を開く") +
						"</section>",
				)
				.join("") +
			'<section><button id="record">関連する写真と音楽</button></section>' +
			controls(i, list),
	);
	$("record").onclick = () =>
		works(rooms[index].works.findIndex((w) => w.id === v.piece));
	bind(i, voices);
}
function controls3D() {
	$("rooms").innerHTML = rooms
		.map(
			(r, i) =>
				'<option value="' +
				i +
				'">第 ' +
				number(i) +
				" 室　" +
				r.title +
				"</option>",
		)
		.join("");
	$("rooms").onchange = (e) => load(+e.target.value).catch(fail);
	$("prev").onclick = () => load(index - 1).catch(fail);
	$("next").onclick = () => load(index + 1).catch(fail);
	$("a").onclick = () => setFocus(focus === 0 ? -1 : 0);
	$("b").onclick = () => setFocus(focus === 1 ? -1 : 1);
	$("detail").onclick = detail;
	$("works").onclick = () => works(work);
	$("voices").onclick = () =>
		voices(
			Math.max(
				0,
				rooms[index].voices.findIndex(
					(v) => v.piece === rooms[index].works[work].id,
				),
			),
		);
	$("close").onclick = () => dialog.close();
	dialog.onclose = () => article.replaceChildren();
	dialog.onclick = (e) => {
		if (e.target === dialog && e.clientX < dialog.getBoundingClientRect().left)
			dialog.close();
	};
	window.onresize = fit;
	window.onkeydown = (e) => {
		if (dialog.open || e.target.tagName === "SELECT" || !current) return;
		if (e.key === "Escape") setFocus(-1);
		if (e.key === "ArrowRight" || e.key === "ArrowLeft")
			turn((e.key === "ArrowLeft" ? 1 : -1) * 0.15, 0);
		if (e.key === "+" || e.key === "-")
			magnify(e.key === "+" ? 1.13 : 1 / 1.13);
	};
	const points = new Map();
	let distance = 0,
		travel = 0;
	const gap = () => {
		const [a, b] = [...points.values()];
		return Math.hypot(a.x - b.x, a.y - b.y);
	};
	function turn(dx, dy) {
		yaw = focus < 0 ? clamp(yaw - dx, -0.88, 0.88) : yaw + dx;
		tilt = clamp(tilt + dy, -0.2, focus < 0 ? 0.49 : 0.91);
		schedule();
	}
	function magnify(f) {
		zoom = clamp(zoom * f, focus < 0 ? 0.96 : 0.87, focus < 0 ? 2 : 2.72);
		schedule();
	}
	canvas.onwheel = (e) => {
		e.preventDefault();
		magnify(Math.exp(-e.deltaY * 0.0012));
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
			if (distance > 0) magnify(g / distance);
			distance = g;
			return;
		}
		const dx = e.x - p.x,
			dy = e.y - p.y;
		travel += Math.hypot(dx, dy);
		turn((dx / innerWidth) * (focus < 0 ? 2 : 6.28), (dy / innerHeight) * 1.9);
	};
	canvas.onpointercancel = (e) => points.delete(e.pointerId);
	canvas.onpointerup = (e) => {
		points.delete(e.pointerId);
		if (travel > 6 || !current) return;
		const box = canvas.getBoundingClientRect(),
			ray = new T.Raycaster();
		ray.setFromCamera(
			{
				x: ((e.x - box.left) / box.width) * 2 - 1,
				y: 1 - ((e.y - box.top) / box.height) * 2,
			},
			camera,
		);
		const hit = looks.findIndex(
			(obj) => ray.intersectObject(obj, true).length > 0,
		);
		if (hit !== -1 && focus === hit) detail();
		else setFocus(hit);
	};
}
function fail(error) {
	console.error(error);
	$("loading").hidden = $("app").hidden = true;
	$("fallback").hidden = false;
	$("notice").textContent =
		"この環境では3Dを開始できませんでした。各室の撮影画像をご覧ください。";
}
async function start() {
	$("loading").hidden = true;
	renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = T.PCFShadowMap;
	renderer.shadowMap.autoUpdate = false;
	renderer.setClearColor(0x151022);
	light();
	controls3D();
	await load(0);
}
start().catch(fail);
