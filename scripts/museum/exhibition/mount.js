import * as T from "three";
import { makeDress, inspectDress } from "./atelier.js";

const models = new Map();
export function installDress({
	stop,
	scene,
	objects,
	shadow,
	sign,
	canvas,
	clickables,
	stops,
}) {
	const { room, side, z } = stop;
	const rot = (side * Math.PI) / 2;
	const model = makeDress(room);
	models.set(room, model);
	model.rotation.y = rot;
	model.position.set(-side * 3.08, 0.04, z);
	model.scale.setScalar(1.21);
	model.userData.dress = true;
	model.userData.stop = stops.length;
	objects.push(model);
	clickables.push(model);
	scene.add(model);
	shadow(-side * 3.08, z, 2.35, 2.35);
	const background = canvas(850, 560, (c, w, h) => {
		const glow = c.createRadialGradient(425, 215, 15, 425, 250, 445);
		glow.addColorStop(0, "#61717a");
		glow.addColorStop(1, "#1a2532");
		c.fillStyle = glow;
		c.fillRect(0, 0, w, h);
		c.strokeStyle = "#dec292";
		c.lineWidth = 2;
		c.strokeRect(14, 14, w - 28, h - 28);
		c.strokeRect(21, 21, w - 42, h - 42);
		c.translate(w / 2, h / 2);
		for (let i = 0; i < 48; i++) {
			c.rotate(Math.PI / 24);
			c.beginPath();
			c.moveTo(218, 0);
			c.lineTo(i % 4 ? 226 : 241, 0);
			c.stroke();
		}
		c.font = "30px serif";
		c.fillStyle = "#fae0b0";
		c.fillText("衣 装", -359, -180);
		c.fillText("0" + (room + 1), 305, -180);
	});
	const backdrop = sign(2.7, 1.79, -4.214 * side, 2.48, z, rot, background);
	backdrop.userData.stop = stops.length;
	clickables.push(backdrop);
	stop.refs = [...stop.card.querySelectorAll('details a[href^="https://"]')];
	stops.push(stop);
}
export function readExhibit({ card, room }) {
	if (!card) return;
	const dialog = document.querySelector("dialog");
	const detail = card.cloneNode(true);
	detail.removeAttribute("id");
	detail.querySelector("details").open = true;
	dialog.querySelector("div").replaceChildren(detail);
	dialog.showModal();
	dialog.scrollTop = 0;
	if (card.hasAttribute("data-dress")) inspectDress(detail, models.get(room));
}
