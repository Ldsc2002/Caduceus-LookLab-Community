import {
  BANK_SCHEMA,
  bankMinFw,
  COLORS,
  emptyBank,
  exportLook,
  FW_NAME,
  lookFromPhotoCode,
  PER,
  PHOTO_RE,
} from './om3';
import { PACK_SCHEMA, parseLook, type Look, type Pack } from './pack';
import { OM3_CAL } from './preview';
import { decodeLookCode, encodeLookCode, encodePackCode } from './sharecode';

export const OB_PREFIX = 'ob1_';

const EP7_GAIN_POS = [240, 240, 240, 256, 369, 328, 382, 382, 300, 615, 400, 656];
const EP7_GAIN_NEG = [385, 385, 395, 493, 513, 395, 385, 385, 395, 395, 395, 395];
const EP7_HUE_DEG = 5.5;
const EP7_WB_STEP = 0.015;
const L_LUT = [-300, -250, -200, -150, -100, -50, -25, 0, 25, 50, 100, 150, 200, 250, 300];

const clampInt = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(v)));

/**
 * Converts an OM-3 Look into the closest matching E-P7 Look by remapping
 * OM3_CAL hue/sat/light/WB calibration, halation, and grain onto E-P7's scale.
 */
export function toEp7Look(look: Look): Look {
  if (look.kind === 'mono') return look;

  const hue = look.hue.map((v, k) => {
    if (v === 0) return 0;
    const deg = -v * (v <= 0 ? OM3_CAL.hueDown[k] : OM3_CAL.hueUp[k]);
    return clampInt(deg / EP7_HUE_DEG, -7, 7);
  });

  const sat = look.sat.map((s, k) => {
    if (s === 0) return 0;
    const om3Val = s * (s >= 0 ? OM3_CAL.gainPos[k] : OM3_CAL.gainNeg[k]);
    const ep7Gain = om3Val >= 0 ? EP7_GAIN_POS[k] : EP7_GAIN_NEG[k];
    return clampInt(om3Val / ep7Gain, -5, 5);
  });

  const light = look.light.map((l) => {
    if (l === 0) return 0;
    const target = L_LUT[clampInt(l, -7, 7) + 7] * OM3_CAL.light;
    let bestIdx = 7;
    let bestDiff = Infinity;
    for (let i = 0; i < L_LUT.length; i++) {
      const diff = Math.abs(L_LUT[i] - target);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    return bestIdx - 7;
  });

  let wb = look.wb;
  if (look.wb && (look.wb.a_b !== 0 || look.wb.g_m !== 0)) {
    const ab = look.wb.a_b;
    const gm = look.wb.g_m;
    const gr = 1 + OM3_CAL.wbAB[0] * ab + OM3_CAL.wbGM[0] * gm;
    const gg = 1 + OM3_CAL.wbAB[1] * ab + OM3_CAL.wbGM[1] * gm;
    const gb = 1 + OM3_CAL.wbAB[2] * ab + OM3_CAL.wbGM[2] * gm;
    wb = {
      a_b: clampInt((gr - gb) / (2 * EP7_WB_STEP), -7, 7),
      g_m: clampInt((gg - 1) / EP7_WB_STEP, -7, 7),
    };
  }

  // Map OM-3 halation to E-P7 red halation effect if no other effect is set
  const effect =
    look.effect ??
    (look.halation && look.halation > 0
      ? { type: 'halation' as const, strength: clampInt(look.halation, 1, 5), tint: 'red' as const }
      : null);

  // Map OM-3 film_grain to E-P7 grain when E-P7 grain is off
  const grain =
    look.grain !== 'off'
      ? look.grain
      : look.film_grain
        ? look.film_grain <= 1
          ? ('fine' as const)
          : ('film' as const)
        : ('off' as const);

  return {
    ...look,
    name: (look.name || 'Look').slice(0, 12),
    hue,
    sat,
    light,
    wb,
    effect,
    grain,
    tone: {
      highlights: clampInt(look.tone.highlights, -7, 7),
      shadows: clampInt(look.tone.shadows, -7, 7),
      midtones: clampInt(look.tone.midtones, -7, 7),
      blacks: clampInt(look.tone.blacks, -5, 5),
      whites: clampInt(look.tone.whites, -5, 5),
    },
  };
}

/**
 * Inverse of toEp7Look: converts an E-P7 colour Look into the closest matching OM-3 Look
 * so uploaded E-P7 recipes render accurately on OM-3 and round-trip cleanly back to E-P7.
 */
export function fromEp7Look(look: Look): Look {
  if (look.kind === 'mono') return look;

  const hue = look.hue.map((v, k) => {
    if (v === 0) return 0;
    const deg = v * EP7_HUE_DEG;
    // OM-3 engine negates hue: deg = -v_om3 * (v_om3 <= 0 ? hueDown : hueUp)
    const step = deg >= 0 ? OM3_CAL.hueDown[k] : OM3_CAL.hueUp[k];
    if (step < 0.5) return 0;
    return clampInt(-deg / step, -5, 5);
  });

  const sat = look.sat.map((s, k) => {
    if (s === 0) return 0;
    const ep7Val = s * (s >= 0 ? EP7_GAIN_POS[k] : EP7_GAIN_NEG[k]);
    const om3Gain = ep7Val >= 0 ? OM3_CAL.gainPos[k] : OM3_CAL.gainNeg[k];
    return clampInt(ep7Val / Math.max(om3Gain, 1), -5, 5);
  });

  const light = look.light.map((l) => {
    if (l === 0) return 0;
    const target = L_LUT[clampInt(l, -7, 7) + 7] / OM3_CAL.light;
    let bestIdx = 7;
    let bestDiff = Infinity;
    for (let i = 0; i < L_LUT.length; i++) {
      const diff = Math.abs(L_LUT[i] - target);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    return clampInt(bestIdx - 7, -5, 5);
  });

  let wb = look.wb;
  if (look.wb && (look.wb.a_b !== 0 || look.wb.g_m !== 0)) {
    const abEp7 = look.wb.a_b;
    const gmEp7 = look.wb.g_m;
    // Approximate inverse of OM3_CAL.wbAB / wbGM
    const abOm3 = (abEp7 * 2 * EP7_WB_STEP) / (OM3_CAL.wbAB[0] - OM3_CAL.wbAB[2]);
    const gmOm3 = (gmEp7 * EP7_WB_STEP - OM3_CAL.wbAB[1] * abOm3) / OM3_CAL.wbGM[1];
    wb = {
      a_b: clampInt(abOm3, -7, 7),
      g_m: clampInt(gmOm3, -7, 7),
    };
  }

  return {
    ...look,
    hue,
    sat,
    light,
    wb,
  };
}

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
  const converted = toEp7Look(look);
  // Halation & OM-3 Film Grain are mapped to E-P7 equivalents when possible
  const dropped = om3OnlyFeatures.filter((f) => {
    if (f === 'Halation' && !look.effect) return false;
    if (f === 'OM-3 Film Grain' && look.grain === 'off') return false;
    return true;
  });
  return {
    code: encodeLookCode(converted, true),
    dropped,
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
    const rawLook = decodeLookCode(candidate);
    const look = fromEp7Look(rawLook);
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

/**
 * Packs up to 20 colour looks into an OM-3 bank link code (`ob1_…`)
 * compatible with Caduceus for OM-3 LookLab.
 */
export async function encodeOm3Bank(looks: Look[], name = 'Saved Looks'): Promise<string> {
  const colourLooks = looks.filter((l) => l.kind !== 'mono').slice(0, COLORS * PER);
  const bank = emptyBank();
  colourLooks.forEach((look, idx) => {
    bank[Math.floor(idx / PER)][idx % PER] = look;
  });
  const payload = {
    schema: BANK_SCHEMA,
    min_fw: FW_NAME[bankMinFw(bank)],
    name,
    bank: bank.map((row) => row.map((l) => (l ? exportLook(l) : null))),
  };
  const compressed = await zpipe(
    new TextEncoder().encode(JSON.stringify(payload)),
    new CompressionStream('deflate')
  );
  return OB_PREFIX + toB64u(compressed);
}

/**
 * Packs up to 32 looks (converted via toEp7Look) into an E-P7 pack link code (`pk1_…`)
 * compatible with Caduceus for E-P7 Control Panel.
 */
export async function encodeEp7Pack(looks: Look[], name = 'Saved Looks'): Promise<string> {
  const pack: Pack = {
    schema: PACK_SCHEMA,
    name,
    looks: looks.slice(0, 32).map((l) => toEp7Look(l)),
    slots: {},
  };
  return encodePackCode(pack);
}

export function getOm3BankUrl(ob1Code: string): string {
  const base = (import.meta.env.VITE_LOOKLAB_URL || DEFAULT_LOOKLAB_URL).replace(/\/+$/, '/');
  return `${base}?camera=om3#${ob1Code}`;
}

export function getEp7PackUrl(pk1Code: string): string {
  const base = (import.meta.env.VITE_EP7_LOOKLAB_URL || DEFAULT_EP7_LOOKLAB_URL).replace(/\/+$/, '/');
  return `${base}#${pk1Code}`;
}
