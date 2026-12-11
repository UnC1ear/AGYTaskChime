import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SOUND_THEMES, getConfigPath, getDefaultSoundPath, getPluginRoot } from './paths.mjs';

export const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  minDurationSeconds: 10,
  requireFullyIdle: true,
  desktopNotification: false,
  cooldownMs: 1500,
  theme: 'default',
  events: {
    complete: true,
    error: true,
    question: true,
  },
  bypassDurationForEvents: [],
  sounds: {
    complete: 'default',
    error: 'default',
    question: 'default',
  },
  mutedConversations: [],
});

/**
 * Atomically writes JSON to disk, falling back to direct write if rename fails on Windows.
 */
export function writeJsonAtomic(filePath, data) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const content = `${JSON.stringify(data, null, 2)}\n`;
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;

  try {
    fs.writeFileSync(tmpPath, content, 'utf8');
    try {
      fs.renameSync(tmpPath, filePath);
    } catch {
      fs.writeFileSync(filePath, content, 'utf8');
    }
  } finally {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup failures
    }
  }
}

function normalizeTheme(rawTheme) {
  const candidate = typeof rawTheme === 'string' ? rawTheme.trim().toLowerCase() : '';
  return SOUND_THEMES.includes(candidate) ? candidate : DEFAULT_CONFIG.theme;
}

function mergeConfig(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const minDur = Number(obj.minDurationSeconds);
  const cooldown = Number(obj.cooldownMs);

  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_CONFIG.enabled,
    minDurationSeconds: Number.isFinite(minDur) && minDur >= 0 ? minDur : DEFAULT_CONFIG.minDurationSeconds,
    requireFullyIdle: typeof obj.requireFullyIdle === 'boolean' ? obj.requireFullyIdle : DEFAULT_CONFIG.requireFullyIdle,
    desktopNotification:
      typeof obj.desktopNotification === 'boolean' ? obj.desktopNotification : DEFAULT_CONFIG.desktopNotification,
    cooldownMs: Number.isFinite(cooldown) && cooldown >= 0 ? cooldown : DEFAULT_CONFIG.cooldownMs,
    theme: normalizeTheme(obj.theme),
    events: {
      complete: typeof obj.events?.complete === 'boolean' ? obj.events.complete : DEFAULT_CONFIG.events.complete,
      error: typeof obj.events?.error === 'boolean' ? obj.events.error : DEFAULT_CONFIG.events.error,
      question: typeof obj.events?.question === 'boolean' ? obj.events.question : DEFAULT_CONFIG.events.question,
    },
    bypassDurationForEvents: Array.isArray(obj.bypassDurationForEvents)
      ? obj.bypassDurationForEvents.filter((item) => typeof item === 'string')
      : [],
    sounds: {
      complete: typeof obj.sounds?.complete === 'string' ? obj.sounds.complete : DEFAULT_CONFIG.sounds.complete,
      error: typeof obj.sounds?.error === 'string' ? obj.sounds.error : DEFAULT_CONFIG.sounds.error,
      question: typeof obj.sounds?.question === 'string' ? obj.sounds.question : DEFAULT_CONFIG.sounds.question,
    },
    mutedConversations: Array.isArray(obj.mutedConversations)
      ? [...new Set(obj.mutedConversations.filter((id) => typeof id === 'string' && id.trim().length > 0))]
      : [],
  };
}

/**
 * Loads config.json merged with DEFAULT_CONFIG; falls back cleanly on missing or invalid JSON.
 * @param {string} [configPath]
 */
export function loadConfig(configPath = getConfigPath()) {
  try {
    if (!fs.existsSync(configPath)) {
      return mergeConfig(null);
    }
    const rawText = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(rawText);
    return mergeConfig(parsed);
  } catch {
    return mergeConfig(null);
  }
}

/**
 * Normalizes and persists config.json atomically.
 * @param {object} config
 * @param {string} [configPath]
 */
export function saveConfig(config, configPath = getConfigPath()) {
  const normalized = mergeConfig(config);
  writeJsonAtomic(configPath, normalized);
  return normalized;
}

/**
 * Resolves a configured sound specifier ("default", "off"/"none", ~/..., relative, or absolute path).
 * Returns null if muted or missing on disk.
 * @param {'complete'|'error'|'question'} eventKind
 * @param {object} config
 * @param {string} [pluginRoot]
 * @returns {string|null}
 */
export function resolveSoundPath(eventKind, config, pluginRoot = getPluginRoot()) {
  const spec = (config?.sounds?.[eventKind] ?? 'default').trim();
  if (spec === 'off' || spec === 'none') {
    return null;
  }

  if (!spec || spec === 'default') {
    const theme = normalizeTheme(config?.theme);
    return (
      existingOrNull(getDefaultSoundPath(eventKind, pluginRoot, theme)) ??
      existingOrNull(getDefaultSoundPath(eventKind, pluginRoot, 'default'))
    );
  }

  let candidate = spec;
  if (candidate.startsWith('~/') || candidate.startsWith('~\\')) {
    candidate = path.join(os.homedir(), candidate.slice(2));
  } else if (!path.isAbsolute(candidate)) {
    candidate = path.resolve(pluginRoot, candidate);
  }

  return existingOrNull(candidate);
}

function existingOrNull(filePath) {
  try {
    return fs.existsSync(filePath) && fs.statSync(filePath).isFile() ? filePath : null;
  } catch {
    return null;
  }
}
