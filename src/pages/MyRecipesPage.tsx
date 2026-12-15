import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { RecipeCard } from '../components/RecipeCard';
import { useAuth } from '../context/AuthContext';
import {
  deleteRecipe,
  getUserLikedRecipeIds,
  listUserRecipes,
  toggleRecipeLike,
  type RecipeRecord,
} from '../lib/recipes';

interface MyRecipesPageProps {
  refreshKey: number;
  onEdit: (recipe: RecipeRecord) => void;
  onCreate: () => void;
  onRequireAuth: () => void;
}

export function MyRecipesPage({
  refreshKey,
  onEdit,
  onCreate,
  onRequireAuth,
}: MyRecipesPageProps) {
  const { user, isAuthenticated } = useAuth();
  const [recipes, setRecipes] = useState<RecipeRecord[]>([]);
  const [likedMap, setLikedMap] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setRecipes([]);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([listUserRecipes(user.id), getUserLikedRecipeIds(user.id)])
      .then(([userRecipes, likes]) => {
        if (!active) return;
        setRecipes(userRecipes);
        setLikedMap(likes);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load your recipes');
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
      setLikedMap((prev) => {
        const next = new Map(prev);
        if (res.liked && res.likeId) next.set(recipe.id, res.likeId);
        else next.delete(recipe.id);
        return next;
      });
      setRecipes((prev) =>
        prev.map((r) =>
          r.id === recipe.id ? { ...r, likes_count: Math.max(0, r.likes_count + res.delta) } : r
        )
      );
    } catch {
      // Ignore transient like errors
    }
  };

  const handleDelete = async (recipe: RecipeRecord) => {
    if (!window.confirm(`Delete "${recipe.title}"? This cannot be undone.`)) return;
    setDeletingId(recipe.id);
    try {
      await deleteRecipe(recipe.id);
      setRecipes((prev) => prev.filter((r) => r.id !== recipe.id));
    } finally {
      setDeletingId(null);
    }
  };

  if (!isAuthenticated || !user) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-10 text-center">
          <h2 className="text-lg font-semibold text-neutral-100">Sign in to view your recipes</h2>
          <p className="mt-1.5 text-sm text-neutral-400">
            Track, edit, and manage all the Caduceus OM-3 recipes you have published.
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
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 transition hover:text-neutral-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Gallery
          </Link>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-neutral-100">
            My Published Recipes
          </h2>
          <p className="mt-0.5 text-xs text-neutral-400">
            {loading ? 'Loading…' : `${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'} published`}
          </p>
        </div>

        <button
          type="button"
          onClick={onCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-neutral-950 transition hover:bg-amber-400"
        >
          <Plus className="h-4 w-4" />
          New Recipe
        </button>
      </div>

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
          <p className="text-sm font-medium text-neutral-200">You haven&apos;t published any recipes yet</p>
          <p className="mt-1 text-xs text-neutral-500">
            Paste a LookLab <code className="text-amber-300">op1_…</code> code or drop a Caduceus JPEG to share your first look.
          </p>
          <button
            type="button"
            onClick={onCreate}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-neutral-950 transition hover:bg-amber-400"
          >
            <Plus className="h-4 w-4" />
            Submit Your First Recipe
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map((recipe) => (
            <div key={recipe.id} className="flex flex-col gap-2">
              <RecipeCard
                recipe={recipe}
                isLiked={likedMap.has(recipe.id)}
                onToggleLike={handleToggleLike}
              />
              <div className="flex items-center justify-end gap-2 px-1">
                <button
                  type="button"
                  onClick={() => onEdit(recipe)}
                  className="inline-flex items-center gap-1 rounded-md border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-xs font-medium text-neutral-300 transition hover:border-neutral-700 hover:text-neutral-100"
                >
                  <Pencil className="h-3 w-3" />
                  Edit
                </button>
                <button
                  type="button"
                  disabled={deletingId === recipe.id}
                  onClick={() => void handleDelete(recipe)}
                  className="inline-flex items-center gap-1 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
