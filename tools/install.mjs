import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GLOBAL_PLUGINS_DIR = path.join(os.homedir(), '.gemini', 'config', 'plugins');
const RUNTIME_ENTRIES = [
  'plugin.json',
  'hooks.json',
  'assets',
  'scripts',
  'README.md',
  'README_EN.md',
  'LICENSE',
];

function readPluginName() {
  const manifestPath = path.join(REPO_ROOT, 'plugin.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Missing plugin.json at repository root: ${REPO_ROOT}`);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const name = typeof manifest?.name === 'string' ? manifest.name.trim() : '';
  return name || 'task-chime';
}

function usage() {
  console.log(`Usage:
  node tools/install.mjs [--copy | --link | --uninstall]

Options:
  --copy       Copy runtime plugin files into ~/.gemini/config/plugins/task-chime (default)
  --link       Create a symlink / Windows directory junction to the repository root
  --uninstall  Remove ~/.gemini/config/plugins/task-chime (preserves plugin_data)
  -h, --help   Show this help message`);
}

function removeTarget(targetDir) {
  if (!fs.existsSync(targetDir)) return;
  const stat = fs.lstatSync(targetDir);
  if (stat.isSymbolicLink()) {
    fs.unlinkSync(targetDir);
  } else {
    fs.rmSync(targetDir, { recursive: true, force: true });
  }
}

function copyDirClean(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name.endsWith('.test.mjs')) continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirClean(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function copyRuntimeEntries(srcRoot, destRoot) {
  fs.mkdirSync(destRoot, { recursive: true });
  for (const entryName of RUNTIME_ENTRIES) {
    const srcPath = path.join(srcRoot, entryName);
    if (!fs.existsSync(srcPath)) continue;
    const destPath = path.join(destRoot, entryName);
    const stat = fs.statSync(srcPath);
    if (stat.isDirectory()) {
      copyDirClean(srcPath, destPath);
    } else if (stat.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function parseMode(args) {
  const validFlags = new Set(['--copy', '--link', '--uninstall', '--help', '-h']);
  const unknown = args.filter((a) => !validFlags.has(a));
  if (unknown.length > 0) {
    throw new Error(`Unrecognized argument(s): ${unknown.join(' ')}. Run "node tools/install.mjs --help" for usage.`);
  }

  const modeFlags = args.filter((a) => a === '--copy' || a === '--link' || a === '--uninstall');
  if (modeFlags.length > 1) {
    throw new Error(`Conflicting options: ${modeFlags.join(' ')}. Specify only one mode.`);
  }

  return modeFlags[0]?.slice(2) ?? 'copy';
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    usage();
    return;
  }

  const mode = parseMode(args);
  const pluginName = readPluginName();
  const destDir = path.join(GLOBAL_PLUGINS_DIR, pluginName);

  if (mode === 'uninstall') {
    if (!fs.existsSync(destDir)) {
      console.log(`Not installed: ${destDir}`);
      return;
    }
    removeTarget(destDir);
    console.log(`Removed ${destDir}`);
    return;
  }

  fs.mkdirSync(GLOBAL_PLUGINS_DIR, { recursive: true });
  removeTarget(destDir);

  if (mode === 'link') {
    const linkType = process.platform === 'win32' ? 'junction' : 'dir';
    fs.symlinkSync(REPO_ROOT, destDir, linkType);
    console.log(`Linked (${linkType}) ${destDir} -> ${REPO_ROOT}`);
  } else {
    copyRuntimeEntries(REPO_ROOT, destDir);
    console.log(`Copied runtime files ${REPO_ROOT} -> ${destDir}`);
  }
}

try {
  main();
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}
