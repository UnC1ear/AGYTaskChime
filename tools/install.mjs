import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const RUNTIME_ENTRIES = Object.freeze([
  'plugin.json',
  'hooks.json',
  'assets',
  'scripts',
  'README.md',
  'README_ZH.md',
  'LICENSE',
]);

function getGlobalPluginsDir() {
  const override = process.env.AGY_PLUGINS_DIR?.trim();
  if (override) {
    return path.resolve(override);
  }
  return path.join(os.homedir(), '.gemini', 'config', 'plugins');
}

export function readPluginName(repoRoot = REPO_ROOT) {
  const manifestPath = path.join(repoRoot, 'plugin.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Missing plugin.json at repository root: ${repoRoot}`);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const name = typeof manifest?.name === 'string' ? manifest.name.trim() : '';
  return name || 'task-chime';
}

function usage() {
  console.log(`Usage:
  node tools/install.mjs [--copy | --link | --uninstall | --stage <dir>]

Options:
  --copy         Copy runtime plugin files into ~/.gemini/config/plugins/task-chime (default)
  --link         Create a symlink / Windows directory junction to the repository root
  --uninstall    Remove ~/.gemini/config/plugins/task-chime (preserves plugin_data)
  --stage <dir>  Stage a clean runtime bundle into <dir>/task-chime for release packaging
  -h, --help     Show this help message`);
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

export function copyRuntimeEntries(srcRoot, destRoot) {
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

function parseCliArgs(args) {
  let mode = null;
  let stageDir = '';

  const setMode = (next) => {
    if (mode && mode !== next) {
      throw new Error(`Conflicting options: --${mode} --${next}. Specify only one mode.`);
    }
    mode = next;
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--copy' || arg === '--link' || arg === '--uninstall') {
      setMode(arg.slice(2));
    } else if (arg === '--stage') {
      setMode('stage');
      const next = args[i + 1];
      if (!next || next.startsWith('-')) {
        throw new Error('Missing directory argument for --stage <dir>.');
      }
      stageDir = next;
      i += 1;
    } else if (arg.startsWith('--stage=')) {
      setMode('stage');
      stageDir = arg.slice('--stage='.length);
      if (!stageDir) {
        throw new Error('Missing directory argument for --stage=<dir>.');
      }
    } else if (arg !== '--help' && arg !== '-h') {
      throw new Error(`Unrecognized argument(s): ${arg}. Run "node tools/install.mjs --help" for usage.`);
    }
  }

  return { mode: mode ?? 'copy', stageDir };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    usage();
    return;
  }

  const { mode, stageDir } = parseCliArgs(args);
  const pluginName = readPluginName();

  if (mode === 'stage') {
    const targetParent = path.resolve(stageDir);
    const stagedDest = path.join(targetParent, pluginName);
    fs.mkdirSync(targetParent, { recursive: true });
    removeTarget(stagedDest);
    copyRuntimeEntries(REPO_ROOT, stagedDest);
    console.log(`Staged runtime bundle ${REPO_ROOT} -> ${stagedDest}`);
    return;
  }

  const globalPluginsDir = getGlobalPluginsDir();
  const destDir = path.join(globalPluginsDir, pluginName);

  if (mode === 'uninstall') {
    if (!fs.existsSync(destDir)) {
      console.log(`Not installed: ${destDir}`);
      return;
    }
    removeTarget(destDir);
    console.log(`Removed ${destDir}`);
    return;
  }

  fs.mkdirSync(globalPluginsDir, { recursive: true });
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

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    main();
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}
