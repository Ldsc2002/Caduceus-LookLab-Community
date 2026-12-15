import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useSampleImage } from '../context/SampleImageContext';
import { useRecipePreview } from '../hooks/useRecipePreview';
import { getAuthorDisplayName, getRecipeOrigin, type RecipeRecord } from '../lib/recipes';

interface RecipeCardProps {
  recipe: RecipeRecord;
  isLiked: boolean;
  onToggleLike: (recipe: RecipeRecord) => void;
}

export function RecipeCard({ recipe, isLiked, onToggleLike }: RecipeCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const { activeSample } = useSampleImage();
  const { previewUrl, loading, error } = useRecipePreview(
    recipe.id,
    recipe.op1_code,
    activeSample,
    cardRef,
    { maxWidth: 520 }
  );

  const origin = getRecipeOrigin(recipe);

  return (
    <article
      ref={cardRef}
      className="group flex flex-col overflow-hidden rounded-xl border border-neutral-800/80 bg-neutral-900/60 transition hover:border-neutral-700 hover:bg-neutral-900"
    >
      <Link to={`/recipe/${recipe.id}`} className="relative aspect-[4/3] w-full overflow-hidden bg-neutral-950">
        <span
          className={`absolute left-2.5 top-2.5 z-10 rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase backdrop-blur-md ${
            origin === 'ep7'
              ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
              : 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40'
          }`}
          title={`Originally created for ${origin === 'ep7' ? 'E-P7' : 'OM-3'}`}
        >
          {origin === 'ep7' ? 'E-P7' : 'OM-3'}
        </span>
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={recipe.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-neutral-900/80 text-xs text-neutral-500">
            {error ? (
              <span className="px-3 text-center text-red-400">Preview error</span>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-neutral-700 border-t-amber-400" />
                <span>{loading ? 'Rendering…' : 'Queued'}</span>
              </div>
            )}
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <Link
              to={`/recipe/${recipe.id}`}
              className="line-clamp-1 text-sm font-semibold text-neutral-100 transition hover:text-amber-300"
            >
              {recipe.title}
            </Link>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                onToggleLike(recipe);
              }}
              className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium transition ${
                isLiked
                  ? 'bg-rose-500/15 text-rose-400'
                  : 'text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200'
              }`}
              title={isLiked ? 'Unlike recipe' : 'Like recipe'}
            >
              <Heart className={`h-3.5 w-3.5 ${isLiked ? 'fill-current' : ''}`} />
              <span>{recipe.likes_count}</span>
            </button>
          </div>
          <p className="mt-0.5 text-xs text-neutral-400">
            by{' '}
            <Link
              to={`/user/${recipe.author}`}
              className="text-neutral-300 transition hover:text-amber-300 hover:underline"
            >
              {getAuthorDisplayName(recipe)}
            </Link>
          </p>
        </div>

        {recipe.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1">
            {recipe.tags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-neutral-800/80 px-1.5 py-0.5 text-[11px] text-neutral-400"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
