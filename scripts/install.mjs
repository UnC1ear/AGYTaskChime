import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLUGINS_SRC_DIR = path.join(REPO_ROOT, 'plugins');
const GLOBAL_PLUGINS_DIR = path.join(os.homedir(), '.gemini', 'config', 'plugins');

function usage() {
  console.log(`Usage:
  node scripts/install.mjs [pluginName] [--copy | --link | --uninstall]

Options:
  pluginName   Name of directory under plugins/ (default: task-chime)
  --copy       Copy plugin files into ~/.gemini/config/plugins/<name> (default)
  --link       Create a symlink / Windows directory junction to plugins/<name>
  --uninstall  Remove ~/.gemini/config/plugins/<name> (preserves plugin-data)`);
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

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    usage();
    return;
  }

  const mode = args.includes('--uninstall')
    ? 'uninstall'
    : args.includes('--link')
      ? 'link'
      : 'copy';

  const pluginName = args.find((a) => !a.startsWith('-')) ?? 'task-chime';
  const srcDir = path.join(PLUGINS_SRC_DIR, pluginName);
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

  if (!fs.existsSync(path.join(srcDir, 'plugin.json'))) {
    throw new Error(`Plugin source not found or missing plugin.json: ${srcDir}`);
  }

  fs.mkdirSync(GLOBAL_PLUGINS_DIR, { recursive: true });
  removeTarget(destDir);

  if (mode === 'link') {
    const linkType = process.platform === 'win32' ? 'junction' : 'dir';
    fs.symlinkSync(srcDir, destDir, linkType);
    console.log(`Linked (${linkType}) ${destDir} -> ${srcDir}`);
  } else {
    copyDirClean(srcDir, destDir);
    console.log(`Copied ${srcDir} -> ${destDir}`);
  }
}

try {
  main();
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}
