import { exportLook, lookFromPhotoCode, PHOTO_RE } from './om3';
import { parseLook, type Look } from './pack';
import { decodeLookCode, encodeLookCode } from './sharecode';

export const OP_PREFIX = 'op1_';
const DEFAULT_LOOKLAB_URL = 'https://androidfanman.github.io/caduceus-om3/looklab/';
const DEFAULT_EP7_LOOKLAB_URL = 'https://cakelesscoder.github.io/caduceus-ep7/';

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

export interface RecipeCompatibility {
  om3: boolean;
  ep7: boolean;
  om3OnlyFeatures: string[];
  ep7OnlyReason?: string;
}

export function getRecipeCompatibility(look: Look): RecipeCompatibility {
  const om3OnlyFeatures: string[] = [];
  if (look.split) om3OnlyFeatures.push('Split Toning');
  if (look.rgb) om3OnlyFeatures.push('RGB Curves');
  if (look.mix) om3OnlyFeatures.push('Colour Mix');
  if (look.halation) om3OnlyFeatures.push('Halation');
  if (look.film_grain) om3OnlyFeatures.push('OM-3 Film Grain');
  if (look.film_wb) om3OnlyFeatures.push('Film WB Mode');
  if (look.tone_balance) om3OnlyFeatures.push('Tone Balance');
  if (look.border) om3OnlyFeatures.push('Border');

  const isMono = look.kind === 'mono';
  return {
    om3: !isMono,
    ep7: true,
    om3OnlyFeatures,
    ep7OnlyReason: isMono ? 'Monochrome looks are E-P7 only (OM-3 profiles are colour-only).' : undefined,
  };
}

export function encodeEp7Code(look: Look): { code: string; dropped: string[] } {
  const { om3OnlyFeatures } = getRecipeCompatibility(look);
  // Clamp E-P7 limits cleanly before encoding
  const safeLook: Look = {
    ...look,
    name: (look.name || 'Look').slice(0, 12),
    tone: {
      highlights: Math.max(-7, Math.min(7, look.tone.highlights)),
      shadows: Math.max(-7, Math.min(7, look.tone.shadows)),
      midtones: Math.max(-7, Math.min(7, look.tone.midtones)),
      blacks: Math.max(-5, Math.min(5, look.tone.blacks)),
      whites: Math.max(-5, Math.min(5, look.tone.whites)),
    },
    wb: look.wb
      ? {
          a_b: Math.max(-7, Math.min(7, look.wb.a_b)),
          g_m: Math.max(-7, Math.min(7, look.wb.g_m)),
        }
      : null,
  };
  return {
    code: encodeLookCode(safeLook, true),
    dropped: om3OnlyFeatures,
  };
}

/**
 * Accepts an OM-3 op1_… code/URL, an E-P7 share code/URL, or an om3.1./om3.2. camera photo code,
 * returning both the parsed Look and a canonical op1_… string.
 */
export async function normalizeRecipeInput(
  input: string
): Promise<{ code: string; look: Look; source: 'om3' | 'ep7' | 'photo' }> {
  const trimmed = input.trim();
  if (isOp1Code(trimmed)) {
    const token = extractOp1Token(trimmed);
    const look = await decodeOp1(token);
    return { code: token, look, source: 'om3' };
  }
  if (PHOTO_RE.test(trimmed)) {
    const look = lookFromPhotoCode(trimmed);
    const code = await encodeOp1(look);
    return { code, look, source: 'photo' };
  }

  // Try E-P7 Crockford base32 share code (or URL ending with #<code>)
  try {
    const candidate = trimmed.includes('#') ? trimmed.replace(/^.*#/, '') : trimmed;
    const look = decodeLookCode(candidate);
    const code = await encodeOp1(look);
    return { code, look, source: 'ep7' };
  } catch {
    // Fall through to unified error message
  }

  throw new Error(
    'Please paste a valid OM-3 LookLab link (…#op1_…), an E-P7 share code/link, or an om3.1./om3.2. photo code.'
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

export function getEp7LookLabUrl(ep7Code: string): string {
  const base = (import.meta.env.VITE_EP7_LOOKLAB_URL || DEFAULT_EP7_LOOKLAB_URL).replace(/\/+$/, '/');
  const compact = ep7Code.replace(/[\s-]+/g, '');
  return `${base}#${compact}`;
}
