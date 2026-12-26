/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface SubtitleTrack {
  id: string;
  label: string;
  language: string;
  src: string;
  isDefault?: boolean;
  isLocal?: boolean;
}

export interface SubtitleCue {
  id: string;
  start: number;
  end: number;
  text: string;
}

function parseTimestamp(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  const parts = cleaned.split(':');
  if (parts.length === 3) {
    const hours = Number.parseInt(parts[0], 10);
    const mins = Number.parseInt(parts[1], 10);
    const secs = Number.parseFloat(parts[2]);
    if (Number.isFinite(hours) && Number.isFinite(mins) && Number.isFinite(secs)) {
      return hours * 3600 + mins * 60 + secs;
    }
  } else if (parts.length === 2) {
    const mins = Number.parseInt(parts[0], 10);
    const secs = Number.parseFloat(parts[1]);
    if (Number.isFinite(mins) && Number.isFinite(secs)) {
      return mins * 60 + secs;
    }
  }
  return null;
}

/**
 * Strips basic WebVTT formatting tags (e.g. <c>, <i>, <00:00:01.000>) so cues
 * render safely as plain text without innerHTML / dangerouslySetInnerHTML.
 */
function stripCueMarkup(input: string): string {
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

/**
 * Parses a WebVTT (.vtt) string into sorted timed SubtitleCue entries.
 */
export function parseWebVtt(vttContent: string): SubtitleCue[] {
  const normalized = vttContent
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];

  for (let i = 0; i < blocks.length; i++) {
    const rawBlock = blocks[i].trim();
    if (!rawBlock) continue;
    if (
      rawBlock.startsWith('WEBVTT') ||
      rawBlock.startsWith('NOTE') ||
      rawBlock.startsWith('STYLE') ||
      rawBlock.startsWith('REGION')
    ) {
      continue;
    }

    const lines = rawBlock.split('\n');
    const timingLineIdx = lines.findIndex((line) => line.includes('-->'));
    if (timingLineIdx === -1) continue;

    const timingLine = lines[timingLineIdx].trim();
    const arrowParts = timingLine.split('-->');
    if (arrowParts.length < 2) continue;

    const start = parseTimestamp(arrowParts[0]);
    const endRaw = arrowParts[1].trim().split(/\s+/)[0];
    const end = parseTimestamp(endRaw);
    if (start === null || end === null || end <= start) continue;

    const textLines = lines
      .slice(timingLineIdx + 1)
      .map((line) => stripCueMarkup(line))
      .filter(Boolean);

    if (textLines.length === 0) continue;

    const explicitId = timingLineIdx > 0 ? lines[timingLineIdx - 1].trim() : '';
    cues.push({
      id: explicitId || `cue-${i}-${start}`,
      start,
      end,
      text: textLines.join('\n'),
    });
  }

  return cues.sort((a, b) => a.start - b.start);
}

/**
 * Returns the active cue text(s) for the current video playback timestamp.
 */
export function findActiveCueText(cues: SubtitleCue[], currentTime: number): string {
  if (!cues.length || !Number.isFinite(currentTime)) return '';
  const active: string[] = [];
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    if (currentTime >= cue.start && currentTime <= cue.end) {
      active.push(cue.text);
    }
  }
  return active.join('\n');
}
