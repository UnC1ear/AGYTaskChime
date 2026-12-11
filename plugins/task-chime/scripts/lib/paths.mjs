import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LIB_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PLUGIN_ROOT = path.resolve(LIB_DIR, '..', '..');

/**
 * Returns the root directory of the task-chime plugin.
 */
export function getPluginRoot() {
  const envRoot = process.env.PLUGIN_ROOT?.trim();
  return envRoot ? path.resolve(envRoot) : DEFAULT_PLUGIN_ROOT;
}

/**
 * Returns the persistent data directory for config.json and state.json.
 */
export function getDataDir() {
  const envData = process.env.PLUGIN_DATA?.trim();
  if (envData) {
    return path.resolve(envData);
  }
  return path.join(os.homedir(), '.gemini', 'config', 'plugin-data', 'task-chime');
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
