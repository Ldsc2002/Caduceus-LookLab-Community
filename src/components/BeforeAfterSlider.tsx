import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { MoveHorizontal } from 'lucide-react';

interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  beforeLabel?: string;
  afterLabel?: string;
  alt: string;
}

export function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = 'Before',
  afterLabel = 'After',
  alt,
}: BeforeAfterSliderProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState(50);
  const [dragging, setDragging] = useState(false);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(0, Math.min(100, pct)));
  }, []);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPosition((p) => Math.max(0, p - 2));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPosition((p) => Math.min(100, p + 2));
    }
  };

  return (
    <div
      ref={containerRef}
      role="slider"
      tabIndex={0}
      aria-label="Before and after comparison slider"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(position)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      className="relative h-full w-full cursor-ew-resize select-none touch-none overflow-hidden bg-neutral-950 outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
    >
      {/* After (graded recipe) — full base layer */}
      <img
        src={afterSrc}
        alt={alt}
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-contain"
      />

      {/* Before (original) — clipped to the left of `position`% */}
      <img
        src={beforeSrc}
        alt={`Original ${alt}`}
        draggable={false}
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        className="pointer-events-none absolute inset-0 h-full w-full object-contain"
      />

      {/* Subtle corner labels */}
      <span
        className={`pointer-events-none absolute left-3 top-3 rounded-md bg-neutral-950/75 px-2 py-0.5 text-[11px] font-medium text-neutral-200 backdrop-blur-sm transition-opacity ${
          position < 12 ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {beforeLabel}
      </span>
      <span
        className={`pointer-events-none absolute right-3 top-3 rounded-md bg-neutral-950/75 px-2 py-0.5 text-[11px] font-medium text-amber-200 backdrop-blur-sm transition-opacity ${
          position > 88 ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {afterLabel}
      </span>

      {/* Divider line & drag handle */}
      <div
        style={{ left: `${position}%` }}
        className="pointer-events-none absolute inset-y-0 -translate-x-1/2"
      >
        <div className="h-full w-0.5 bg-white/80 shadow-[0_0_8px_rgba(0,0,0,0.8)]" />
        <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/80 bg-neutral-950/85 text-white shadow-lg backdrop-blur-sm">
          <MoveHorizontal className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}
