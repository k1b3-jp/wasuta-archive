import * as T from "three";
import { GLTFLoader } from "/visit/addons/loaders/GLTFLoader.js";
import {
	CSS3DObject,
	CSS3DRenderer,
} from "/visit/addons/renderers/CSS3DRenderer.js";

const exhibition = window.museumExhibition;
const sections = [...document.querySelectorAll("section[id]")];
const walk = document.createElement("div");
walk.id = "walk";
walk.innerHTML = `<div class="space"></div>
<nav><div class="bar">わーすたの10年<span>編集プレビュー</span></div>
<div class="foot"><select aria-label="展示室へ移動"></select><a href="/">X資料室</a><a href="/gallery/#floor-guide">一覧</a></div></nav>
<div class="dock"><div class="path"><i></i></div>
<button id="backward" aria-label="前へ">←</button>
<div class="text" aria-live="polite"><small></small><strong></strong><div class="links"></div></div>
<div class="step"><button id="orient" hidden>正面へ</button><button id="read">資料を読む</button><button id="forward">次へ →</button></div></div>
<div class="load">展示室に灯りをともしています…<a href="/gallery/#floor-guide">一覧から読む</a></div>`;
document.body.append(walk);
const $ = (q) => walk.querySelector(q);
const stage = $(".space");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const scene = new T.Scene(),
	images = new T.Scene();
const camera = new T.PerspectiveCamera(54, 1, 0.06, 44);
const stops = [],
	clickables = [],
	objects = [],
	cats = [];
let index = 0,
	turn = 0,
	tilt = 0,
	dirty = true,
	instant = true;
const clamp = T.MathUtils.clamp;
const plane = new T.PlaneGeometry(1, 1);
const colors = [
	"#326554",
	"#754735",
	"#3c6071",
	"#774a59",
	"#634777",
	"#985335",
];
const serif = '"Hiragino Mincho ProN","Yu Mincho",serif';
function canvas(w, h, draw) {
	const node = document.createElement("canvas");
	node.width = w;
	node.height = h;
	const c = node.getContext("2d");
	draw(c, w, h);
	const map = new T.CanvasTexture(node);
	map.colorSpace = T.SRGBColorSpace;
	map.anisotropy = 4;
	return map;
}
function sign(w, h, x, y, z, angle, map) {
	const obj = new T.Mesh(plane, new T.MeshBasicMaterial({ map }));
	obj.position.set(x, y, z);
	obj.rotation.y = angle;
	obj.scale.set(w, h, 1);
	scene.add(obj);
	objects.push(obj);
	return obj;
}
function label(text, bg, ink = "#fff4d0", size = 70) {
	return canvas(1200, 200, (c) => {
		c.fillStyle = bg;
		c.fillRect(0, 0, 1200, 200);
		c.fillStyle = ink;
		c.textAlign = "center";
		c.font = "bold " + size + "px " + serif;
		c.fillText(text, 600, 126, 1125);
	});
}
function lines(c, text, x, y, width, lineHeight, limit) {
	let line = "",
		n = 0;
	for (const ch of text.replace(/\s+/g, " ")) {
		if (c.measureText(line + ch).width > width && !/[、。！？）」]/.test(ch)) {
			c.fillText(
				line + (n === limit - 1 ? "…" : ""),
				x,
				y + n * lineHeight,
				width,
			);
			if (++n >= limit) return;
			line = "";
		}
		line += ch;
	}
	c.fillText(line, x, y + n * lineHeight, width);
}
function printCard(card, room) {
	const text = card.querySelector("p").textContent;
	const title = card.querySelector("h3").textContent.replace(/\s+/g, " ");
	if (card.dataset.listening)
		return canvas(550, 355, (c) => {
			c.fillStyle = "#fff4d9";
			c.fillRect(0, 0, 550, 355);
			c.fillStyle = colors[room];
			c.font = "bold 29px " + serif;
			lines(c, title, 33, 94, 484, 38, 2);
			c.font = "20px " + serif;
			lines(c, text, 33, 194, 484, 32, 4);
		});
	return canvas(1100, 710, (c, w, h) => {
		c.fillStyle = "#fff5db";
		c.fillRect(0, 0, w, h);
		c.fillStyle = colors[room];
		c.fillRect(32, 35, 10, h - 70);
		c.font = "bold 31px sans-serif";
		c.fillText(card.querySelector("small").textContent, 86, 99, 925);
		c.fillStyle = "#37291f";
		c.font = "bold 58px " + serif;
		lines(c, title, 86, 218, 915, 78, 2);
		c.fillStyle = "#534538";
		c.font = "40px sans-serif";
		lines(c, text, 86, 395, 915, 62, 4);
	});
}
function mountCard(card, room, side, z) {
	const rot = (side * Math.PI) / 2;
	const stop = {
		room,
		card,
		z,
		side,
		heading: card.querySelector("h3").textContent.replace(/\s+/g, " "),
		key: card.id || "piece-" + stops.length,
	};
	if (exhibition && card.hasAttribute("data-dress")) {
		exhibition.installDress({
			stop,
			scene,
			objects,
			shadow,
			sign,
			canvas,
			clickables,
			stops,
		});
		return;
	}
	const face = sign(
		2.69,
		1.79,
		-side * 4.214,
		2.48,
		z,
		rot,
		printCard(card, room),
	);
	face.userData.stop = stops.length;
	clickables.push(face);
	const img = card.querySelector(".exhibit-photo img");
	if (img?.src.startsWith("data:image/png")) {
		const ready = () => {
			const map = new T.Texture(img);
			map.colorSpace = T.SRGBColorSpace;
			map.anisotropy = 4;
			map.needsUpdate = true;
			face.material.map.dispose();
			face.material.map = map;
			dirty = true;
		};
		if (img.complete && img.naturalWidth) ready();
		else img.addEventListener("load", ready, { once: true });
	} else if (img) {
		const holder = document.createElement("div");
		holder.className = "photo";
		const photo = img.cloneNode();
		photo.loading = "eager";
		holder.append(photo);
		const sprite = new CSS3DObject(holder);
		holder.style.pointerEvents = "none";
		sprite.position.set(-side * 4.18, 2.48, z);
		sprite.rotation.y = rot;
		sprite.scale.setScalar(2.67 / 1100);
		const ready = () => {
			if (sprite.parent || !photo.naturalWidth) return;
			images.add(sprite);
			objects.push(sprite);
			dirty = true;
		};
		photo.addEventListener("load", ready, { once: true });
		if (photo.complete) ready();
	}
	const refs = [...card.querySelectorAll('details a[href^="https://"]')];
	stop.refs = refs;
	const caption = sign(
		1.74,
		0.15,
		-side * 4.17,
		1.225,
		z,
		rot,
		label(
			(refs[0]?.textContent || "出典").replace(/\s*↗$/, "") + " ↗",
			"#edbb69",
			"#442f22",
			102,
		),
	);
	caption.userData.url = refs[0]?.href;
	clickables.push(caption);
	stops.push(stop);
}
const shade = canvas(128, 128, (ctx) => {
	const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
	g.addColorStop(0, "#34180699");
	g.addColorStop(0.65, "#49240944");
	g.addColorStop(1, "#46240c00");
	ctx.fillStyle = g;
	ctx.fillRect(0, 0, 128, 128);
});
const contact = new T.MeshBasicMaterial({
	map: shade,
	transparent: true,
	depthWrite: false,
});
function shadow(x, z, w, d) {
	const obj = new T.Mesh(plane, contact);
	obj.position.set(x, 0.035, z);
	obj.rotation.x = -Math.PI / 2;
	obj.scale.set(w, d, 1);
	scene.add(obj);
	objects.push(obj);
	return obj;
}
async function build() {
	const { scene: kit } = await new GLTFLoader().loadAsync("/visit/museum.glb");
	const paint = new T.MeshLambertMaterial({
		side: T.DoubleSide,
		vertexColors: true,
	});
	const bays = colors.map((_, i) => {
		const geometry = kit.getObjectByName("Bay").geometry.clone();
		const attribute = geometry.getAttribute("color");
		const fabric = new T.Color(
			["#b85343", "#367568", "#3e6982", "#92576c", "#8466a2", "#a84242"][i],
		);
		const original = new T.Color("#b85343");
		for (let j = 0; j < attribute.count; j++) {
			if (
				Math.abs(attribute.getX(j) - original.r) +
					Math.abs(attribute.getY(j) - original.g) +
					Math.abs(attribute.getZ(j) - original.b) <
				0.015
			)
				attribute.setXYZ(j, fabric.r, fabric.g, fabric.b);
		}
		return geometry;
	});
	function part(name, x, z, side = 1) {
		const ob = kit.getObjectByName(name).clone();
		ob.material = paint;
		ob.position.set(x, 0, z);
		ob.scale.x = side;
		scene.add(ob);
		objects.push(ob);
		return ob;
	}
	const sun = new T.DirectionalLight(0xfff0d5, 1.72);
	sun.position.set(4, 6, 3);
	const fill = new T.DirectionalLight(0xfff5f0, 0.67);
	fill.position.set(-4, 2, 1);
	scene.add(sun, fill, new T.HemisphereLight(0xfffcf1, 0xffdec2, 1.91));
	scene.background = new T.Color(0xf8e6c6);
	scene.fog = new T.Fog(0xffebc9, 8, 33);
	let z = 0;
	const placard = (side, center, title, room) => {
		sign(
			2.69,
			1.79,
			-side * 4.21,
			2.48,
			center,
			(side * Math.PI) / 2,
			canvas(880, 586, (c) => {
				c.fillStyle = colors[room];
				c.fillRect(0, 0, 880, 586);
				c.strokeStyle = "#f1d198";
				c.lineWidth = 3;
				c.strokeRect(22, 22, 836, 542);
				c.textAlign = "center";
				c.fillStyle = "#ffedca";
				c.font = "32px serif";
				c.fillText("✦   WASUTA MUSEUM   ✦", 440, 160);
				c.font = "bold 74px " + serif;
				c.fillText(title, 440, 321, 755);
				c.font = "36px serif";
				c.fillText("2015   —   2025", 440, 440);
			}),
		);
	};
	for (let i = 0; i < 2; i++) {
		part("Bay", 0, 1.9 + 3.8 * i);
		placard(1, 1.9 + 3.8 * i, i ? "わーすたの10年" : "企画展", 0);
	}
	for (const [room, section] of sections.entries()) {
		const side = room % 2 ? -1 : 1;
		const year = section.querySelector("small").textContent,
			name = section.querySelector("h2").textContent;
		$("select").add(
			new Option("第" + (room + 1) + "室　" + year + "　" + name, stops.length),
		);
		const heading = room ? name : "わーすたの10年";
		stops.push({ room, z: z + 6.85, side: 0, heading, key: section.id, year });
		part("Portal", 0, z);
		sign(
			3.73,
			0.76,
			0,
			4.31,
			z + 0.965,
			0,
			label(heading, colors[room], "#fff2cf", room ? 75 : 99),
		);
		const cat = part("Cat", -1.5, z + 1.65);
		cat.rotation.y = 0.23;
		cats.push([cat, shadow(-1.5, z + 1.65, 1.94, 1.18)]);
		part("Plant", 2.85, z + 1.18);
		shadow(2.85, z + 1.18, 1.6, 1.3);
		const cards = [...section.querySelectorAll("article")];
		for (let j = 0; j <= cards.length; j++) {
			const center = z - 1.9 - 3.8 * j;
			part("Bay", 0, center, side).geometry = bays[room];
			if (j % 2 === 0 && j < cards.length - 1) part("Lamp", 0, center);
			if (j % 3 === 1) {
				part("Bench", side * 2.86, center);
				shadow(side * 2.86, center, 1.75, 3.24);
			}
			if (j % 3 === 0) {
				part("Plant", side * 3.5, center);
				shadow(side * 3.5, center, 1.5, 1.3);
			}
			if (cards[j]) mountCard(cards[j], room, side, center);
			else placard(side, center, name, room);
		}
		z -= 3.8 * (cards.length + 1);
	}
	part("Exit", 0, z);
	sign(
		4.3,
		2.34,
		0,
		2.37,
		z + 0.33,
		0,
		canvas(900, 490, (c) => {
			c.fillStyle = "#28574c";
			c.fillRect(0, 0, 900, 490);
			c.fillStyle = "#fff1cf";
			c.textAlign = "center";
			c.font = "bold 58px " + serif;
			c.fillText("ご来館ありがとうございました", 450, 245, 815);
			c.font = "26px serif";
			c.fillText("WASUTA   /   2015 — 2025", 450, 338);
		}),
	);
	stops.push({
		room: 5,
		z: z + 5.25,
		side: 0,
		heading: "企画展の出口",
		key: "exit",
	});
}
function go(n) {
	if (Math.abs(index - n) > 2) instant = true;
	index = clamp(n, 0, stops.length - 1);
	const stop = stops[index];
	$("select").value = stops.findIndex((s) => s.room === stop.room);
	$(".text strong").textContent = stop.heading;
	$(".text small").textContent = stop.card
		? "第" +
			(stop.room + 1) +
			"室　／　" +
			sections[stop.room].querySelector("h2").textContent +
			"　・　" +
			stop.card.querySelector("small").textContent
		: stop.year
			? "第" +
				(stop.room + 1) +
				"室　" +
				stop.year +
				"　｜　スクロールで進む・左右ドラッグで見回す"
			: "全6室　／　見学終了";
	$(".path i").style.width = (100 * (index + 1)) / stops.length + "%";
	$("#backward").disabled = !index;
	$("#forward").textContent =
		index === stops.length - 1
			? "入口に戻る"
			: stop.card
				? "次へ →"
				: "入室する →";
	$("#read").hidden = !stop.card;
	$("#read").textContent = stop.card?.hasAttribute("data-dress")
		? "回して見る"
		: stop.card?.dataset.listening
			? "見て聴く ↗"
			: "資料を読む";
	$(".links").replaceChildren(
		...(stop.refs || []).slice(0, 2).map((source, i) => {
			const a = source.cloneNode(false);
			a.textContent = i ? "関連資料 ↗" : "出典を開く ↗";
			a.target = "_blank";
			a.rel = "noopener noreferrer";
			return a;
		}),
	);
	$("#orient").hidden = true;
	turn = 0;
	tilt = 0;
	dirty = true;
	history.replaceState(null, "", "#" + stop.key);
}
function read() {
	const card = stops[index].card;
	if (card?.dataset.listening) {
		window.open(card.dataset.listening, "_blank", "noopener,noreferrer");
		return;
	}
	if (exhibition) return exhibition.readExhibit(stops[index]);
	card?.querySelector("button")?.click();
}
function controls(renderer) {
	$("#backward").onclick = () => go(index - 1);
	$("#forward").onclick = () => go(index === stops.length - 1 ? 0 : index + 1);
	$("#read").onclick = read;
	$("#orient").onclick = () => go(index);
	$("select").onchange = (e) => go(Number(e.target.value));
	window.addEventListener("keydown", (e) => {
		if (
			e.target.closest("select,dialog,input") ||
			document.querySelector("dialog[open]")
		)
			return;
		if (["ArrowRight", "ArrowDown", "PageDown"].includes(e.key)) {
			e.preventDefault();
			go(index + 1);
		}
		if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) {
			e.preventDefault();
			go(index - 1);
		}
		if (e.key === "Escape") go(index);
	});
	let amount = 0,
		last = 0,
		locked = 0;
	walk.addEventListener(
		"wheel",
		(e) => {
			if (e.ctrlKey || e.metaKey || e.target.closest("select")) return;
			e.preventDefault();
			const t = performance.now();
			if (t - last > 180) amount = 0;
			last = t;
			if (t < locked) return;
			amount += e.deltaY * (e.deltaMode === 1 ? 17 : 1);
			if (Math.abs(amount) >= 45) {
				go(index + Math.sign(amount));
				amount = 0;
				locked = t + 470;
			}
		},
		{ passive: false },
	);
	let drag = null;
	const surface = renderer.domElement;
	surface.onpointerdown = (e) => {
		if (!e.isPrimary || e.button !== 0) return;
		surface.setPointerCapture(e.pointerId);
		drag = {
			x: e.clientX,
			y: e.clientY,
			base: turn,
			mode: "",
			id: e.pointerId,
		};
	};
	surface.onpointermove = (e) => {
		if (!drag || drag.id !== e.pointerId) return;
		const dx = e.clientX - drag.x,
			dy = e.clientY - drag.y;
		if (!drag.mode && Math.hypot(dx, dy) > 8)
			drag.mode = Math.abs(dx) > Math.abs(dy) ? "look" : "step";
		if (drag.mode === "look") {
			turn = drag.base + (dx / innerWidth) * 3.9;
			tilt = clamp(dy / innerHeight, -0.42, 0.42);
			$("#orient").hidden = false;
			dirty = true;
		}
	};
	surface.onpointercancel = () => {
		drag = null;
	};
	surface.onpointerup = (e) => {
		if (!drag || drag.id !== e.pointerId) return;
		const { mode, y } = drag;
		drag = null;
		if (mode === "step" && Math.abs(y - e.clientY) > 32)
			go(index + Math.sign(y - e.clientY));
		if (mode) return;
		const ray = new T.Raycaster();
		ray.setFromCamera(
			new T.Vector2(
				(e.clientX / innerWidth) * 2 - 1,
				1 - (e.clientY / innerHeight) * 2,
			),
			camera,
		);
		const hit = ray.intersectObjects(
			clickables.filter((o) => o.visible),
			false,
		)[0]?.object.userData;
		if (hit?.url) window.open(hit.url, "_blank", "noopener,noreferrer");
		else if (hit?.stop != null) {
			if (index === hit.stop) read();
			else go(hit.stop);
		}
	};
}
async function start() {
	const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
	const overlay = new CSS3DRenderer();
	overlay.domElement.className = "overlay";
	stage.append(renderer.domElement, overlay.domElement);
	await build();
	controls(renderer);
	function resize() {
		renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
		[...$("select").options].forEach((option, i) => {
			const section = sections[i];
			option.textContent =
				"第" +
				(i + 1) +
				"室" +
				(innerWidth <= 750
					? ""
					: "　" +
						section.querySelector("small").textContent +
						"　" +
						section.querySelector("h2").textContent);
		});
		renderer.setSize(innerWidth, innerHeight);
		overlay.setSize(innerWidth, innerHeight);
		camera.aspect = innerWidth / innerHeight;
		for (const [cat, contact] of cats)
			cat.position.x = contact.position.x = camera.aspect < 0.85 ? -1.14 : -1.5;
		dirty = true;
	}
	resize();
	addEventListener("resize", resize);
	const initial = stops.findIndex((s) => s.key === location.hash.slice(1));
	go(initial < 0 ? 0 : initial);
	let x = 0,
		y = 0,
		z = 0,
		yaw = 0,
		pitch = 0,
		fov = 0,
		prev = 0;
	function render(time) {
		if (!dirty || document.hidden) return;
		const dt = Math.min(65, time - prev);
		prev = time;
		const stop = stops[index],
			side = stop.side,
			phone = camera.aspect < 0.85;
		const factor = instant || reduce.matches ? 1 : 1 - Math.exp(-dt / 155);
		dirty = false;
		function move(a, b) {
			if (Math.abs(a - b) < 0.0008 || factor === 1) return b;
			dirty = true;
			return a + (b - a) * factor;
		}
		const distance = stop.card?.hasAttribute("data-dress")
			? phone
				? 5.92
				: 5.38
			: phone
				? 4.95
				: 3.55;
		const target = side * (Math.PI / 2 - 0.075) + turn;
		yaw = move(yaw, target);
		pitch = move(
			pitch,
			(side ? 0.046 : stop.year ? 0.083 : 0.08) + (phone ? 0.04 : 0) + tilt,
		);
		y = move(
			y,
			stop.card?.hasAttribute("data-dress") ? 1.53 : side ? 2.12 : 1.72,
		);
		x = move(x, side * (distance - 4.18));
		z = move(z, stop.z + (side ? distance * 0.075 : 0));
		fov = move(
			fov,
			phone
				? Math.max(
						68,
						(Math.atan((side ? 0.333 : 0.43) / camera.aspect) * 360) / Math.PI,
					)
				: side
					? 53
					: 61,
		);
		camera.fov = fov;
		camera.updateProjectionMatrix();
		camera.position.set(x, y, z);
		camera.rotation.set(pitch, yaw, 0, "YXZ");
		for (const o of objects) {
			const distance = Math.abs(o.position.z - z);
			if (o.userData.dress) {
				o.visible = distance < 10;
				continue;
			}
			o.visible = o.isCSS3DObject
				? distance < 5.4 && Math.abs(Math.sin(yaw)) > 0.6
				: distance < 34;
		}
		renderer.render(scene, camera);
		overlay.render(images, camera);
		instant = false;
		$(".load").hidden = true;
	}
	renderer.setAnimationLoop(render);
}
start().catch(() => {
	$(".load").firstChild.textContent = "立体展示を読み込めませんでした。";
});
