import { useEffect, useState, type DragEvent, type FormEvent, type ChangeEvent } from 'react';
import { ImageUp, X, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSampleImage } from '../context/SampleImageContext';
import { useRecipePreview } from '../hooks/useRecipePreview';
import { extractRecipeFromJpeg, normalizeRecipeInput } from '../looklab/codec';
import { createRecipe, updateRecipe, type RecipeRecord } from '../lib/recipes';

interface SubmitRecipeModalProps {
  open: boolean;
  editingRecipe?: RecipeRecord | null;
  onClose: () => void;
  onSaved: (recipe: RecipeRecord) => void;
}

export function SubmitRecipeModal({
  open,
  editingRecipe,
  onClose,
  onSaved,
}: SubmitRecipeModalProps) {
  const { user } = useAuth();
  const { activeSample } = useSampleImage();

  const [rawInput, setRawInput] = useState('');
  const [normalizedCode, setNormalizedCode] = useState('');
  const [originCamera, setOriginCamera] = useState<'om3' | 'ep7'>('om3');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [exifNotice, setExifNotice] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingRecipe) {
      setRawInput(editingRecipe.op1_code);
      setNormalizedCode(editingRecipe.op1_code);
      const lowerTags = (editingRecipe.tags || []).map((t) => t.toLowerCase());
      setOriginCamera(lowerTags.includes('ep7') && !lowerTags.includes('om3') ? 'ep7' : 'om3');
      setTitle(editingRecipe.title);
      setDescription(editingRecipe.description || '');
      setTagsText((editingRecipe.tags || []).join(', '));
      setParseError(null);
      setExifNotice(null);
      setSubmitError(null);
    } else {
      setRawInput('');
      setNormalizedCode('');
      setOriginCamera('om3');
      setTitle('');
      setDescription('');
      setTagsText('');
      setParseError(null);
      setExifNotice(null);
      setSubmitError(null);
    }
  }, [open, editingRecipe]);

  const { previewUrl, loading: previewLoading } = useRecipePreview(
    normalizedCode ? `draft-${normalizedCode.slice(0, 16)}` : '',
    normalizedCode,
    activeSample,
    undefined,
    { maxWidth: 480, eager: true }
  );

  if (!open) return null;

  const handleCodeChange = async (value: string) => {
    setRawInput(value);
    setExifNotice(null);
    if (!value.trim()) {
      setNormalizedCode('');
      setParseError(null);
      return;
    }
    try {
      const { code, look, source } = await normalizeRecipeInput(value);
      setNormalizedCode(code);
      setOriginCamera(source === 'ep7' ? 'ep7' : 'om3');
      setParseError(null);
      if (source === 'ep7') {
        setExifNotice(
          look.kind === 'mono'
            ? 'Detected E-P7 monochrome share code (E-P7 only).'
            : 'Detected E-P7 share code — calibrated for OM-3 & E-P7 compatibility.'
        );
      }
      if (!title.trim() && look.name) {
        setTitle(look.name);
      }
    } catch (err: unknown) {
      setNormalizedCode('');
      setParseError(err instanceof Error ? err.message : 'Invalid recipe code');
    }
  };

  const handleJpegFile = async (file: File) => {
    setParseError(null);
    setExifNotice(null);
    try {
      const { code, look } = await extractRecipeFromJpeg(file);
      setRawInput(code);
      setNormalizedCode(code);
      if (!title.trim() && look.name) {
        setTitle(look.name);
      }
      setExifNotice(
        `Extracted "${look.name || 'Caduceus recipe'}" from EXIF. Your JPEG was discarded and never uploaded.`
      );
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'Could not extract EXIF recipe');
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleJpegFile(file);
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void handleJpegFile(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!normalizedCode) {
      setSubmitError('Please provide a valid op1_… recipe link/code or Caduceus JPEG.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const rawTags = tagsText
        .split(',')
        .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
        .filter((t) => t && t !== 'om3' && t !== 'ep7');
      const tags = Array.from(new Set([originCamera, ...rawTags])).slice(0, 8);

      const payload = {
        title: title.trim(),
        description: description.trim(),
        op1_code: normalizedCode,
        tags,
      };

      const saved = editingRecipe
        ? await updateRecipe(editingRecipe.id, payload)
        : await createRecipe(
            payload,
            user.id,
            (user.name as string) || (user.email as string)?.split('@')[0] || 'Photographer'
          );

      onSaved(saved);
      onClose();
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save recipe');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
      <div className="my-8 w-full max-w-2xl rounded-2xl border border-neutral-800 bg-neutral-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-neutral-100">
            {editingRecipe ? 'Edit Recipe' : 'Submit a Film Recipe'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* EXIF Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center transition ${
              isDragging
                ? 'border-amber-400 bg-amber-500/10'
                : 'border-neutral-700 bg-neutral-950/60 hover:border-neutral-600'
            }`}
          >
            <ImageUp className="mb-1.5 h-6 w-6 text-amber-400" />
            <p className="text-xs font-medium text-neutral-200">
              Drag & drop a Caduceus OM-3 JPEG to auto-extract its EXIF recipe
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              Processed locally in your browser — your photo is never uploaded.
            </p>
            <label className="mt-2 cursor-pointer rounded-md bg-neutral-800 px-2.5 py-1 text-xs font-medium text-neutral-200 hover:bg-neutral-700">
              Choose JPEG
              <input
                type="file"
                accept="image/jpeg"
                className="hidden"
                onChange={handleFileInput}
              />
            </label>
          </div>

          {exifNotice && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{exifNotice}</span>
            </div>
          )}

          {/* op1_ or E-P7 code input */}
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-300">
              OM-3 <code className="text-amber-300">op1_…</code> Link/Code or E-P7 Share Code
            </label>
            <textarea
              rows={2}
              required
              value={rawInput}
              onChange={(e) => void handleCodeChange(e.target.value)}
              placeholder="Paste an OM-3 LookLab link (…#op1_…), an E-P7 share code/link, or an om3.1. photo code"
              className="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 font-mono text-xs text-neutral-100 placeholder-neutral-500 outline-none focus:border-amber-500/60"
            />
            {parseError && <p className="mt-1 text-xs text-red-400">{parseError}</p>}
          </div>

          {/* Live Preview */}
          {normalizedCode && (
            <div className="overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950">
              <div className="flex items-center justify-between border-b border-neutral-800 px-3 py-1.5 text-[11px] text-neutral-400">
                <span>Live Preview ({activeSample.label})</span>
                {previewLoading && <span className="text-amber-400">Rendering…</span>}
              </div>
              <div className="aspect-[16/9] w-full bg-neutral-950">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Recipe preview"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-neutral-500">
                    Rendering preview…
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-300">Title</label>
              <input
                type="text"
                required
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Warm Kodak Gold 200"
                className="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 outline-none focus:border-amber-500/60"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-300">
                Tags (comma-separated)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="warm, street, film, portrait"
                className="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 outline-none focus:border-amber-500/60"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-300">
              Notes / Description
            </label>
            <textarea
              rows={2}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Best lighting conditions, white balance tips, or film inspiration…"
              className="w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 outline-none focus:border-amber-500/60"
            />
          </div>

          {submitError && (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {submitError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-neutral-700 px-4 py-2 text-xs font-medium text-neutral-300 hover:bg-neutral-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !normalizedCode}
              className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-neutral-950 transition hover:bg-amber-400 disabled:opacity-50"
            >
              {submitting ? 'Saving…' : editingRecipe ? 'Save Changes' : 'Publish Recipe'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
