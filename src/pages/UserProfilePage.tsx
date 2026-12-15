import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Heart, User } from 'lucide-react';
import { RecipeCard } from '../components/RecipeCard';
import { useAuth } from '../context/AuthContext';
import {
  getAuthorDisplayName,
  getUserLikedRecipeIds,
  listUserRecipes,
  toggleRecipeLike,
  type RecipeRecord,
} from '../lib/recipes';

interface UserProfilePageProps {
  refreshKey: number;
  onRequireAuth: () => void;
}

export function UserProfilePage({ refreshKey, onRequireAuth }: UserProfilePageProps) {
  const { id } = useParams<{ id: string }>();
  const { user, isAuthenticated } = useAuth();

  const [recipes, setRecipes] = useState<RecipeRecord[]>([]);
  const [likedMap, setLikedMap] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError(null);
    listUserRecipes(id)
      .then((list) => {
        if (!active) return;
        setRecipes(list);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load author recipes');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, refreshKey]);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setLikedMap(new Map());
      return;
    }
    let active = true;
    getUserLikedRecipeIds(user.id)
      .then((map) => {
        if (active) setLikedMap(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated, user]);

  const authorName = useMemo(() => {
    if (recipes.length > 0) return getAuthorDisplayName(recipes[0]);
    if (user && user.id === id) return (user.name as string) || 'Photographer';
    return 'Photographer';
  }, [recipes, user, id]);

  const totalLikes = useMemo(
    () => recipes.reduce((sum, r) => sum + (r.likes_count || 0), 0),
    [recipes]
  );

  const handleToggleLike = async (recipe: RecipeRecord) => {
    if (!isAuthenticated || !user) {
      onRequireAuth();
      return;
    }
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

  const isOwnProfile = Boolean(isAuthenticated && user && user.id === id);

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
          <div className="mt-2 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-neutral-100">
                {loading ? 'Loading…' : authorName}
              </h2>
              {!loading && (
                <div className="mt-0.5 flex items-center gap-3 text-xs text-neutral-400">
                  <span>
                    {recipes.length} {recipes.length === 1 ? 'recipe' : 'recipes'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Heart className="h-3 w-3 text-rose-400" />
                    {totalLikes} {totalLikes === 1 ? 'like' : 'likes'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {isOwnProfile && (
          <Link
            to="/my-recipes"
            className="rounded-lg border border-neutral-800 bg-neutral-900 px-3.5 py-2 text-xs font-medium text-neutral-200 transition hover:border-neutral-700 hover:bg-neutral-800"
          >
            Manage in My Recipes
          </Link>
        )}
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
          <p className="text-sm font-medium text-neutral-300">No published recipes yet</p>
          <p className="mt-1 text-xs text-neutral-500">
            This photographer hasn&apos;t shared any Caduceus looks yet.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              isLiked={likedMap.has(recipe.id)}
              onToggleLike={handleToggleLike}
            />
          ))}
        </div>
      )}
    </main>
  );
}
