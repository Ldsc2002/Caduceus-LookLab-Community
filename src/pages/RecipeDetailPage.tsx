import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Heart,
  Pencil,
  SplitSquareHorizontal,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSampleImage } from '../context/SampleImageContext';
import { useRecipePreview } from '../hooks/useRecipePreview';
import { getLookLabUrl } from '../looklab/codec';
import {
  deleteRecipe,
  getAuthorDisplayName,
  getRecipe,
  getUserLikedRecipeIds,
  toggleRecipeLike,
  type RecipeRecord,
} from '../lib/recipes';

interface RecipeDetailPageProps {
  refreshKey: number;
  onEdit: (recipe: RecipeRecord) => void;
  onRequireAuth: () => void;
}

export function RecipeDetailPage({ refreshKey, onEdit, onRequireAuth }: RecipeDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { activeSample } = useSampleImage();

  const [recipe, setRecipe] = useState<RecipeRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [likeId, setLikeId] = useState<string | undefined>(undefined);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError(null);
    getRecipe(id)
      .then((rec) => {
        if (!active) return;
        setRecipe(rec);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Recipe not found');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, refreshKey]);

  useEffect(() => {
    if (!isAuthenticated || !user || !id) {
      setLikeId(undefined);
      return;
    }
    let active = true;
    getUserLikedRecipeIds(user.id)
      .then((map) => {
        if (active) setLikeId(map.get(id));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated, user, id]);

  const { previewUrl, loading: renderLoading } = useRecipePreview(
    recipe?.id ?? '',
    recipe?.op1_code ?? '',
    activeSample,
    undefined,
    { maxWidth: 1200, eager: true }
  );

  const handleCopy = async () => {
    if (!recipe) return;
    await navigator.clipboard.writeText(recipe.op1_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleToggleLike = async () => {
    if (!recipe) return;
    if (!isAuthenticated || !user) {
      onRequireAuth();
      return;
    }
    const res = await toggleRecipeLike(recipe.id, user.id, likeId);
    setLikeId(res.liked ? res.likeId : undefined);
    setRecipe((prev) =>
      prev ? { ...prev, likes_count: Math.max(0, prev.likes_count + res.delta) } : prev
    );
  };

  const handleDelete = async () => {
    if (!recipe) return;
    if (!window.confirm(`Delete "${recipe.title}"? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await deleteRecipe(recipe.id);
      navigate('/');
    } catch {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="h-96 animate-pulse rounded-2xl border border-neutral-800 bg-neutral-900/60" />
      </main>
    );
  }

  if (error || !recipe) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 hover:text-neutral-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Gallery
        </Link>
        <div className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-center">
          <p className="text-sm text-red-300">{error || 'Recipe not found'}</p>
        </div>
      </main>
    );
  }

  const isOwner = Boolean(isAuthenticated && user && user.id === recipe.author);
  const lookLabUrl = getLookLabUrl(recipe.op1_code);

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="mb-4 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 transition hover:text-neutral-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Gallery
        </Link>

        {isOwner && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(recipe)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-neutral-700 hover:bg-neutral-800"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleDelete()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Preview container with Before/After toggle */}
      <div className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900/60">
        <div className="relative aspect-[16/10] w-full bg-neutral-950">
          {showOriginal ? (
            <img
              src={activeSample.url}
              alt={`Original ${activeSample.label}`}
              className="h-full w-full object-contain"
            />
          ) : previewUrl ? (
            <img
              src={previewUrl}
              alt={recipe.title}
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-neutral-500">
              {renderLoading ? 'Rendering full-resolution preview…' : 'Loading preview…'}
            </div>
          )}

          <div className="absolute bottom-3 left-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowOriginal((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-700/80 bg-neutral-950/85 px-3 py-1.5 text-xs font-medium text-neutral-100 backdrop-blur-md transition hover:border-amber-400/60 hover:text-amber-200"
            >
              <SplitSquareHorizontal className="h-3.5 w-3.5" />
              {showOriginal ? 'Showing: Before (Original)' : 'Showing: After (Recipe)'}
            </button>
          </div>
        </div>

        <div className="space-y-5 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-neutral-100">{recipe.title}</h2>
              <p className="mt-1 text-sm text-neutral-400">
                by <span className="text-neutral-200">{getAuthorDisplayName(recipe)}</span>
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleToggleLike()}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                  likeId
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                    : 'border-neutral-800 bg-neutral-900 text-neutral-200 hover:border-neutral-700'
                }`}
              >
                <Heart className={`h-4 w-4 ${likeId ? 'fill-current' : ''}`} />
                <span>{recipe.likes_count}</span>
              </button>

              <a
                href={lookLabUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-neutral-950 transition hover:bg-amber-400"
              >
                <span>Open in LookLab</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {recipe.description && (
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-300">
              {recipe.description}
            </p>
          )}

          {recipe.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {recipe.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-neutral-800 px-2.5 py-0.5 text-xs text-neutral-300"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {/* Copyable op1_ string */}
          <div className="rounded-xl border border-neutral-800 bg-neutral-950 p-3.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-400">
                LookLab Recipe Code (<code className="text-amber-300">op1_…</code>)
              </span>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1 rounded-md bg-neutral-800 px-2.5 py-1 text-xs font-medium text-neutral-200 transition hover:bg-neutral-700"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Code
                  </>
                )}
              </button>
            </div>
            <code className="block break-all font-mono text-[11px] text-neutral-400">
              {recipe.op1_code}
            </code>
          </div>
        </div>
      </div>
    </main>
  );
}
