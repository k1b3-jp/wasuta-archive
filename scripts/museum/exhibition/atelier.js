import * as T from "three";
const tau = 2 * Math.PI,
	{ cos, sin } = Math;
const palettes = [
	["#40b5ca", "#fffbea", "#d59538", 20, 1, 0.68],
	["#261f37", "#fff6ed", "#a22b51", 14, 3, 0.79],
	["#92cff3", "#d9f5ff", "#457db9", 22, 3, 0.74],
	["#f1aeb7", "#ffeade", "#b15c6b", 28, 2, 0.63],
	["#151731", "#44508a", "#dadbf9", 12, 1, 0.58],
	["#b7a3ed", "#fff1e9", "#ec78af", 18, 4, 0.84],
];
// One indexed, vertex-coloured mesh per garment. The folded hem and its piping
// share the same curve so the trim follows both the pleats and the scallops.
export function makeDress(room) {
	const [cloth, lace, accent, pleats, layers, flare] = palettes[room];
	const gold = "#e6b553",
		ivory = "#fff1ce",
		stand = "#382638";
	const pos = [],
		norm = [],
		rgb = [],
		index = [];
	function add(g, c, x = 0, y = 0, z = 0, rot = 0) {
		g.rotateZ(rot);
		g.translate(x, y, z);
		const offset = pos.length / 3,
			color = new T.Color(c);
		for (const v of g.attributes.position.array) pos.push(v);
		for (const v of g.attributes.normal.array) norm.push(v);
		for (let i = 0; i < g.attributes.position.count; i++)
			rgb.push(color.r, color.g, color.b);
		for (const v of g.index.array) index.push(v + offset);
		g.dispose();
	}
	function surface(fn, c, u = 64, v = 10) {
		const g = new T.PlaneGeometry(1, 1, u, v);
		for (let j = 0; j <= v; j++)
			for (let i = 0; i <= u; i++)
				g.attributes.position.setXYZ(
					j * (u + 1) + i,
					...fn((i / u) * tau, j / v),
				);
		g.computeVertexNormals();
		add(g, c);
	}
	function bead(x, y, z, a, b, d, c, tilt = 0, n = 12) {
		add(
			new T.SphereGeometry(1, n, Math.max(6, n / 2)).scale(a, b, d),
			c,
			x,
			y,
			z,
			tilt,
		);
	}
	function tube(fn, c, r, n = 48) {
		const curve = new T.CatmullRomCurve3(
			Array.from({ length: n + 1 }, (_, i) => new T.Vector3(...fn(i / n))),
		);
		add(new T.TubeGeometry(curve, n, r, 6, false), c);
	}
	function spindle(y, top, bottom, height, c) {
		add(new T.CylinderGeometry(top, bottom, height, 48), c, 0, y);
	}
	function band(y, w, d, h, c) {
		surface((a, t) => [w * sin(a), y + h * (0.5 - t), d * cos(a)], c, 72, 1);
	}
	function bow(x, y, z, size, c, sign = 1) {
		for (const s of [-1, 1]) {
			bead(
				x + s * size * 0.58,
				y + 0.015,
				z,
				0.58 * size,
				0.34 * size,
				0.22 * size,
				c,
				s * 0.27,
				20,
			);
			bead(
				x + s * size * 0.46,
				y - size * 0.59,
				z - 0.009,
				0.18 * size,
				0.7 * size,
				0.086 * size,
				c,
				s * 0.45,
			);
			bead(
				x + s * size * 0.48,
				y + 0.01,
				z + sign * 0.19 * size,
				0.29 * size,
				0.035 * size,
				0.036 * size,
				gold,
				s * 0.22,
			);
		}
		bead(x, y, z + sign * 0.055, size * 0.24, size * 0.27, 0.035, gold);
		bead(x, y, z + sign * 0.083, size * 0.14, size * 0.17, 0.014, ivory);
	}
	// Turned stand and linen neck block.
	spindle(0.045, 0.54, 0.58, 0.09, stand);
	spindle(0.1, 0.54, 0.55, 0.025, gold);
	spindle(0.145, 0.45, 0.51, 0.07, stand);
	spindle(0.19, 0.28, 0.45, 0.026, gold);
	spindle(0.52, 0.034, 0.048, 0.69, gold);
	spindle(0.3, 0.066, 0.16, 0.21, stand);
	for (const y of [0.22, 0.33, 0.41, 0.68])
		spindle(y, 0.075, 0.075, 0.024, gold);
	spindle(2.208, 0.115, 0.145, 0.244, "#dfbd9c");
	spindle(2.34, 0.124, 0.124, 0.03, gold);
	bead(0, 2.39, 0, 0.055, 0.058, 0.055, stand);
	if ([0, 2, 4].includes(room)) {
		tube(
			(t) => [(t - 0.5) * 0.365, 2.383 + 0.028 * sin(t * Math.PI), 0],
			stand,
			0.021,
			28,
		);
		tube(
			(t) => [(t - 0.5) * 0.365, 2.391 + 0.028 * sin(t * Math.PI), 0.013],
			gold,
			0.007,
			28,
		);
	}
	for (let j = 0; j < layers; j++) {
		const h = 0.72 - j * (0.52 / layers),
			r = flare - j * (0.18 / layers);
		const skirt = (a, t) => {
			const fold = sin(a * pleats + j * 0.12);
			const w =
				0.265 +
				j * 0.005 +
				(r - 0.265) * t ** 0.76 +
				t * (0.041 * fold + 0.009 * sin(2 * a * pleats));
			const drop =
				room === 4 ? 0.14 * sin(a) : room === 3 ? 0.09 * (1 - cos(a)) : 0;
			return [
				w * sin(a),
				1.48 -
					h * t +
					t * (0.018 * fold - 0.021 * cos((a * pleats) / 2) - drop),
				w * 0.86 * cos(a),
			];
		};
		const n = pleats * 8;
		surface(skirt, j % 2 ? lace : cloth, n, 10);
		for (const [t, c, s] of [
			[1, lace, 0.014],
			[0.94, gold, 0.006],
			[0.88, accent, 0.009],
		]) {
			tube((k) => skirt(k * tau, t), c, s, n);
		}
		for (let k = 0; k < pleats; k++) {
			const a = (tau * (k + 0.25)) / pleats;
			const [x, y, z] = skirt(a, 0.78);
			bead(x, y, z, 0.016, 0.021, 0.016, ivory, 0, 8);
			if (j === layers - 1 && (room === 0 || room === 4))
				tube((p) => skirt(a, 0.07 + 0.83 * p), lace, 0.005, 10);
		}
	}
	// Fitted princess seams, sleeves, double cuffs and front fastenings.
	const bodice = (a, t) => {
		const w = 0.255 + 0.118 * sin(t * 2.14) - 0.205 * Math.pow(t, 9);
		return [
			w * sin(a),
			1.455 + 0.762 * t,
			(0.18 + 0.095 * sin(t * 2.68) - 0.107 * t ** 8) * cos(a),
		];
	};
	surface((a, t) => bodice(a, 1 - t), cloth, 80, 24);
	for (const s of [-1, 1]) {
		for (const theta of [0.61, 2.53])
			tube((t) => bodice(s * theta, 0.05 + 0.88 * t), lace, 0.007, 32);
		const len = [0.25, 0.32, 0.24, 0.53, 0.19, 0.27][room];
		const sleeve = (a, t) => {
			const r =
				0.09 +
				0.075 * sin(Math.PI * t) +
				0.03 * cos(t * 3) +
				0.012 * sin(12 * a);
			return [
				s * (0.337 + 0.12 * t) + r * sin(a),
				2.123 - len * t + 0.043 * cos(t * 3),
				r * 0.94 * cos(a),
			];
		};
		surface(sleeve, room === 0 || room === 3 ? lace : cloth, 72, 14);
		for (const t of [0.84, 0.93, 1])
			tube((k) => sleeve(k * tau, t), t === 0.93 ? gold : lace, 0.014, 64);
		for (let k = 0; k < 12; k++) {
			const [x, y, z] = sleeve((k * tau) / 12, 0.99);
			bead(x, y - 0.012, z, 0.021, 0.031, 0.021, lace, 0, 8);
		}
		bead(s * 0.12, 2.104, 0.177, 0.17, 0.077, 0.052, lace, s * 0.49, 24);
		if (room === 1 || room === 5) bow(s * 0.412, 1.868, 0.11, 0.082, accent);
		if (room === 0 || room === 2 || room === 4) {
			const ear = new T.ConeGeometry(0.119, 0.24, 4).scale(1, 1, 0.58);
			add(ear, cloth, 0.167 * s, 2.49, 0, -s * 0.29);
			add(
				new T.ConeGeometry(0.074, 0.16, 4).scale(1, 1, 0.38),
				lace,
				0.166 * s,
				2.48,
				0.046,
				-s * 0.29,
			);
		}
	}
	band(1.5, 0.282, 0.21, 0.097, accent);
	band(1.55, 0.287, 0.219, 0.017, gold);
	band(1.455, 0.28, 0.212, 0.016, gold);
	for (let i = 0; i < 5; i++) {
		const [x, y, z] = bodice(0, 0.195 + i * 0.097);
		bead(x, y, z, 0.02, 0.02, 0.017, gold);
		bead(x, y, z + 0.012, 0.012, 0.012, 0.009, ivory);
	}
	for (let i = 0; i < 25; i++) {
		const a = (i - 12) * 0.113;
		bead(
			0.27 * sin(a),
			2.135 - 0.14 * cos(a),
			0.26 * cos(a),
			0.014,
			0.014,
			0.014,
			ivory,
			0,
			8,
		);
	}
	bow(0, 2.02, 0.266, room === 4 ? 0.112 : 0.16, accent);
	bow(0, 1.5, -0.25, room === 5 ? 0.34 : 0.23, lace, -1);
	for (let i = 0; i < 7; i++) {
		const [x, y, z] = bodice(Math.PI, 0.18 + i * 0.095);
		bead(x, y, z, 0.014, 0.014, 0.014, gold, 0, 8);
	}
	if (room === 1 || room === 3 || room === 5) {
		for (let i = 0; i < 3; i++) {
			const x = 0.21 + i * 0.04,
				y = 1.53 - i * 0.04;
			for (let k = 0; k < 7; k++)
				bead(
					x + 0.04 * sin((k * tau) / 7),
					y + 0.04 * cos((k * tau) / 7),
					0.175 + i * 0.014,
					0.018,
					0.039,
					0.022,
					i % 2 ? accent : lace,
					(-k * tau) / 7,
					10,
				);
			bead(x, y, 0.2 + i * 0.014, 0.023, 0.023, 0.023, gold);
		}
	}
	const g = new T.BufferGeometry();
	for (const [name, arr] of [
		["position", pos],
		["normal", norm],
		["color", rgb],
	])
		g.setAttribute(name, new T.Float32BufferAttribute(arr, 3));
	g.setIndex(index);
	return new T.Mesh(
		g,
		new T.MeshStandardMaterial({
			vertexColors: true,
			roughness: 0.65,
			metalness: 0.1,
			side: T.DoubleSide,
		}),
	);
}

let booth;
export function inspectDress(view, model) {
	const box = document.createElement("div");
	box.className = "studio";
	const canvas = document.createElement("div");
	canvas.className = "turntable";
	box.append(canvas);
	view.prepend(box);
	if (!booth) {
		const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
		renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
		const scene = new T.Scene(),
			camera = new T.OrthographicCamera();
		const key = new T.DirectionalLight(0xffeddf, 2.65),
			rim = new T.DirectionalLight(0xffedd7, 2.2);
		key.position.set(2, 3, 4);
		rim.position.set(-2, 1, -3);
		scene.add(key, rim, new T.HemisphereLight(0xeef6ff, 0xffddcf, 1.62));
		booth = { renderer, scene, camera };
	}
	const { renderer, scene, camera } = booth;
	const figure = model.clone();
	figure.scale.setScalar(1);
	figure.position.set(0, -1.34, 0);
	scene.add(figure);
	canvas.append(renderer.domElement);
	let angle = 0,
		tilt = 0.06,
		scale = 1,
		focus = 0;
	function paint() {
		const w = canvas.clientWidth,
			h = canvas.clientHeight;
		if (!w || !h) return;
		renderer.setSize(w, h, false);
		const r = Math.max(1.49, (1.02 * h) / w) / scale;
		Object.assign(camera, {
			top: r,
			bottom: -r,
			left: (-r * w) / h,
			right: (r * w) / h,
			near: 0.1,
			far: 20,
		});
		camera.position.set(0, focus + 5 * sin(tilt), 5 * cos(tilt));
		camera.lookAt(0, focus, 0);
		camera.updateProjectionMatrix();
		figure.rotation.y = angle;
		renderer.render(scene, camera);
	}
	const observer = new ResizeObserver(paint);
	observer.observe(canvas);
	view.closest("dialog").addEventListener(
		"close",
		() => {
			observer.disconnect();
			scene.remove(figure);
			renderer.renderLists.dispose();
		},
		{ once: true },
	);
	let drag;
	canvas.onpointerdown = (e) => {
		canvas.setPointerCapture(e.pointerId);
		drag = [e.clientX, e.clientY, angle, tilt];
	};
	canvas.onpointermove = (e) => {
		if (!drag) return;
		angle = drag[2] + ((e.clientX - drag[0]) * 6) / canvas.clientWidth;
		tilt = T.MathUtils.clamp(
			drag[3] + (e.clientY - drag[1]) * 0.005,
			-0.28,
			0.88,
		);
		paint();
	};
	canvas.onlostpointercapture = () => {
		drag = null;
	};
	const bar = document.createElement("div");
	box.append(bar);
	for (const [text, action] of [
		[
			"全身",
			() => {
				angle = focus = 0;
				tilt = 0.06;
				scale = 1;
			},
		],
		[
			"襟・袖",
			() => {
				scale = 2.15;
				focus = 0.63;
				tilt = 0.08;
			},
		],
		[
			"裾",
			() => {
				focus = -0.25;
				scale = 1.53;
				tilt = 0.18;
			},
		],
		[
			"背面",
			() => {
				angle = Math.PI;
				focus = 0.23;
				scale = 1.18;
				tilt = 0.07;
			},
		],
	]) {
		const b = document.createElement("button");
		b.type = "button";
		b.textContent = text;
		b.onclick = () => {
			action();
			paint();
		};
		bar.append(b);
	}
}
