import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LIB_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PLUGIN_ROOT = path.resolve(LIB_DIR, '..', '..');

/**
 * Normalizes a filesystem path or file:// URI into a resolved OS path.
 */
export function normalizeFsPath(raw) {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return '';
  if (trimmed.startsWith('file://')) {
    try {
      return path.resolve(fileURLToPath(trimmed));
    } catch {
      return '';
    }
  }
  return path.resolve(trimmed);
}

/**
 * Returns the root directory of the task-chime plugin.
 */
export function getPluginRoot() {
  const candidate = normalizeFsPath(process.env.PLUGIN_ROOT);
  if (candidate && fs.existsSync(path.join(candidate, 'assets', 'sounds'))) {
    return candidate;
  }
  return DEFAULT_PLUGIN_ROOT;
}

/**
 * Returns the persistent data directory for config.json and state.json.
 */
export function getDataDir() {
  const candidate = normalizeFsPath(process.env.PLUGIN_DATA);
  if (candidate) {
    return candidate;
  }
  return path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', 'task-chime');
}

export function getConfigPath(dataDir = getDataDir()) {
  return path.join(dataDir, 'config.json');
}

export function getStatePath(dataDir = getDataDir()) {
  return path.join(dataDir, 'state.json');
}

export function getDefaultSoundPath(eventKind, pluginRoot = getPluginRoot()) {
  return path.join(pluginRoot, 'assets', 'sounds', `${eventKind}.wav`);
}
