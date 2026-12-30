import { mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { rooms } from "../salon/program.mjs";
const local = ".local/museum/atrium/";
const dir = "scripts/museum/atrium/";
const run = (command, ...args) =>
	execFileSync(command, args, { stdio: "inherit" });
mkdirSync(local, { recursive: true });
writeFileSync(local + "program.json", JSON.stringify(rooms));
if (!process.argv.includes("--cached")) run("python", dir + "sources.py");
run("python", dir + "prepare.py");
run(
	"blender",
	"-b",
	"--factory-startup",
	"--python-exit-code",
	"1",
	"-P",
	dir + "build.py",
);
run("node", dir + "pack.mjs");
if (process.argv.includes("--stills")) {
	run("node", dir + "verify.cjs", "--stills");
	run("node", dir + "pack.mjs");
	run("node", dir + "verify.cjs");
}
