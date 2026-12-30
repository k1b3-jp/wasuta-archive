import { mkdirSync, existsSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { buildCatalog, media } from "./catalog.mjs";
import { rooms } from "../salon/program.mjs";
const dir = "scripts/museum/chronicle/";
const run = (command, ...args) =>
	execFileSync(command, args, { stdio: "inherit" });
mkdirSync(media, { recursive: true });
writeFileSync(media + "program.json", JSON.stringify(rooms));
if (process.argv.includes("--refresh") || !existsSync(media + "sources.json"))
	run("python", "scripts/museum/atrium/sources.py");
run("python", "scripts/museum/atrium/prepare.py");
buildCatalog();
run("python", dir + "labels.py");
run(
	"blender",
	"-b",
	"--factory-startup",
	"--python-exit-code",
	"1",
	"-P",
	"scripts/museum/atrium/build.py",
	"--",
	"--chronicle",
);
run("node", dir + "pack.mjs", "--draft");
run("node", dir + "verify.cjs", "--stills");
run("node", dir + "pack.mjs");
run("node", dir + "verify.cjs");
