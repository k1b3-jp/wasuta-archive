import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// The mesh names are the contract with atrium/build.py and furniture.py.
export async function createGallery(canvas, buffer, choose) {
	const vec = (...args) => new T.Vector3(...args);
	const clamp = T.MathUtils.clamp;
	const scene = new T.Scene(),
		camera = new T.PerspectiveCamera(45, 1, 0.038, 96);
	const wings = [],
		dresses = [],
		targets = [],
		desks = [],
		plinths = [],
		swaps = new Map();
	let roof,
		piazza,
		index = 0,
		mode = "wing",
		focus = -1,
		tilt = 0,
		yaw = 0,
		zoom = 1,
		queued = false;
	const renderer = new T.WebGLRenderer({ canvas, antialias: true });
	renderer.setClearColor(0x102e31);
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
				m.map.anisotropy = Math.min(
					4,
					renderer.capabilities.getMaxAnisotropy(),
				);
				o.material = new T.MeshBasicMaterial({
					map: m.map,
					side: T.DoubleSide,
				});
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
			const furniture = ["Listening", "Chronology", "Cinema"].map((kind, k) => {
				const parent = wing.getObjectByName(kind + i);
				parent.traverse((o) => {
					if (o.isMesh) {
						o.userData.action = { kind, i, k };
						targets.push(o);
					}
				});
				return parent;
			});
			desks.push(furniture);
			plinths.push([0, 1].map((k) => wing.getObjectByName("Plinth" + i + k)));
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
				shade(plinths[i][k], x, 0.46, 1.46, 1.49, 1.49, 0.59);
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
			const wardrobe = (close || mode === "wardrobe") && i === index;
			for (const obj of desks[i]) obj.visible = !wardrobe;
			for (const obj of [...plinths[i], ...dresses[i]]) obj.visible = wardrobe;
			for (let j = 0; j < 2; j++)
				dresses[i][j].rotation.y =
					close && i === index && j === focus ? yaw : 0;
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
				depth = Math.max(0.929, 1.625 / aspect);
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
		const { width, height } = canvas.getBoundingClientRect();
		if (!width || !height) return;
		renderer.setPixelRatio(
			Math.min(devicePixelRatio, 1.8, Math.sqrt(1700000 / (width * height))),
		);
		renderer.setSize(width, height, false);
		camera.aspect = width / height;
		render();
	}
	function go(i, next = "wing", k = -1) {
		index = i;
		mode = next;
		focus = k;
		yaw = tilt = 0;
		zoom = 1;
		resize();
	}
	function interactive(obj) {
		for (let p = obj; p; p = p.parent) if (!p.visible) return false;
		return true;
	}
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
			mode === "wing" || mode === "wardrobe"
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

		const hit = ray.intersectObjects(targets.filter(interactive), false)[0];
		if (hit) choose(hit.object.userData.action);
	};
	function original(i, k) {
		const slot = i + "-" + k,
			old = swaps.get(slot);
		if (!old) return;
		old.frame.material.map.dispose();
		old.frame.material.map = old.photo;
		old.frame.scale.setScalar(1);
		old.cap.material.map.dispose();
		old.cap.material.map = old.label;
		swaps.delete(slot);
	}
	async function hang(i, k, item, url) {
		const tex = await new T.TextureLoader().loadAsync(url);
		tex.flipY = false;
		tex.colorSpace = T.SRGBColorSpace;
		const frame = wings[i].getObjectByName("Archive_" + i + "_" + k);
		const cap = wings[i].getObjectByName("Caption_" + i + "_" + k);
		original(i, k);
		swaps.set(i + "-" + k, {
			frame,
			cap,
			photo: frame.material.map,
			label: cap.material.map,
			item,
		});
		const size = new T.Box3()
			.setFromBufferAttribute(frame.geometry.getAttribute("position"))
			.getSize(vec());
		const ratio = 1.948 / Math.max(tex.image.width, tex.image.height);
		frame.scale.set(
			(tex.image.width * ratio) / size.x,
			(tex.image.height * ratio) / size.y,
			1,
		);
		frame.material.map = tex;
		cap.material.map = labelTexture(item);
		render();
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

	const gltf = await new GLTFLoader().parseAsync(buffer, "");
	prepare(gltf.scene);
	new ResizeObserver(resize).observe(canvas);
	resize();
	return {
		go,
		mag,
		hang,
		drag,
		loan: (i, k) => swaps.get(i + "-" + k)?.item,
		reset(i) {
			original(i, 0);
			original(i, 1);
			render();
		},
	};
}
