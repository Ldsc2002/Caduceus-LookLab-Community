import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Copy, ExternalLink, Heart, Package } from 'lucide-react';
import { RecipeCard } from '../components/RecipeCard';
import { useAuth } from '../context/AuthContext';
import {
  decodeOp1,
  encodeEp7Pack,
  encodeOm3Bank,
  getEp7PackUrl,
  getOm3BankUrl,
} from '../looklab/codec';
import type { Look } from '../looklab/pack';
import { listLikedRecipes, toggleRecipeLike, type RecipeRecord } from '../lib/recipes';

interface SavedRecipesPageProps {
  refreshKey: number;
  onRequireAuth: () => void;
}

export function SavedRecipesPage({ refreshKey, onRequireAuth }: SavedRecipesPageProps) {
  const { user, isAuthenticated } = useAuth();
  const [recipes, setRecipes] = useState<RecipeRecord[]>([]);
  const [likedMap, setLikedMap] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [exporting, setExporting] = useState<'om3' | 'ep7' | null>(null);
  const [copied, setCopied] = useState<'om3' | 'ep7' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setRecipes([]);
      setLikedMap(new Map());
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);

    listLikedRecipes(user.id)
      .then(({ recipes: likedRecipes, likedMap: map }) => {
        if (!active) return;
        setRecipes(likedRecipes);
        setLikedMap(map);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load saved recipes');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, user, refreshKey]);

  const handleToggleLike = async (recipe: RecipeRecord) => {
    if (!user) return;
    const existingLikeId = likedMap.get(recipe.id);
    try {
      const res = await toggleRecipeLike(recipe.id, user.id, existingLikeId);
      if (!res.liked) {
        setRecipes((prev) => prev.filter((r) => r.id !== recipe.id));
        setLikedMap((prev) => {
          const next = new Map(prev);
          next.delete(recipe.id);
          return next;
        });
      }
    } catch {
      // Ignore transient errors
    }
  };

  const decodeSavedLooks = async (): Promise<Look[]> => {
    const decoded: Look[] = [];
    for (const r of recipes) {
      try {
        const look = await decodeOp1(r.op1_code);
        decoded.push({ ...look, name: (r.title || look.name || 'Look').slice(0, 15) });
      } catch {
        // Skip malformed recipe codes
      }
    }
    return decoded;
  };

  const handleExportOm3 = async (action: 'open' | 'copy') => {
    setExportError(null);
    setExporting('om3');
    try {
      const looks = await decodeSavedLooks();
      const colourCount = looks.filter((l) => l.kind !== 'mono').length;
      if (colourCount === 0) {
        setExportError('No OM-3-compatible colour looks in your saved list.');
        return;
      }
      const code = await encodeOm3Bank(looks, 'Saved Looks');
      const url = getOm3BankUrl(code);
      if (action === 'open') {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        await navigator.clipboard.writeText(url);
        setCopied('om3');
        setTimeout(() => setCopied((prev) => (prev === 'om3' ? null : prev)), 1800);
      }
    } catch (err: unknown) {
      setExportError(err instanceof Error ? err.message : 'Failed to build OM-3 bank');
    } finally {
      setExporting(null);
    }
  };

  const handleExportEp7 = async (action: 'open' | 'copy') => {
    setExportError(null);
    setExporting('ep7');
    try {
      const looks = await decodeSavedLooks();
      if (looks.length === 0) {
        setExportError('No valid looks found to export.');
        return;
      }
      const code = await encodeEp7Pack(looks, 'Saved Looks');
      const url = getEp7PackUrl(code);
      if (action === 'open') {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        await navigator.clipboard.writeText(url);
        setCopied('ep7');
        setTimeout(() => setCopied((prev) => (prev === 'ep7' ? null : prev)), 1800);
      }
    } catch (err: unknown) {
      setExportError(err instanceof Error ? err.message : 'Failed to build E-P7 pack');
    } finally {
      setExporting(null);
    }
  };

  if (!isAuthenticated || !user) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-10 text-center">
          <Heart className="mx-auto mb-3 h-8 w-8 text-rose-400" />
          <h2 className="text-lg font-semibold text-neutral-100">Sign in to view your saved recipes</h2>
          <p className="mt-1.5 text-sm text-neutral-400">
            Like recipes across the gallery to build your personal bank and export them directly to OM-3 or E-P7 LookLab.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="mt-5 rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-neutral-950 transition hover:bg-amber-400"
          >
            Sign In
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 transition hover:text-neutral-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Gallery
          </Link>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-neutral-100">
            Saved Recipes
          </h2>
          <p className="mt-0.5 text-xs text-neutral-400">
            {loading
              ? 'Loading…'
              : `${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'} saved`}
          </p>
        </div>

        {!loading && recipes.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center overflow-hidden rounded-lg border border-amber-500/40 bg-amber-500/10">
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleExportOm3('open')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50"
                title="Open up to 20 saved colour looks as an OM-3 bank in LookLab"
              >
                <Package className="h-3.5 w-3.5" />
                <span>Open OM-3 Bank ({Math.min(20, recipes.length)})</span>
                <ExternalLink className="h-3 w-3" />
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleExportOm3('copy')}
                className="border-l border-amber-500/30 px-2 py-1.5 text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-50"
                title="Copy OM-3 bank link"
              >
                {copied === 'om3' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>

            <div className="inline-flex items-center overflow-hidden rounded-lg border border-sky-500/40 bg-sky-500/10">
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleExportEp7('open')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/20 disabled:opacity-50"
                title="Open up to 32 saved looks as an E-P7 pack in Caduceus Control Panel"
              >
                <Package className="h-3.5 w-3.5" />
                <span>Open E-P7 Pack ({Math.min(32, recipes.length)})</span>
                <ExternalLink className="h-3 w-3" />
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleExportEp7('copy')}
                className="border-l border-sky-500/30 px-2 py-1.5 text-sky-300 transition hover:bg-sky-500/20 disabled:opacity-50"
                title="Copy E-P7 pack link"
              >
                {copied === 'ep7' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        )}
      </div>

      {exportError && (
        <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-300">
          {exportError}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="aspect-[4/3] animate-pulse rounded-xl border border-neutral-800 bg-neutral-900/60"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-center text-sm text-red-300">
          {error}
        </div>
      ) : recipes.length === 0 ? (
        <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-12 text-center">
          <Heart className="mx-auto mb-2.5 h-7 w-7 text-neutral-600" />
          <p className="text-sm font-medium text-neutral-200">No saved recipes yet</p>
          <p className="mt-1 text-xs text-neutral-500">
            Tap the heart icon on any recipe in the gallery to save it here and export as an OM-3 bank or E-P7 pack.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-neutral-950 transition hover:bg-amber-400"
          >
            Browse Gallery
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              isLiked={true}
              onToggleLike={handleToggleLike}
            />
          ))}
        </div>
      )}
    </main>
  );
}
