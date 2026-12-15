import { GRAIN_LABEL, SECTORS, type Look } from '../looklab/pack';
import { sharpLabel } from '../looklab/om3';

export interface ExportCardOptions {
  previewUrl: string;
  title: string;
  author: string;
  camera: 'om3' | 'ep7';
  look: Look;
  framed: boolean;
}

const SECTOR_DOTS = [
  '#facc15', '#fb923c', '#f97316', '#ef4444', '#ec4899', '#a855f7',
  '#3b82f6', '#0ea5e9', '#06b6d4', '#14b8a6', '#22c55e', '#a3e635',
];

const HALATION_RADIUS_LABEL = ['Bloom', 'Tight', 'Medium', 'Wide'];
const GRAIN_SIZE_LABEL: Record<number, string> = { 1: 'Fine', 2: 'Medium', 3: 'Coarse' };

function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'recipe'
  );
}

function fmtSigned(v: number): string {
  return v > 0 ? `+${v}` : String(v);
}

function fmtLabel(s: string): string {
  return s
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function buildDetailLines(look: Look, camera: 'om3' | 'ep7'): {
  toneLine: string;
  effectsLine: string;
  sectors: { name: string; color: string; value: string }[];
} {
  const isOm3 = camera === 'om3';

  const toneParts = [
    `H ${fmtSigned(look.tone.highlights)}`,
    `S ${fmtSigned(look.tone.shadows)}`,
    `M ${fmtSigned(look.tone.midtones)}`,
    `B ${fmtSigned(look.tone.blacks)}`,
    `W ${fmtSigned(look.tone.whites)}`,
  ];
  if (look.advice.contrast !== undefined) {
    toneParts.push(`Contrast ${fmtSigned(look.advice.contrast)}`);
  }
  if (isOm3 && look.tone_balance) {
    toneParts.push(`Balance ${fmtSigned(look.tone_balance)}`);
  }

  const fxParts: string[] = [];
  if (look.wb && (look.wb.a_b || look.wb.g_m)) {
    fxParts.push(`WB A-B ${fmtSigned(look.wb.a_b)} / G-M ${fmtSigned(look.wb.g_m)}`);
  }
  if (isOm3 && look.film_wb) {
    fxParts.push(
      `Film WB ${
        look.film_wb.mode === 'custom' && look.film_wb.kelvin
          ? `${look.film_wb.kelvin}K`
          : fmtLabel(look.film_wb.mode)
      }`
    );
  }
  if (isOm3 && look.advice.sharpness) {
    fxParts.push(`Sharp ${sharpLabel(look.advice.sharpness)}`);
  }
  if (look.vignette) {
    fxParts.push(`${isOm3 ? 'Shading' : 'Vignette'} ${fmtSigned(look.vignette)}`);
  }
  if (look.effect && look.effect.strength > 0) {
    const tint = look.effect.tint && look.effect.tint !== 'neutral' ? ` ${fmtLabel(look.effect.tint)}` : '';
    fxParts.push(`${fmtLabel(look.effect.type)} +${look.effect.strength}${tint}`);
  }
  if (isOm3 && look.halation) {
    const rad = HALATION_RADIUS_LABEL[look.halation_radius ?? 0] ?? 'Bloom';
    fxParts.push(`Halation +${look.halation} (${rad})`);
  }
  if (isOm3 && look.film_grain) {
    const str = look.grain_strength ?? [0, 2, 3, 5][Math.min(3, look.film_grain)];
    const size = GRAIN_SIZE_LABEL[look.grain_size ?? 2] ?? 'Medium';
    fxParts.push(`Grain ${str}/5 (${size})`);
  }
  if (look.grain && look.grain !== 'off') {
    fxParts.push(`${isOm3 ? 'NR' : 'Grain'} ${GRAIN_LABEL[look.grain] ?? fmtLabel(look.grain)}`);
  }
  if (isOm3 && look.split) {
    if (look.split.sh > 0) {
      fxParts.push(`Split Sh: ${SECTORS[look.split.sh_color] ?? look.split.sh_color} ${look.split.sh}`);
    }
    if (look.split.hl > 0) {
      fxParts.push(`Split Hl: ${SECTORS[look.split.hl_color] ?? look.split.hl_color} ${look.split.hl}`);
    }
  }
  if (isOm3 && look.border) {
    fxParts.push(`Border ${look.border > 0 ? 'White' : 'Black'} ${Math.abs(look.border)}`);
  }
  if (look.kind === 'mono' && look.advice.mono_filter && look.advice.mono_filter.colour !== 'none') {
    fxParts.push(
      `Mono Filter ${fmtLabel(look.advice.mono_filter.colour)} (${look.advice.mono_filter.strength})`
    );
  }

  const sectors: { name: string; color: string; value: string }[] = [];
  if (look.kind !== 'mono') {
    SECTORS.forEach((name, i) => {
      const h = look.hue[i] ?? 0;
      const s = look.sat[i] ?? 0;
      const l = look.light[i] ?? 0;
      if (h !== 0 || s !== 0 || l !== 0) {
        sectors.push({
          name,
          color: SECTOR_DOTS[i],
          value: `H${fmtSigned(h)} S${fmtSigned(s)} L${fmtSigned(l)}`,
        });
      }
    });
  }

  return {
    toneLine: toneParts.join('  ·  '),
    effectsLine: fxParts.join('  ·  '),
    sectors,
  };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load rendered preview image'));
    img.src = src;
  });
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportRecipeImage(opt: ExportCardOptions): Promise<void> {
  const img = await loadImage(opt.previewUrl);
  const w = img.naturalWidth;
  const h = img.naturalHeight;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize canvas for export');

  if (!opt.framed) {
    canvas.width = w;
    canvas.height = h;
    ctx.drawImage(img, 0, 0, w, h);
  } else {
    const { toneLine, effectsLine, sectors } = buildDetailLines(opt.look, opt.camera);
    const pad = Math.round(Math.max(28, w * 0.038));
    const titleSize = Math.round(Math.max(20, w * 0.026));
    const subSize = Math.round(Math.max(12, w * 0.015));
    const monoSize = Math.round(Math.max(11, w * 0.0135));
    const lineH = Math.round(monoSize * 1.65);

    const cols = w >= 900 ? 4 : w >= 600 ? 3 : 2;
    const sectorRows = Math.ceil(sectors.length / cols);

    const headerBlockH = titleSize + subSize + Math.round(pad * 0.85);
    const metaBlockH = lineH + (effectsLine ? lineH : 0) + Math.round(pad * 0.5);
    const sectorBlockH = sectorRows > 0 ? lineH + sectorRows * lineH + Math.round(pad * 0.4) : 0;
    const footerH = headerBlockH + metaBlockH + sectorBlockH + Math.round(pad * 0.4);

    canvas.width = w + pad * 2;
    canvas.height = h + pad * 2 + footerH;

    // Dark film-card background
    ctx.fillStyle = '#0e0e10';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Graded photo + subtle hairline border
    ctx.drawImage(img, pad, pad, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad + 0.5, pad + 0.5, w - 1, h - 1);

    let y = pad + h + Math.round(pad * 0.75);
    const accent = opt.camera === 'ep7' ? '#7dd3fc' : '#fcd34d';

    // Row 1: Title + Author + Brand
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f5f5f5';
    ctx.font = `700 ${titleSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.fillText(opt.title, pad, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = accent;
    ctx.font = `600 ${subSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.fillText(`CADUCEUS ${opt.camera === 'ep7' ? 'E-P7' : 'OM-3'}`, canvas.width - pad, y + Math.round(titleSize * 0.2));

    y += titleSize + Math.round(subSize * 0.35);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#a3a3a3';
    ctx.font = `400 ${subSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.fillText(`by ${opt.author}`, pad, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#525252';
    ctx.fillText('Caduceus LookLab Community', canvas.width - pad, y);

    y += subSize + Math.round(pad * 0.5);

    // Hairline divider
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(canvas.width - pad, y);
    ctx.stroke();

    y += Math.round(pad * 0.45);

    // Tone & Contrast line
    ctx.textAlign = 'left';
    ctx.fillStyle = '#737373';
    ctx.font = `600 ${monoSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.fillText('TONE', pad, y);
    ctx.fillStyle = '#e5e5e5';
    ctx.font = `500 ${monoSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(toneLine, pad + Math.round(monoSize * 5.2), y);
    y += lineH;

    // WB & Effects line
    if (effectsLine) {
      ctx.fillStyle = '#737373';
      ctx.font = `600 ${monoSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.fillText('FX / WB', pad, y);
      ctx.fillStyle = accent;
      ctx.font = `500 ${monoSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.fillText(effectsLine, pad + Math.round(monoSize * 5.2), y);
      y += lineH;
    }

    // 12-Sector Colour Wheel Grid (changed sectors)
    if (sectors.length > 0) {
      y += Math.round(pad * 0.25);
      ctx.fillStyle = '#737373';
      ctx.font = `600 ${monoSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.fillText('COLOUR WHEEL (HUE / SAT / LIGHT)', pad, y);
      y += lineH;

      const colW = w / cols;
      sectors.forEach((sec, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = pad + col * colW;
        const ry = y + row * lineH;

        // Swatch dot
        ctx.fillStyle = sec.color;
        ctx.beginPath();
        ctx.arc(x + monoSize * 0.35, ry + monoSize * 0.55, monoSize * 0.28, 0, Math.PI * 2);
        ctx.fill();

        // Sector name + H/S/L values
        ctx.fillStyle = '#d4d4d4';
        ctx.font = `500 ${monoSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
        ctx.fillText(sec.name, x + monoSize * 0.95, ry);

        ctx.fillStyle = '#a3a3a3';
        ctx.font = `500 ${monoSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.fillText(sec.value, x + colW * 0.46, ry);
      });
    }
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode exported image'))),
      'image/jpeg',
      0.93
    );
  });

  const suffix = opt.framed ? 'card' : 'preview';
  triggerDownload(blob, `${slugify(opt.title)}-${opt.camera}-${suffix}.jpg`);
}
