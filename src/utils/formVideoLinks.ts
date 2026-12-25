import type { FormVideoPlatform } from '../types/gym';

/**
 * Form-reference video links (Phase 7). Pure helpers: validation, platform detection and
 * the link that opens a video in its own app. Nothing here fetches or scrapes a page.
 */

export const VIDEO_NAME_MAX_LENGTH = 80;
export const VIDEO_URL_MAX_LENGTH = 2048;

export const FORM_VIDEO_PLATFORMS: ReadonlyArray<{ value: FormVideoPlatform; label: string }> = [
  { value: 'YOUTUBE', label: 'YouTube' },
  { value: 'INSTAGRAM', label: 'Instagram' },
  { value: 'OTHER', label: 'Other' },
];

export function isFormVideoPlatform(value: unknown): value is FormVideoPlatform {
  return value === 'YOUTUBE' || value === 'INSTAGRAM' || value === 'OTHER';
}

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);
const YOUTU_BE_HOSTS = new Set(['youtu.be', 'www.youtu.be']);
const INSTAGRAM_HOSTS = new Set(['instagram.com', 'www.instagram.com', 'm.instagram.com']);
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export type ParsedVideoUrl =
  | { ok: true; url: string; detectedPlatform: FormVideoPlatform }
  | { ok: false; error: string };

/** Accepts only absolute http(s) URLs (no javascript:, data:, relative paths or spaces). */
export function parseVideoUrl(raw: string): ParsedVideoUrl {
  const text = raw.trim();
  if (!text) return { ok: false, error: 'Paste the video link.' };
  if (text.length > VIDEO_URL_MAX_LENGTH) return { ok: false, error: 'That link is too long.' };
  if (/\s/.test(text)) return { ok: false, error: 'A link can’t contain spaces.' };
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
  } catch {
    return { ok: false, error: 'That doesn’t look like a web link. It should start with https://' };
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return { ok: false, error: 'Only http:// and https:// links can be saved.' };
  if (!url.hostname.includes('.')) return { ok: false, error: 'That link is missing a website address.' };
  return { ok: true, url: url.toString(), detectedPlatform: detectPlatform(url) };
}

function detectPlatform(url: URL): FormVideoPlatform {
  const host = url.hostname.toLowerCase();
  if (YOUTUBE_HOSTS.has(host) || YOUTU_BE_HOSTS.has(host)) return 'YOUTUBE';
  if (INSTAGRAM_HOSTS.has(host)) return 'INSTAGRAM';
  return 'OTHER';
}

/** Platform guess for a typed URL, or null when it can't be parsed yet. */
export function detectVideoPlatform(raw: string): FormVideoPlatform | null {
  const parsed = parseVideoUrl(raw);
  return parsed.ok ? parsed.detectedPlatform : null;
}

/** YouTube video id from watch, youtu.be, shorts, embed and live links. */
export function youtubeVideoId(rawUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const segments = url.pathname.split('/').filter(Boolean);
  let candidate: string | null = null;
  if (YOUTU_BE_HOSTS.has(host)) candidate = segments[0] ?? null;
  else if (YOUTUBE_HOSTS.has(host)) {
    if (segments[0] === 'watch') candidate = url.searchParams.get('v');
    else if (['shorts', 'embed', 'live', 'v'].includes(segments[0] ?? '')) candidate = segments[1] ?? null;
  }
  return candidate && YOUTUBE_ID.test(candidate) ? candidate : null;
}

/**
 * The link a tap opens. The YouTube app knows its normal links but not the ones made for embedding,
 * so those become a normal one. Everything else stays as it was saved.
 */
export function videoLinkFor(rawUrl: string): string {
  const id = /\/(?:embed|v)\/|youtube-nocookie\.com/i.test(rawUrl) ? youtubeVideoId(rawUrl) : null;
  return id ? `https://www.youtube.com/watch?v=${id}` : rawUrl;
}

/** Shorts are filmed upright, so their picture already fills a phone. */
export function fillsUpright(rawUrl: string): boolean {
  return youtubeVideoId(rawUrl) !== null && /\/shorts\//i.test(rawUrl);
}

/** "youtube.com/watch?v=…" style label: host + path, without protocol or a trailing slash. */
export function readableUrl(rawUrl: string, maxLength = 48): string {
  let label = rawUrl;
  try {
    const url = new URL(rawUrl);
    label = `${url.hostname.replace(/^www\./, '')}${url.pathname === '/' ? '' : url.pathname}${url.search}`;
  } catch {
    // keep the raw text
  }
  label = label.replace(/\/$/, '');
  return label.length > maxLength ? `${label.slice(0, maxLength - 1)}…` : label;
}

export function validateVideoName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Give the video a name.';
  if (trimmed.length > VIDEO_NAME_MAX_LENGTH) return `Keep the name under ${VIDEO_NAME_MAX_LENGTH} characters.`;
  return null;
}
