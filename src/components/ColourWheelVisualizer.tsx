import { useState } from 'react';
import { SECTORS } from '../looklab/pack';

interface ColourWheelVisualizerProps {
  hue: number[];
  sat: number[];
  light: number[];
  camera: 'om3' | 'ep7';
}

type WheelChannel = 'sat' | 'hue' | 'light';

const SECTOR_COLORS = [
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

function fmtSigned(v: number): string {
  return v > 0 ? `+${v}` : String(v);
}

export function ColourWheelVisualizer({
  hue,
  sat,
  light,
  camera,
}: ColourWheelVisualizerProps) {
  const [channel, setChannel] = useState<WheelChannel>('sat');
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const values = channel === 'sat' ? sat : channel === 'hue' ? hue : light;
  const maxAbs = channel === 'sat' ? 5 : camera === 'om3' ? 5 : 7;

  const size = 240;
  const cx = size / 2;
  const cy = size / 2;
  const rMin = 24;
  const rZero = 58;
  const rMax = 92;
  const rDot = 104;

  const radiusFor = (v: number) => {
    const clamped = Math.max(-maxAbs, Math.min(maxAbs, v));
    if (clamped >= 0) return rZero + (clamped / maxAbs) * (rMax - rZero);
    return rZero + (clamped / maxAbs) * (rZero - rMin);
  };

  const angleFor = (i: number) => ((i * 30 - 90) * Math.PI) / 180;

  const points = values.map((v, i) => {
    const a = angleFor(i);
    const r = radiusFor(v);
    return {
      x: cx + r * Math.cos(a),
      y: cy + r * Math.sin(a),
      dotX: cx + rDot * Math.cos(a),
      dotY: cy + rDot * Math.sin(a),
      v,
    };
  });

  const polygonPoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const accentStroke = camera === 'ep7' ? '#38bdf8' : '#fbbf24';
  const accentFill = camera === 'ep7' ? 'rgba(56, 189, 248, 0.18)' : 'rgba(251, 191, 36, 0.18)';

  return (
    <div className="flex flex-col items-center justify-between rounded-lg border border-neutral-800/80 bg-neutral-900/40 p-3">
      {/* Channel Tabs */}
      <div className="flex w-full items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-neutral-400">
          Wheel Shape
        </span>
        <div className="inline-flex rounded-md bg-neutral-950 p-0.5 text-[11px] font-medium">
          {(['sat', 'hue', 'light'] as WheelChannel[]).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChannel(ch)}
              className={`rounded px-2 py-0.5 capitalize transition ${
                channel === ch
                  ? camera === 'ep7'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'bg-amber-500/20 text-amber-300'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              {ch}
            </button>
          ))}
        </div>
      </div>

      {/* SVG Radar Wheel */}
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="my-2 h-56 w-56 max-w-full select-none"
        role="img"
        aria-label={`12-sector ${channel} colour wheel`}
      >
        {/* Concentric rings */}
        <circle cx={cx} cy={cy} r={rMax} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
        <circle
          cx={cx}
          cy={cy}
          r={rZero}
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <circle cx={cx} cy={cy} r={rMin} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />

        {/* 12 Spokes */}
        {SECTORS.map((name, i) => {
          const a = angleFor(i);
          const x2 = cx + rMax * Math.cos(a);
          const y2 = cy + rMax * Math.sin(a);
          const isHovered = activeIdx === i;
          return (
            <line
              key={name}
              x1={cx}
              y1={cy}
              x2={x2}
              y2={y2}
              stroke={isHovered ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.07)'}
              strokeWidth={isHovered ? '1.5' : '1'}
            />
          );
        })}

        {/* Filled Shape Polygon */}
        <polygon
          points={polygonPoints}
          fill={accentFill}
          stroke={accentStroke}
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Interactive Sector Points & Outer Swatch Dots */}
        {points.map((p, i) => {
          const isHovered = activeIdx === i;
          const isNonZero = p.v !== 0;
          return (
            <g
              key={SECTORS[i]}
              className="cursor-pointer"
              onMouseEnter={() => setActiveIdx(i)}
              onMouseLeave={() => setActiveIdx(null)}
              onClick={() => setActiveIdx(activeIdx === i ? null : i)}
            >
              {/* Invisible fixed hit target to prevent hover jitter */}
              <circle cx={p.dotX} cy={p.dotY} r={12} fill="transparent" />
              {/* Outer colour swatch dot */}
              <circle
                cx={p.dotX}
                cy={p.dotY}
                r={isHovered ? 6 : 4.5}
                fill={SECTOR_COLORS[i]}
                opacity={isHovered || isNonZero ? 1 : 0.45}
                className="pointer-events-none"
              />
              {/* Value node on polygon */}
              <circle
                cx={p.x}
                cy={p.y}
                r={isHovered ? 4.5 : isNonZero ? 3 : 2}
                fill={isNonZero ? accentStroke : '#525252'}
                stroke="#0a0a0a"
                strokeWidth="1"
                className="pointer-events-none"
              />
            </g>
          );
        })}
      </svg>

      {/* Interactive Sector Readout */}
      <div className="flex h-7 w-full items-center justify-center rounded-md bg-neutral-950/80 px-2.5 text-[11px]">
        {activeIdx !== null ? (
          <div className="flex items-center justify-center gap-2 font-mono">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: SECTOR_COLORS[activeIdx] }}
            />
            <span className="font-sans font-medium text-neutral-200">{SECTORS[activeIdx]}</span>
            <span className="text-neutral-400">
              H {fmtSigned(hue[activeIdx] ?? 0)} · S {fmtSigned(sat[activeIdx] ?? 0)} · L{' '}
              {fmtSigned(light[activeIdx] ?? 0)}
            </span>
          </div>
        ) : (
          <span className="text-neutral-500">Hover or tap a colour dot to inspect sector</span>
        )}
      </div>
    </div>
  );
}
