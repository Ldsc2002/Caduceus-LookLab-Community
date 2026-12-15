import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Columns2, SplitSquareHorizontal } from 'lucide-react';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';
import { useSampleImage } from '../context/SampleImageContext';
import { useRecipePreview } from '../hooks/useRecipePreview';
import { decodeOp1, toEp7Look } from '../looklab/codec';
import { GRAIN_LABEL, SECTORS, type Look } from '../looklab/pack';
import { sharpLabel } from '../looklab/om3';
import { getAuthorDisplayName, listRecipes, type RecipeRecord } from '../lib/recipes';

function fmtSigned(v: number): string {
  return v > 0 ? `+${v}` : String(v);
}

interface DiffRow {
  section: string;
  label: string;
  a: string;
  b: string;
  changed: boolean;
}

function buildDiffRows(lookA: Look, lookB: Look, camera: 'om3' | 'ep7'): DiffRow[] {
  const a = camera === 'ep7' ? toEp7Look(lookA) : lookA;
  const b = camera === 'ep7' ? toEp7Look(lookB) : lookB;
  const isOm3 = camera === 'om3';
  const rows: DiffRow[] = [];

  const push = (section: string, label: string, valA: string, valB: string) => {
    rows.push({ section, label, a: valA, b: valB, changed: valA !== valB });
  };

  // Tone & Contrast
  push('Tone', 'Highlights', fmtSigned(a.tone.highlights), fmtSigned(b.tone.highlights));
  push('Tone', 'Shadows', fmtSigned(a.tone.shadows), fmtSigned(b.tone.shadows));
  push('Tone', 'Midtones', fmtSigned(a.tone.midtones), fmtSigned(b.tone.midtones));
  push('Tone', 'Blacks', fmtSigned(a.tone.blacks), fmtSigned(b.tone.blacks));
  push('Tone', 'Whites', fmtSigned(a.tone.whites), fmtSigned(b.tone.whites));
  push('Tone', 'Contrast', fmtSigned(a.advice.contrast ?? 0), fmtSigned(b.advice.contrast ?? 0));
  if (isOm3) {
    push('Tone', 'Tone Balance', fmtSigned(a.tone_balance ?? 0), fmtSigned(b.tone_balance ?? 0));
  }

  // WB & Effects
  const wbStr = (l: Look) =>
    l.wb && (l.wb.a_b !== 0 || l.wb.g_m !== 0)
      ? `A-B ${fmtSigned(l.wb.a_b)}, G-M ${fmtSigned(l.wb.g_m)}`
      : '0, 0';
  push('WB & Effects', 'WB Shift', wbStr(a), wbStr(b));

  const fxStr = (l: Look) =>
    l.effect && l.effect.strength > 0 ? `${l.effect.type} +${l.effect.strength}` : 'Off';
  push('WB & Effects', 'Glow / Clarity', fxStr(a), fxStr(b));

  if (isOm3) {
    push(
      'WB & Effects',
      'Sharpness',
      sharpLabel(a.advice.sharpness ?? 0),
      sharpLabel(b.advice.sharpness ?? 0)
    );
    push(
      'WB & Effects',
      'Halation',
      a.halation ? `+${a.halation}` : 'Off',
      b.halation ? `+${b.halation}` : 'Off'
    );
    push(
      'WB & Effects',
      'Film Grain',
      a.film_grain ? `${a.grain_strength ?? [0, 2, 3, 5][Math.min(3, a.film_grain)]}/5` : 'Off',
      b.film_grain ? `${b.grain_strength ?? [0, 2, 3, 5][Math.min(3, b.film_grain)]}/5` : 'Off'
    );
  } else {
    push(
      'WB & Effects',
      'Grain',
      GRAIN_LABEL[a.grain] ?? a.grain,
      GRAIN_LABEL[b.grain] ?? b.grain
    );
  }
  push('WB & Effects', isOm3 ? 'Shading' : 'Vignette', fmtSigned(a.vignette), fmtSigned(b.vignette));

  // 12-Sector Colour Wheel
  SECTORS.forEach((sector, i) => {
    const strA = `H ${fmtSigned(a.hue[i] ?? 0)} / S ${fmtSigned(a.sat[i] ?? 0)} / L ${fmtSigned(a.light[i] ?? 0)}`;
    const strB = `H ${fmtSigned(b.hue[i] ?? 0)} / S ${fmtSigned(b.sat[i] ?? 0)} / L ${fmtSigned(b.light[i] ?? 0)}`;
    push('Colour Wheel', sector, strA, strB);
  });

  return rows;
}

export function ComparePage() {
  const { idA, idB } = useParams<{ idA: string; idB?: string }>();
  const navigate = useNavigate();
  const { activeSample } = useSampleImage();

  const [allRecipes, setAllRecipes] = useState<RecipeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedA, setSelectedA] = useState<string>(idA || '');
  const [selectedB, setSelectedB] = useState<string>(idB || '');
  const [camera, setCamera] = useState<'om3' | 'ep7'>('om3');
  const [viewMode, setViewMode] = useState<'side-by-side' | 'wipe'>('side-by-side');
  const [diffsOnly, setDiffsOnly] = useState(true);

  const [lookA, setLookA] = useState<Look | null>(null);
  const [lookB, setLookB] = useState<Look | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    listRecipes('newest')
      .then((list) => {
        if (!active) return;
        setAllRecipes(list);
        const firstId = idA && list.some((r) => r.id === idA) ? idA : list[0]?.id ?? '';
        const secondId =
          idB && list.some((r) => r.id === idB)
            ? idB
            : list.find((r) => r.id !== firstId)?.id ?? firstId;
        setSelectedA(firstId);
        setSelectedB(secondId);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load recipes');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [idA, idB]);

  const recipeA = useMemo(
    () => allRecipes.find((r) => r.id === selectedA) ?? null,
    [allRecipes, selectedA]
  );
  const recipeB = useMemo(
    () => allRecipes.find((r) => r.id === selectedB) ?? null,
    [allRecipes, selectedB]
  );

  useEffect(() => {
    let active = true;
    if (!recipeA) {
      setLookA(null);
      return;
    }
    decodeOp1(recipeA.op1_code)
      .then((l) => {
        if (active) setLookA(l);
      })
      .catch(() => {
        if (active) setLookA(null);
      });
    return () => {
      active = false;
    };
  }, [recipeA]);

  useEffect(() => {
    let active = true;
    if (!recipeB) {
      setLookB(null);
      return;
    }
    decodeOp1(recipeB.op1_code)
      .then((l) => {
        if (active) setLookB(l);
      })
      .catch(() => {
        if (active) setLookB(null);
      });
    return () => {
      active = false;
    };
  }, [recipeB]);

  const previewA = useRecipePreview(
    recipeA?.id ?? '',
    recipeA?.op1_code ?? '',
    activeSample,
    undefined,
    { maxWidth: 960, eager: true, camera }
  );

  const previewB = useRecipePreview(
    recipeB?.id ?? '',
    recipeB?.op1_code ?? '',
    activeSample,
    undefined,
    { maxWidth: 960, eager: true, camera }
  );

  const diffRows = useMemo(() => {
    if (!lookA || !lookB) return [];
    const all = buildDiffRows(lookA, lookB, camera);
    return diffsOnly ? all.filter((r) => r.changed) : all;
  }, [lookA, lookB, camera, diffsOnly]);

  const handleSelectA = (newId: string) => {
    setSelectedA(newId);
    if (selectedB) navigate(`/compare/${newId}/${selectedB}`, { replace: true });
  };

  const handleSelectB = (newId: string) => {
    setSelectedB(newId);
    if (selectedA) navigate(`/compare/${selectedA}/${newId}`, { replace: true });
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="h-96 animate-pulse rounded-2xl border border-neutral-800 bg-neutral-900/60" />
      </main>
    );
  }

  if (error || allRecipes.length === 0) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 hover:text-neutral-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Gallery
        </Link>
        <div className="mt-6 rounded-xl border border-neutral-800 bg-neutral-900/50 p-8 text-center text-sm text-neutral-400">
          {error || 'Need at least one recipe to compare.'}
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to={recipeA ? `/recipe/${recipeA.id}` : '/'}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 transition hover:text-neutral-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {recipeA ? `Back to ${recipeA.title}` : 'Back to Gallery'}
          </Link>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-neutral-100">
            Compare Recipes
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Toggle */}
          <div className="inline-flex items-center rounded-lg border border-neutral-800 bg-neutral-900 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('side-by-side')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                viewMode === 'side-by-side'
                  ? 'bg-neutral-800 text-amber-300'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              Side by Side
            </button>
            <button
              type="button"
              onClick={() => setViewMode('wipe')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition ${
                viewMode === 'wipe'
                  ? 'bg-neutral-800 text-amber-300'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <SplitSquareHorizontal className="h-3.5 w-3.5" />
              Split Wipe
            </button>
          </div>

          {/* Camera Toggle */}
          <div className="inline-flex items-center rounded-lg border border-neutral-800 bg-neutral-900 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setCamera('om3')}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                camera === 'om3'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              OM-3
            </button>
            <button
              type="button"
              onClick={() => setCamera('ep7')}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                camera === 'ep7'
                  ? 'bg-sky-500/20 text-sky-300'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              E-P7
            </button>
          </div>
        </div>
      </div>

      {/* Recipe Selectors */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-3">
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-amber-400">
            Recipe A (Left)
          </label>
          <select
            value={selectedA}
            onChange={(e) => handleSelectA(e.target.value)}
            className="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 outline-none focus:border-amber-500/60"
          >
            {allRecipes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title} — by {getAuthorDisplayName(r)}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-3">
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-sky-400">
            Recipe B (Right)
          </label>
          <select
            value={selectedB}
            onChange={(e) => handleSelectB(e.target.value)}
            className="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 outline-none focus:border-sky-500/60"
          >
            {allRecipes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title} — by {getAuthorDisplayName(r)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Visual Comparison */}
      {viewMode === 'side-by-side' ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950">
            <div className="flex items-center justify-between border-b border-neutral-800 px-3.5 py-2 text-xs">
              <Link
                to={recipeA ? `/recipe/${recipeA.id}` : '/'}
                className="font-semibold text-amber-300 hover:underline"
              >
                {recipeA?.title || 'Recipe A'}
              </Link>
              <span className="text-neutral-500">{activeSample.label}</span>
            </div>
            <div className="aspect-[4/3] w-full bg-neutral-950">
              {previewA.previewUrl ? (
                <img
                  src={previewA.previewUrl}
                  alt={recipeA?.title || 'Recipe A'}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-neutral-500">
                  {previewA.loading ? 'Rendering…' : 'Select a recipe'}
                </div>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950">
            <div className="flex items-center justify-between border-b border-neutral-800 px-3.5 py-2 text-xs">
              <Link
                to={recipeB ? `/recipe/${recipeB.id}` : '/'}
                className="font-semibold text-sky-300 hover:underline"
              >
                {recipeB?.title || 'Recipe B'}
              </Link>
              <span className="text-neutral-500">{activeSample.label}</span>
            </div>
            <div className="aspect-[4/3] w-full bg-neutral-950">
              {previewB.previewUrl ? (
                <img
                  src={previewB.previewUrl}
                  alt={recipeB?.title || 'Recipe B'}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-neutral-500">
                  {previewB.loading ? 'Rendering…' : 'Select a recipe'}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-950">
          <div className="aspect-[16/10] w-full">
            {previewA.previewUrl && previewB.previewUrl ? (
              <BeforeAfterSlider
                beforeSrc={previewA.previewUrl}
                afterSrc={previewB.previewUrl}
                beforeLabel={recipeA?.title || 'Recipe A'}
                afterLabel={recipeB?.title || 'Recipe B'}
                alt="Recipe comparison"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-neutral-500">
                Rendering comparison…
              </div>
            )}
          </div>
        </div>
      )}

      {/* Settings Diff Table */}
      {lookA && lookB && (
        <section className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
              Settings Comparison ({camera === 'om3' ? 'OM-3' : 'E-P7'})
            </h3>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-neutral-400">
              <input
                type="checkbox"
                checked={diffsOnly}
                onChange={(e) => setDiffsOnly(e.target.checked)}
                className="rounded border-neutral-700 bg-neutral-900 accent-amber-500"
              />
              Show differences only
            </label>
          </div>

          {diffRows.length === 0 ? (
            <p className="py-6 text-center text-xs text-neutral-500">
              No setting differences in {camera === 'om3' ? 'OM-3' : 'E-P7'} mode.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-neutral-800">
              <table className="w-full min-w-[480px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-800 bg-neutral-900 text-[10px] uppercase tracking-wide text-neutral-400">
                    <th className="px-3 py-2 font-medium">Setting</th>
                    <th className="px-3 py-2 font-medium text-amber-300">
                      {recipeA?.title || 'Recipe A'}
                    </th>
                    <th className="px-3 py-2 font-medium text-sky-300">
                      {recipeB?.title || 'Recipe B'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-800/60 font-mono">
                  {diffRows.map((row) => (
                    <tr
                      key={`${row.section}-${row.label}`}
                      className={row.changed ? 'bg-neutral-900/40' : 'text-neutral-500'}
                    >
                      <td className="px-3 py-1.5 font-sans text-neutral-300">
                        <span className="mr-1.5 text-[10px] uppercase text-neutral-500">
                          {row.section}
                        </span>
                        {row.label}
                      </td>
                      <td className={`px-3 py-1.5 ${row.changed ? 'text-amber-200 font-semibold' : ''}`}>
                        {row.a}
                      </td>
                      <td className={`px-3 py-1.5 ${row.changed ? 'text-sky-200 font-semibold' : ''}`}>
                        {row.b}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
