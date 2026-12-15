import { GRAIN_LABEL, SECTORS, type Look } from '../looklab/pack';
import { sharpLabel } from '../looklab/om3';
import { ColourWheelVisualizer } from './ColourWheelVisualizer';

interface RecipeSettingsPanelProps {
  look: Look;
  camera: 'om3' | 'ep7';
}

const SECTOR_DOTS = [
  '#facc15', // Yellow
  '#fb923c', // Orange
  '#f97316', // Orange-red
  '#ef4444', // Red
  '#ec4899', // Magenta
  '#a855f7', // Violet
  '#3b82f6', // Blue
  '#0ea5e9', // Blue-cyan
  '#06b6d4', // Cyan
  '#14b8a6', // Green-cyan
  '#22c55e', // Green
  '#a3e635', // Yellow-green
];

const HALATION_RADIUS_LABEL = ['Bloom', 'Tight', 'Medium', 'Wide'];
const GRAIN_SIZE_LABEL: Record<number, string> = { 1: 'Fine', 2: 'Medium', 3: 'Coarse' };

function fmtSigned(v: number): string {
  if (v > 0) return `+${v}`;
  return String(v);
}

function fmtLabel(s: string): string {
  return s
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function RecipeSettingsPanel({ look, camera }: RecipeSettingsPanelProps) {
  const isOm3 = camera === 'om3';
  const isMono = look.kind === 'mono';

  const toneItems = [
    { label: 'Highlights', value: look.tone.highlights },
    { label: 'Shadows', value: look.tone.shadows },
    { label: 'Midtones', value: look.tone.midtones },
    { label: 'Blacks', value: look.tone.blacks },
    { label: 'Whites', value: look.tone.whites },
    ...(look.advice.contrast !== undefined
      ? [{ label: 'Contrast', value: look.advice.contrast }]
      : []),
    ...(isOm3 && look.tone_balance
      ? [{ label: 'Tone Balance', value: look.tone_balance }]
      : []),
  ];

  const hasWheelChanges =
    !isMono &&
    (look.hue.some((v) => v !== 0) ||
      look.sat.some((v) => v !== 0) ||
      look.light.some((v) => v !== 0));

  const detailPills: { label: string; value: string }[] = [];

  if (look.wb && (look.wb.a_b !== 0 || look.wb.g_m !== 0)) {
    detailPills.push({
      label: 'WB Shift',
      value: `A-B ${fmtSigned(look.wb.a_b)}, G-M ${fmtSigned(look.wb.g_m)}`,
    });
  }
  if (isOm3 && look.film_wb) {
    const wbVal =
      look.film_wb.mode === 'custom' && look.film_wb.kelvin
        ? `${look.film_wb.kelvin}K`
        : fmtLabel(look.film_wb.mode);
    detailPills.push({ label: 'Film WB', value: wbVal });
  }
  if (isOm3 && look.advice.sharpness !== undefined && look.advice.sharpness !== 0) {
    detailPills.push({ label: 'Sharpness', value: sharpLabel(look.advice.sharpness) });
  }
  if (look.vignette !== 0) {
    detailPills.push({ label: isOm3 ? 'Shading' : 'Vignette', value: fmtSigned(look.vignette) });
  }
  if (look.effect && look.effect.strength > 0) {
    const tint = look.effect.tint && look.effect.tint !== 'neutral' ? ` (${fmtLabel(look.effect.tint)})` : '';
    detailPills.push({
      label: fmtLabel(look.effect.type),
      value: `+${look.effect.strength}${tint}`,
    });
  }
  if (isOm3 && look.halation && look.halation > 0) {
    const rad = HALATION_RADIUS_LABEL[look.halation_radius ?? 0] ?? 'Bloom';
    detailPills.push({ label: 'Halation', value: `+${look.halation} (${rad})` });
  }
  if (isOm3 && look.film_grain) {
    const str = look.grain_strength ?? [0, 2, 3, 5][Math.min(3, look.film_grain)];
    const size = GRAIN_SIZE_LABEL[look.grain_size ?? 2] ?? 'Medium';
    detailPills.push({ label: 'Film Grain', value: `${str}/5 (${size})` });
  }
  if (look.grain && look.grain !== 'off') {
    detailPills.push({
      label: isOm3 ? 'Noise Filter' : 'Grain',
      value: GRAIN_LABEL[look.grain] ?? fmtLabel(look.grain),
    });
  }
  if (look.lens_correction) {
    detailPills.push({ label: 'Lens Correction', value: 'Keep' });
  }
  if (isOm3 && look.border) {
    const side = look.border > 0 ? 'White' : 'Black';
    detailPills.push({ label: 'Border', value: `${side} ${Math.abs(look.border)}` });
  }
  if (look.art_effect && look.art_effect !== 'off') {
    detailPills.push({ label: 'Art Effect', value: fmtLabel(look.art_effect) });
  }
  if (isMono && look.advice.mono_filter && look.advice.mono_filter.colour !== 'none') {
    detailPills.push({
      label: 'Mono Filter',
      value: `${fmtLabel(look.advice.mono_filter.colour)} (${look.advice.mono_filter.strength})`,
    });
  }

  return (
    <section className="space-y-4 rounded-xl border border-neutral-800 bg-neutral-950/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
          Recipe Settings ({isOm3 ? 'OM-3' : 'E-P7'})
        </h3>
        <span className="text-[11px] text-neutral-500">
          {isMono ? 'Monochrome' : 'Colour Profile'}
        </span>
      </div>

      {/* Tone & Contrast */}
      <div>
        <h4 className="mb-2 text-[11px] font-medium uppercase tracking-wide text-neutral-500">
          Tone &amp; Contrast
        </h4>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
          {toneItems.map((item) => {
            const active = item.value !== 0;
            return (
              <div
                key={item.label}
                className={`rounded-lg border px-2.5 py-2 text-center ${
                  active
                    ? 'border-amber-500/30 bg-amber-500/5'
                    : 'border-neutral-800/80 bg-neutral-900/50'
                }`}
              >
                <div className="text-[10px] text-neutral-400">{item.label}</div>
                <div
                  className={`mt-0.5 font-mono text-xs font-semibold ${
                    active ? 'text-amber-300' : 'text-neutral-500'
                  }`}
                >
                  {fmtSigned(item.value)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* WB, Effects, Texture */}
      {detailPills.length > 0 && (
        <div>
          <h4 className="mb-2 text-[11px] font-medium uppercase tracking-wide text-neutral-500">
            White Balance, Effects &amp; Texture
          </h4>
          <div className="flex flex-wrap gap-2">
            {detailPills.map((pill) => (
              <div
                key={pill.label}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900/70 px-2.5 py-1.5 text-xs"
              >
                <span className="text-neutral-400">{pill.label}:</span>
                <span className="font-medium text-neutral-100">{pill.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 12-Sector Colour Wheel */}
      {!isMono && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">
              12-Sector Colour Wheel
            </h4>
            {!hasWheelChanges && (
              <span className="text-[11px] text-neutral-500">All sectors neutral (0)</span>
            )}
          </div>
          <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
            <ColourWheelVisualizer
              hue={look.hue}
              sat={look.sat}
              light={look.light}
              camera={camera}
            />
            <div className="overflow-x-auto rounded-lg border border-neutral-800/80">
            <table className="w-full min-w-[420px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-800 bg-neutral-900/80 text-[10px] uppercase tracking-wide text-neutral-400">
                  <th className="px-3 py-1.5 font-medium">Sector</th>
                  <th className="px-3 py-1.5 text-right font-medium">Hue</th>
                  <th className="px-3 py-1.5 text-right font-medium">Sat</th>
                  <th className="px-3 py-1.5 text-right font-medium">Light</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800/60 font-mono">
                {SECTORS.map((sector, i) => {
                  const h = look.hue[i] ?? 0;
                  const s = look.sat[i] ?? 0;
                  const l = look.light[i] ?? 0;
                  const changed = h !== 0 || s !== 0 || l !== 0;
                  return (
                    <tr
                      key={sector}
                      className={changed ? 'bg-neutral-900/40' : 'text-neutral-600'}
                    >
                      <td className="px-3 py-1.5 font-sans">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: SECTOR_DOTS[i] }}
                          />
                          <span className={changed ? 'text-neutral-200' : 'text-neutral-500'}>
                            {sector}
                          </span>
                        </span>
                      </td>
                      <td className={`px-3 py-1.5 text-right ${h !== 0 ? 'text-amber-300 font-semibold' : 'text-neutral-600'}`}>
                        {fmtSigned(h)}
                      </td>
                      <td className={`px-3 py-1.5 text-right ${s !== 0 ? 'text-amber-300 font-semibold' : 'text-neutral-600'}`}>
                        {fmtSigned(s)}
                      </td>
                      <td className={`px-3 py-1.5 text-right ${l !== 0 ? 'text-amber-300 font-semibold' : 'text-neutral-600'}`}>
                        {fmtSigned(l)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      {/* OM-3 Advanced: Split Toning, RGB Curves, Colour Mix */}
      {isOm3 && (look.split || look.rgb || look.mix) && (
        <div className="space-y-2">
          <h4 className="text-[11px] font-medium uppercase tracking-wide text-neutral-500">
            OM-3 Advanced Grading
          </h4>
          <div className="flex flex-wrap gap-2">
            {look.split && (
              <>
                {look.split.sh > 0 && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900/70 px-2.5 py-1.5 text-xs">
                    <span className="text-neutral-400">Split Shadows:</span>
                    <span className="font-medium text-neutral-100">
                      {SECTORS[look.split.sh_color] ?? look.split.sh_color} ({look.split.sh})
                    </span>
                  </div>
                )}
                {look.split.hl > 0 && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900/70 px-2.5 py-1.5 text-xs">
                    <span className="text-neutral-400">Split Highlights:</span>
                    <span className="font-medium text-neutral-100">
                      {SECTORS[look.split.hl_color] ?? look.split.hl_color} ({look.split.hl})
                    </span>
                  </div>
                )}
              </>
            )}

            {look.rgb && (
              <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-neutral-800 bg-neutral-900/70 px-2.5 py-1.5 font-mono text-[11px]">
                <span className="font-sans text-xs text-neutral-400">RGB Curves:</span>
                <span className="text-red-300">R [{look.rgb.r.map(fmtSigned).join(', ')}]</span>
                <span className="text-emerald-300">G [{look.rgb.g.map(fmtSigned).join(', ')}]</span>
                <span className="text-sky-300">B [{look.rgb.b.map(fmtSigned).join(', ')}]</span>
              </div>
            )}

            {look.mix && look.mix.length === 6 && (
              <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-neutral-800 bg-neutral-900/70 px-2.5 py-1.5 font-mono text-[11px]">
                <span className="font-sans text-xs text-neutral-400">Colour Mix:</span>
                <span className="text-red-300">
                  R ({fmtSigned(look.mix[0])}, {fmtSigned(look.mix[1])})
                </span>
                <span className="text-emerald-300">
                  G ({fmtSigned(look.mix[2])}, {fmtSigned(look.mix[3])})
                </span>
                <span className="text-sky-300">
                  B ({fmtSigned(look.mix[4])}, {fmtSigned(look.mix[5])})
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
