import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SAMPLE_RATE = 44100;
const PEAK_GAIN = 0.5; // ~ -6 dBFS

export const SOUND_THEMES = Object.freeze(['default', 'minimal', 'zen', 'retro']);

/**
 * Synthesizes a sequence of notes with gentle attack, exponential decay, and configurable harmonics.
 */
function synthesizeSequence(notes, totalDurationSec) {
  const numSamples = Math.floor(SAMPLE_RATE * totalDurationSec);
  const buffer = new Float32Array(numSamples);

  for (const note of notes) {
    const startSample = Math.floor(note.start * SAMPLE_RATE);
    const noteSamples = Math.floor(note.duration * SAMPLE_RATE);
    const attackSec = note.attackSec ?? 0.012;
    const attackSamples = Math.max(1, Math.floor(attackSec * SAMPLE_RATE));
    const harmonics = note.harmonics ?? [0.78, 0.16, 0.06];

    for (let i = 0; i < noteSamples; i++) {
      const idx = startSample + i;
      if (idx >= numSamples) break;

      const t = i / SAMPLE_RATE;
      const attack = i < attackSamples ? i / attackSamples : 1;
      const decay = Math.exp(-note.decay * t);
      const env = attack * decay * (note.gain ?? 1);

      const phase = 2 * Math.PI * note.freq * t;
      let sample = 0;
      for (let h = 0; h < harmonics.length; h++) {
        const weight = harmonics[h];
        if (weight) {
          sample += Math.sin(phase * (h + 1)) * weight;
        }
      }

      buffer[idx] += sample * env;
    }
  }

  let maxAbs = 0;
  for (let i = 0; i < numSamples; i++) {
    const abs = Math.abs(buffer[i]);
    if (abs > maxAbs) maxAbs = abs;
  }

  if (maxAbs > 0) {
    const scale = PEAK_GAIN / maxAbs;
    for (let i = 0; i < numSamples; i++) {
      buffer[i] *= scale;
    }
  }

  return buffer;
}

/**
 * Encodes mono Float32 samples into a 16-bit PCM RIFF/WAVE Buffer.
 */
function encodeWavMono16(samples, sampleRate = SAMPLE_RATE) {
  const dataSize = samples.length * 2;
  const wav = Buffer.allocUnsafe(44 + dataSize);

  wav.write('RIFF', 0, 'ascii');
  wav.writeUInt32LE(36 + dataSize, 4);
  wav.write('WAVE', 8, 'ascii');
  wav.write('fmt ', 12, 'ascii');
  wav.writeUInt32LE(16, 16); // PCM chunk size
  wav.writeUInt16LE(1, 20);  // PCM format
  wav.writeUInt16LE(1, 22);  // Mono
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28); // Byte rate
  wav.writeUInt16LE(2, 32);  // Block align
  wav.writeUInt16LE(16, 34); // Bits per sample
  wav.write('data', 36, 'ascii');
  wav.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    wav.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  return wav;
}

function buildThemeDefinitions() {
  return {
    default: {
      // Warm ascending triad bell: C5 -> E5 -> G5 (~0.65s)
      'complete.wav': synthesizeSequence(
        [
          { freq: 523.25, start: 0.0, duration: 0.35, decay: 7.5, gain: 0.9 },
          { freq: 659.25, start: 0.11, duration: 0.38, decay: 7.0, gain: 0.95 },
          { freq: 783.99, start: 0.22, duration: 0.43, decay: 6.0, gain: 1.0 },
        ],
        0.65,
      ),
      // Gentle two-note inquisitive chime: D5 -> A5 (~0.45s)
      'question.wav': synthesizeSequence(
        [
          { freq: 587.33, start: 0.0, duration: 0.26, decay: 8.5, gain: 0.9 },
          { freq: 880.0, start: 0.13, duration: 0.32, decay: 7.5, gain: 1.0 },
        ],
        0.45,
      ),
      // Soft muted descending alert: E4 -> C4 (~0.55s)
      'error.wav': synthesizeSequence(
        [
          { freq: 329.63, start: 0.0, duration: 0.28, decay: 6.5, gain: 0.95 },
          { freq: 261.63, start: 0.16, duration: 0.39, decay: 5.5, gain: 1.0 },
        ],
        0.55,
      ),
    },
    minimal: {
      // Short, crisp percussive double ping: A5 -> E6 (~0.32s)
      'complete.wav': synthesizeSequence(
        [
          { freq: 880.0, start: 0.0, duration: 0.16, decay: 18.0, gain: 0.85, attackSec: 0.004, harmonics: [0.92, 0.08] },
          { freq: 1318.51, start: 0.09, duration: 0.22, decay: 15.0, gain: 1.0, attackSec: 0.004, harmonics: [0.92, 0.08] },
        ],
        0.32,
      ),
      // Crisp single tap: G5 (~0.25s)
      'question.wav': synthesizeSequence(
        [
          { freq: 783.99, start: 0.0, duration: 0.25, decay: 16.0, gain: 1.0, attackSec: 0.004, harmonics: [0.9, 0.1] },
        ],
        0.25,
      ),
      // Muted low double tick: C4 -> A3 (~0.36s)
      'error.wav': synthesizeSequence(
        [
          { freq: 261.63, start: 0.0, duration: 0.16, decay: 15.0, gain: 0.9, attackSec: 0.005, harmonics: [0.85, 0.15] },
          { freq: 220.0, start: 0.12, duration: 0.24, decay: 12.0, gain: 1.0, attackSec: 0.005, harmonics: [0.85, 0.15] },
        ],
        0.36,
      ),
    },
    zen: {
      // Soft singing-bowl fifths: C4 -> G4 -> D5 (~0.85s)
      'complete.wav': synthesizeSequence(
        [
          { freq: 261.63, start: 0.0, duration: 0.8, decay: 4.0, gain: 0.85, attackSec: 0.04, harmonics: [0.82, 0.12, 0.04, 0.02] },
          { freq: 392.0, start: 0.14, duration: 0.7, decay: 4.5, gain: 0.9, attackSec: 0.04, harmonics: [0.82, 0.12, 0.04, 0.02] },
          { freq: 587.33, start: 0.28, duration: 0.56, decay: 4.8, gain: 0.95, attackSec: 0.035, harmonics: [0.85, 0.1, 0.05] },
        ],
        0.85,
      ),
      // Warm resonant bowl interval: E4 -> B4 (~0.68s)
      'question.wav': synthesizeSequence(
        [
          { freq: 329.63, start: 0.0, duration: 0.52, decay: 4.8, gain: 0.85, attackSec: 0.035, harmonics: [0.84, 0.12, 0.04] },
          { freq: 493.88, start: 0.18, duration: 0.5, decay: 5.0, gain: 1.0, attackSec: 0.035, harmonics: [0.86, 0.1, 0.04] },
        ],
        0.68,
      ),
      // Deep calm minor drop: D4 -> A3 (~0.75s)
      'error.wav': synthesizeSequence(
        [
          { freq: 293.66, start: 0.0, duration: 0.45, decay: 4.5, gain: 0.9, attackSec: 0.03, harmonics: [0.8, 0.14, 0.06] },
          { freq: 220.0, start: 0.2, duration: 0.55, decay: 3.8, gain: 1.0, attackSec: 0.03, harmonics: [0.8, 0.14, 0.06] },
        ],
        0.75,
      ),
    },
    retro: {
      // Filtered 8-bit chiptune ascending arpeggio: C5 -> E5 -> G5 -> C6 (~0.48s)
      'complete.wav': synthesizeSequence(
        [
          { freq: 523.25, start: 0.0, duration: 0.1, decay: 10.0, gain: 0.85, attackSec: 0.003, harmonics: [0.68, 0, 0.22, 0, 0.1] },
          { freq: 659.25, start: 0.09, duration: 0.1, decay: 10.0, gain: 0.9, attackSec: 0.003, harmonics: [0.68, 0, 0.22, 0, 0.1] },
          { freq: 783.99, start: 0.18, duration: 0.1, decay: 10.0, gain: 0.95, attackSec: 0.003, harmonics: [0.68, 0, 0.22, 0, 0.1] },
          { freq: 1046.5, start: 0.27, duration: 0.21, decay: 8.5, gain: 1.0, attackSec: 0.003, harmonics: [0.68, 0, 0.22, 0, 0.1] },
        ],
        0.48,
      ),
      // Playful coin-like upward hop: B4 -> E5 (~0.36s)
      'question.wav': synthesizeSequence(
        [
          { freq: 493.88, start: 0.0, duration: 0.11, decay: 11.0, gain: 0.9, attackSec: 0.003, harmonics: [0.68, 0, 0.22, 0, 0.1] },
          { freq: 659.25, start: 0.1, duration: 0.26, decay: 9.0, gain: 1.0, attackSec: 0.003, harmonics: [0.68, 0, 0.22, 0, 0.1] },
        ],
        0.36,
      ),
      // Retro descending 3-step alert: G4 -> E4 -> C4 (~0.42s)
      'error.wav': synthesizeSequence(
        [
          { freq: 392.0, start: 0.0, duration: 0.12, decay: 10.0, gain: 0.9, attackSec: 0.003, harmonics: [0.65, 0, 0.24, 0, 0.11] },
          { freq: 329.63, start: 0.12, duration: 0.12, decay: 10.0, gain: 0.95, attackSec: 0.003, harmonics: [0.65, 0, 0.24, 0, 0.11] },
          { freq: 261.63, start: 0.24, duration: 0.18, decay: 8.0, gain: 1.0, attackSec: 0.003, harmonics: [0.65, 0, 0.24, 0, 0.11] },
        ],
        0.42,
      ),
    },
  };
}

export function generateAllSounds(outputDir) {
  fs.mkdirSync(outputDir, { recursive: true });
  const themes = buildThemeDefinitions();

  for (const [theme, defs] of Object.entries(themes)) {
    const targetDir = theme === 'default' ? outputDir : path.join(outputDir, 'themes', theme);
    fs.mkdirSync(targetDir, { recursive: true });
    for (const [filename, samples] of Object.entries(defs)) {
      const wav = encodeWavMono16(samples);
      fs.writeFileSync(path.join(targetDir, filename), wav);
    }
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const soundsDir = path.resolve(scriptDir, '..', 'assets', 'sounds');
  generateAllSounds(soundsDir);
  console.log(`Generated chimes in ${soundsDir}`);
}
