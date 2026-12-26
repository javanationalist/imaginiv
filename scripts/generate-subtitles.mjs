#!/usr/bin/env node
/**
 * Real WebVTT Subtitle Generation Pipeline (CLI) for Imaginiv Portfolio Videos.
 *
 * Extracts a compact 16 kHz mono MP3 audio track using local ffmpeg (so large 1080p
 * MP4 files easily stay under API size limits), sends the real audio track to OpenAI
 * Whisper (/v1/audio/transcriptions with response_format=vtt and automatic language
 * detection), and writes a genuine, time-synced WebVTT (.vtt) file.
 *
 * Usage:
 *   OPENAI_API_KEY=<key> node scripts/generate-subtitles.mjs \
 *     --input "https://yjrdbggomigcotijziqf.supabase.co/storage/v1/object/public/portfolio/video/output%20002.mp4" \
 *     --output "public/subtitles/coffee-storytelling.vtt"
 *
 * Optional flags:
 *   --language <code>   ISO-639-1 language code (e.g. "id" or "en"). Omit for auto-detection.
 *
 * Never invents or hardcodes fake captions. Exits with clear diagnostics if
 * OPENAI_API_KEY is missing, ffmpeg is unavailable, or the source URL is inaccessible.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

const execFileAsync = promisify(execFile);

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const val = argv[i + 1];
      if (!val || val.startsWith('--')) {
        args[key] = 'true';
      } else {
        args[key] = val;
        i++;
      }
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const input = args.input;
  const output = args.output || 'public/subtitles/coffee-storytelling.vtt';
  const language = args.language || '';
  const apiKey = process.env.OPENAI_API_KEY;

  if (!input) {
    console.error('Error: --input <video-url-or-local-file> is required.');
    process.exit(1);
  }

  if (!apiKey) {
    console.error(
      'Error: OPENAI_API_KEY environment variable is missing.\n' +
        'Set OPENAI_API_KEY securely in your shell or CI secret before running this script.\n' +
        'No placeholder or fabricated subtitle file was written.'
    );
    process.exit(2);
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'imaginiv-stt-'));
  const audioPath = path.join(tempDir, 'audio.mp3');

  try {
    // 1. If input is HTTP(S), verify accessibility first
    if (/^https?:\/\//i.test(input)) {
      const probe = await fetch(input, {
        method: 'GET',
        headers: { Range: 'bytes=0-1' },
      });
      if (!probe.ok) {
        const body = await probe.text();
        throw new Error(
          `Source video inaccessible (HTTP ${probe.status} ${probe.statusText}): ${body.slice(0, 300)}`
        );
      }
    }

    // 2. Extract lightweight 16 kHz mono MP3 audio track via ffmpeg
    console.log('Extracting audio track with ffmpeg...');
    await execFileAsync('ffmpeg', [
      '-y',
      '-i',
      input,
      '-vn',
      '-ac',
      '1',
      '-ar',
      '16000',
      '-b:a',
      '48k',
      audioPath,
    ]);

    const audioBuffer = await fs.readFile(audioPath);
    console.log(`Audio extracted (${(audioBuffer.byteLength / 1024).toFixed(1)} KB). Sending to Whisper...`);

    if (audioBuffer.byteLength > 25 * 1024 * 1024) {
      throw new Error('Extracted audio exceeds OpenAI 25 MB upload limit. Split the audio into chunks.');
    }

    // 3. Request real WebVTT transcription with auto language detection
    const formData = new FormData();
    formData.append('file', new Blob([audioBuffer], { type: 'audio/mpeg' }), 'audio.mp3');
    formData.append('model', 'whisper-1');
    formData.append('response_format', 'vtt');
    if (language) {
      formData.append('language', language);
    }

    const sttRes = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: formData,
    });

    if (!sttRes.ok) {
      const errText = await sttRes.text();
      throw new Error(`Whisper API error (HTTP ${sttRes.status}): ${errText.slice(0, 500)}`);
    }

    const vttText = await sttRes.text();
    if (!vttText.trim().startsWith('WEBVTT')) {
      throw new Error('Provider returned invalid WebVTT output.');
    }

    await fs.mkdir(path.dirname(output), { recursive: true });
    await fs.writeFile(output, vttText, 'utf-8');
    console.log(`Saved genuine WebVTT subtitles to ${output} (${Buffer.byteLength(vttText)} bytes).`);
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((err) => {
  console.error('Subtitle generation failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
