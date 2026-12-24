#!/usr/bin/env node
/**
 * Development helper: links this repository into the local Foundry data folder so the module can be tested
 * in the Foundry app without packaging it.
 *
 * Driven by `dev.config.json` (gitignored, created from `dev.config.example.json` on first run):
 *   { "debug": true,  "foundryDataPath": null }  -> create <data>/modules/dashboard-player -> repo symlink
 *   { "debug": false, ... }                     -> remove that symlink (only if it points to this repo)
 *
 * Usage: node tools/dev-link.mjs [--status]
 * `foundryDataPath` null = OS default; the FOUNDRY_DATA env variable overrides both.
 * The script never deletes or moves a real folder: if one is in the way it stops and prints what to do.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONFIG = path.join(ROOT, "dev.config.json");
const EXAMPLE = path.join(ROOT, "dev.config.example.json");
const MODULE_ID = JSON.parse(fs.readFileSync(path.join(ROOT, "module.json"), "utf8")).id;
const statusOnly = process.argv.includes("--status");

function defaultDataPath() {
  const home = os.homedir();
  switch ( process.platform ) {
    case "darwin": return path.join(home, "Library", "Application Support", "FoundryVTT", "Data");
    case "win32": return path.join(process.env.LOCALAPPDATA ?? path.join(home, "AppData", "Local"), "FoundryVTT", "Data");
    default: return path.join(home, ".local", "share", "FoundryVTT", "Data");
  }
}

function expandHome(p) {
  return p.startsWith("~") ? path.join(os.homedir(), p.slice(1)) : p;
}

function loadConfig() {
  if ( !fs.existsSync(CONFIG) ) {
    fs.copyFileSync(EXAMPLE, CONFIG);
    console.log(`Created ${path.relative(ROOT, CONFIG)} from the example (debug: false). Set "debug": true to link.`);
  }
  return JSON.parse(fs.readFileSync(CONFIG, "utf8"));
}

/** @returns {{kind: "missing"|"link-repo"|"link-other"|"folder"|"file", target?: string}} */
function inspect(dest) {
  let stat;
  try {
    stat = fs.lstatSync(dest);
  } catch {
    return { kind: "missing" };
  }
  if ( stat.isSymbolicLink() ) {
    const target = path.resolve(path.dirname(dest), fs.readlinkSync(dest));
    let same = false;
    try {
      same = fs.realpathSync(target) === fs.realpathSync(ROOT);
    } catch { /* dangling link */ }
    return { kind: same ? "link-repo" : "link-other", target };
  }
  return { kind: stat.isDirectory() ? "folder" : "file" };
}

function fail(message, hint) {
  console.error(`✗ ${message}`);
  if ( hint ) console.error(`  ${hint}`);
  process.exit(1);
}

const config = loadConfig();
const dataPath = expandHome(process.env.FOUNDRY_DATA || config.foundryDataPath || defaultDataPath());
const modulesDir = path.join(dataPath, "modules");
const dest = path.join(modulesDir, MODULE_ID);
const state = inspect(dest);
const quoted = p => JSON.stringify(p);

const describe = {
  "missing": "not installed",
  "link-repo": `symlink -> this repository (${ROOT})`,
  "link-other": `symlink -> ${state.target} (NOT this repository)`,
  "folder": "real folder (e.g. installed from the manifest)",
  "file": "a file (unexpected)"
}[state.kind];

console.log(`Debug mode : ${config.debug ? "on" : "off"}`);
console.log(`Target     : ${dest}`);
console.log(`Status     : ${describe}`);
if ( statusOnly ) process.exit(0);

if ( config.debug ) {
  if ( !fs.existsSync(modulesDir) ) {
    fail(`Foundry modules folder not found: ${modulesDir}`,
      `Set "foundryDataPath" in dev.config.json or the FOUNDRY_DATA env variable.`);
  }
  switch ( state.kind ) {
    case "link-repo":
      console.log("✓ Already linked. Restart Foundry (or reload the world) to pick up module.json changes.");
      break;
    case "missing":
      fs.symlinkSync(ROOT, dest, process.platform === "win32" ? "junction" : "dir");
      console.log("✓ Symlink created. Restart Foundry and enable the module in a dnd5e world.");
      break;
    default:
      fail("Something else is already installed at the target; nothing was changed.",
        `Move it away yourself, then run again, e.g.: mv ${quoted(dest)} ${quoted(`${dest}.bak`)}`);
  }
} else if ( state.kind === "link-repo" ) {
  fs.unlinkSync(dest);
  console.log("✓ Debug off: symlink removed (the repository is untouched).");
} else {
  console.log("Debug off: nothing to do.");
}
