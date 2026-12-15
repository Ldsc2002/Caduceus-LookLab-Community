import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  Check,
  Columns2,
  Copy,
  Download,
  ExternalLink,
  Heart,
  ImageDown,
  Info,
  Pencil,
  Share2,
  Trash2,
} from 'lucide-react';
import { BeforeAfterSlider } from '../components/BeforeAfterSlider';
import { ShareRecipeModal } from '../components/ShareRecipeModal';
import { exportRecipeImage } from '../engine/exportCard';
import { useAuth } from '../context/AuthContext';
import { useSampleImage } from '../context/SampleImageContext';
import { useRecipePreview } from '../hooks/useRecipePreview';
import {
  decodeOp1,
  encodeEp7Code,
  getEp7LookLabUrl,
  getLookLabUrl,
  getRecipeCompatibility,
  toEp7Look,
} from '../looklab/codec';
import { RecipeSettingsPanel } from '../components/RecipeSettingsPanel';
import type { Look } from '../looklab/pack';
import {
  deleteRecipe,
  getAuthorDisplayName,
  getRecipe,
  getRecipeOrigin,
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
  const [parsedLook, setParsedLook] = useState<Look | null>(null);
  const [previewCamera, setPreviewCamera] = useState<'om3' | 'ep7'>('om3');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<'om3' | 'ep7' | null>(null);
  const [likeId, setLikeId] = useState<string | undefined>(undefined);
  const [deleting, setDeleting] = useState(false);
  const [exportingImage, setExportingImage] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError(null);
    getRecipe(id)
      .then(async (rec) => {
        if (!active) return;
        setRecipe(rec);
        try {
          const look = await decodeOp1(rec.op1_code);
          if (!active) return;
          setParsedLook(look);
          setPreviewCamera(look.kind === 'mono' ? 'ep7' : 'om3');
        } catch {
          if (active) setParsedLook(null);
        }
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

  const compatibility = useMemo(
    () => (parsedLook ? getRecipeCompatibility(parsedLook) : null),
    [parsedLook]
  );

  const ep7Export = useMemo(() => {
    if (!parsedLook) return null;
    try {
      return encodeEp7Code(parsedLook);
    } catch {
      return null;
    }
  }, [parsedLook]);

  const { previewUrl, loading: renderLoading } = useRecipePreview(
    recipe?.id ?? '',
    recipe?.op1_code ?? '',
    activeSample,
    undefined,
    { maxWidth: 1200, eager: true, camera: previewCamera }
  );

  const handleCopy = async (text: string, field: 'om3' | 'ep7') => {
    await navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1800);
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

  const handleDownload = async (framed: boolean) => {
    if (!recipe || !previewUrl || !parsedLook) return;
    setExportingImage(true);
    try {
      const effectiveLook = previewCamera === 'ep7' ? toEp7Look(parsedLook) : parsedLook;
      await exportRecipeImage({
        previewUrl,
        title: recipe.title,
        author: getAuthorDisplayName(recipe),
        camera: previewCamera,
        look: effectiveLook,
        framed,
      });
    } finally {
      setExportingImage(false);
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
  const origin = getRecipeOrigin(recipe);
  const lookLabUrl = getLookLabUrl(recipe.op1_code);
  const ep7LookLabUrl = ep7Export ? getEp7LookLabUrl(ep7Export.code) : null;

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

      {/* Preview container with Before/After Split Slider + Camera toggle */}
      <div className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900/60">
        <div className="relative aspect-[16/10] w-full bg-neutral-950">
          {previewUrl ? (
            <BeforeAfterSlider
              beforeSrc={activeSample.url}
              afterSrc={previewUrl}
              beforeLabel="Before"
              afterLabel={`After (${previewCamera === 'ep7' ? 'E-P7' : 'OM-3'})`}
              alt={recipe.title}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-neutral-500">
              {renderLoading ? 'Rendering full-resolution preview…' : 'Loading preview…'}
            </div>
          )}

          {compatibility?.om3 && compatibility?.ep7 && (
            <div className="absolute bottom-3 left-3 z-10 inline-flex items-center rounded-lg border border-neutral-700/80 bg-neutral-950/85 p-0.5 text-xs backdrop-blur-md">
              <button
                type="button"
                onClick={() => setPreviewCamera('om3')}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  previewCamera === 'om3'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                OM-3
              </button>
              <button
                type="button"
                onClick={() => setPreviewCamera('ep7')}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  previewCamera === 'ep7'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                E-P7
              </button>
            </div>
          )}
        </div>

        <div className="space-y-5 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-bold tracking-tight text-neutral-100">
                  {recipe.title}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                    origin === 'ep7'
                      ? 'bg-sky-500/15 text-sky-300 ring-sky-500/30'
                      : 'bg-amber-500/15 text-amber-300 ring-amber-500/30'
                  }`}
                >
                  <Camera className="h-3 w-3" />
                  Originally for {origin === 'ep7' ? 'E-P7' : 'OM-3'}
                </span>
              </div>
              <p className="mt-1 text-sm text-neutral-400">
                by{' '}
                <Link
                  to={`/user/${recipe.author}`}
                  className="text-neutral-200 transition hover:text-amber-300 hover:underline"
                >
                  {getAuthorDisplayName(recipe)}
                </Link>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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

              <Link
                to={`/compare/${recipe.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-700 bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-neutral-200 transition hover:border-neutral-600 hover:bg-neutral-800"
              >
                <Columns2 className="h-3.5 w-3.5" />
                <span>Compare</span>
              </Link>

              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-700 bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-neutral-200 transition hover:border-neutral-600 hover:bg-neutral-800"
                title="Share link or QR code"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
              </button>

              {previewUrl && parsedLook && (
                <div className="inline-flex items-center overflow-hidden rounded-lg border border-neutral-700 bg-neutral-900">
                  <button
                    type="button"
                    disabled={exportingImage}
                    onClick={() => void handleDownload(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-neutral-200 transition hover:bg-neutral-800 disabled:opacity-50"
                    title="Download framed Recipe Card with title, author, and key settings"
                  >
                    <ImageDown className="h-3.5 w-3.5" />
                    <span>Recipe Card</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingImage}
                    onClick={() => void handleDownload(false)}
                    className="border-l border-neutral-700 px-2.5 py-2 text-neutral-300 transition hover:bg-neutral-800 hover:text-neutral-100 disabled:opacity-50"
                    title="Download clean graded photo"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {compatibility?.om3 !== false && (
                <a
                  href={lookLabUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-neutral-950 transition hover:bg-amber-400"
                >
                  <span>Open in OM-3 LookLab</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}

              {ep7LookLabUrl && (
                <a
                  href={ep7LookLabUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
                >
                  <span>Open in E-P7 LookLab</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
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

          {parsedLook && (
            <RecipeSettingsPanel
              look={previewCamera === 'ep7' ? toEp7Look(parsedLook) : parsedLook}
              camera={previewCamera}
            />
          )}

          {/* Share Codes */}
          <div className="grid gap-3 md:grid-cols-2">
            {compatibility?.om3 !== false && (
              <div className="rounded-xl border border-neutral-800 bg-neutral-950 p-3.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-300">
                    OM-3 LookLab Code (<code className="text-amber-300">op1_…</code>)
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(recipe.op1_code, 'om3')}
                    className="inline-flex items-center gap-1 rounded-md bg-neutral-800 px-2.5 py-1 text-xs font-medium text-neutral-200 transition hover:bg-neutral-700"
                  >
                    {copiedField === 'om3' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <code className="block break-all font-mono text-[11px] text-neutral-400">
                  {recipe.op1_code}
                </code>
              </div>
            )}

            {ep7Export && (
              <div className="rounded-xl border border-neutral-800 bg-neutral-950 p-3.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-300">
                    E-P7 Share Code (<code className="text-sky-300">caduceus-ep7</code>)
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(ep7Export.code, 'ep7')}
                    className="inline-flex items-center gap-1 rounded-md bg-neutral-800 px-2.5 py-1 text-xs font-medium text-neutral-200 transition hover:bg-neutral-700"
                  >
                    {copiedField === 'ep7' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <code className="block break-all font-mono text-[11px] text-neutral-400">
                  {ep7Export.code}
                </code>
                {ep7Export.dropped.length > 0 && (
                  <p className="mt-2 flex items-start gap-1.5 text-[11px] text-neutral-500">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400/80" />
                    <span>
                      OM-3-only settings omitted on E-P7: {ep7Export.dropped.join(', ')}.
                    </span>
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      <ShareRecipeModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={recipe.title}
        recipeUrl={window.location.href}
        om3LookLabUrl={compatibility?.om3 !== false ? lookLabUrl : null}
        ep7LookLabUrl={ep7LookLabUrl}
      />
    </main>
  );
}
