import { exportLook, lookFromPhotoCode, PHOTO_RE } from './om3';
import { parseLook, type Look } from './pack';

export const OP_PREFIX = 'op1_';
const DEFAULT_LOOKLAB_URL = 'https://androidfanman.github.io/caduceus-om3/looklab/';

async function zpipe(
  data: Uint8Array,
  stream: CompressionStream | DecompressionStream
): Promise<Uint8Array> {
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

function toB64u(b: Uint8Array): string {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64u(s: string): Uint8Array {
  const padded = s.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

export function isOp1Code(input: string): boolean {
  return new RegExp(`(^|#)\\s*${OP_PREFIX}`).test(input.trim());
}

export function extractOp1Token(input: string): string {
  const trimmed = input.trim();
  const afterHash = trimmed.includes('#') ? trimmed.replace(/^.*#/, '') : trimmed;
  return afterHash.replace(/\s+/g, '');
}

export async function encodeOp1(look: Look): Promise<string> {
  const payload = JSON.stringify(exportLook(look));
  const compressed = await zpipe(new TextEncoder().encode(payload), new CompressionStream('deflate'));
  return OP_PREFIX + toB64u(compressed);
}

export async function decodeOp1(input: string): Promise<Look> {
  const token = extractOp1Token(input);
  if (!token.startsWith(OP_PREFIX)) {
    throw new Error('Expected an op1_… LookLab recipe link or code.');
  }
  try {
    const raw = await zpipe(
      fromB64u(token.slice(OP_PREFIX.length)),
      new DecompressionStream('deflate')
    );
    const json = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
    return parseLook(json, 'look');
  } catch {
    throw new Error('This op1_… recipe link is damaged or incomplete. Please copy it again.');
  }
}

/**
 * Accepts an op1_… code/URL or an om3.1./om3.2. camera photo code,
 * returning both the parsed Look and a canonical op1_… string.
 */
export async function normalizeRecipeInput(input: string): Promise<{ code: string; look: Look }> {
  const trimmed = input.trim();
  if (isOp1Code(trimmed)) {
    const token = extractOp1Token(trimmed);
    const look = await decodeOp1(token);
    return { code: token, look };
  }
  if (PHOTO_RE.test(trimmed)) {
    const look = lookFromPhotoCode(trimmed);
    const code = await encodeOp1(look);
    return { code, look };
  }
  throw new Error(
    'Please paste a valid LookLab recipe link (…#op1_…), an op1_… code, or an om3.1./om3.2. photo code.'
  );
}

/**
 * Extracts an embedded Caduceus om3.1./om3.2. recipe from a JPEG's EXIF/header bytes
 * entirely in the browser. Only reads the first 256 KB; the image is discarded immediately.
 */
export async function extractRecipeFromJpeg(file: File): Promise<{ code: string; look: Look }> {
  const slice = file.slice(0, 262144);
  const bytes = new Uint8Array(await slice.arrayBuffer());
  if (bytes.length < 2 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error('This file is not a valid JPEG image.');
  }
  const txt = new TextDecoder('latin1').decode(bytes);
  const match = /Caduceus [^\0]*?om3\.1\.[A-Za-z0-9_-]{43}/.exec(txt) ?? PHOTO_RE.exec(txt);
  if (!match) {
    throw new Error(
      'No Caduceus film recipe found in this JPEG EXIF data (photo may have been taken without a film or stripped of EXIF).'
    );
  }
  const film = match[0].startsWith('om3.2.')
    ? /FILM \d+ [\x20-\x7e]{1,16}(?=\0)/.exec(txt)?.[0]
    : null;
  const rawCode = film ? `${film} ${match[0]}` : match[0];
  const look = lookFromPhotoCode(rawCode);
  const code = await encodeOp1(look);
  return { code, look };
}

export function getLookLabUrl(op1Code: string): string {
  const base = (import.meta.env.VITE_LOOKLAB_URL || DEFAULT_LOOKLAB_URL).replace(/\/+$/, '/');
  const token = extractOp1Token(op1Code);
  return `${base}?camera=om3#${token}`;
}
