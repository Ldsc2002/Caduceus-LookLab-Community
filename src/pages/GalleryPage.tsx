import { useEffect, useMemo, useState } from 'react';
import { FilterBar, type CameraFilter } from '../components/FilterBar';
import { RecipeCard } from '../components/RecipeCard';
import { useAuth } from '../context/AuthContext';
import {
  getAuthorDisplayName,
  getRecipeOrigin,
  getUserLikedRecipeIds,
  listRecipes,
  toggleRecipeLike,
  type RecipeRecord,
  type SortMode,
} from '../lib/recipes';

interface GalleryPageProps {
  refreshKey: number;
  onRequireAuth: () => void;
}

export function GalleryPage({ refreshKey, onRequireAuth }: GalleryPageProps) {
  const { user, isAuthenticated } = useAuth();
  const [recipes, setRecipes] = useState<RecipeRecord[]>([]);
  const [likedMap, setLikedMap] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [cameraFilter, setCameraFilter] = useState<CameraFilter>('all');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [sort, setSort] = useState<SortMode>('newest');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    listRecipes(sort)
      .then((data) => {
        if (!active) return;
        setRecipes(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to connect to PocketBase. Check VITE_PB_URL in .env.'
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sort, refreshKey]);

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

  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of recipes) {
      for (const tag of r.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 16)
      .map(([tag]) => tag);
  }, [recipes]);

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipes.filter((r) => {
      if (cameraFilter !== 'all' && getRecipeOrigin(r) !== cameraFilter) return false;
      if (selectedTag && !r.tags.includes(selectedTag)) return false;
      if (!q) return true;
      const author = getAuthorDisplayName(r).toLowerCase();
      return (
        r.title.toLowerCase().includes(q) ||
        author.includes(q) ||
        r.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [recipes, search, cameraFilter, selectedTag]);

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

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <FilterBar
        search={search}
        onSearchChange={setSearch}
        cameraFilter={cameraFilter}
        onCameraFilterChange={setCameraFilter}
        selectedTag={selectedTag}
        onSelectTag={setSelectedTag}
        availableTags={availableTags}
        sort={sort}
        onSortChange={setSort}
      />

      {loading ? (
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="aspect-[4/3] animate-pulse rounded-xl border border-neutral-800 bg-neutral-900/60"
            />
          ))}
        </div>
      ) : error ? (
        <div className="mt-10 rounded-xl border border-amber-500/30 bg-amber-500/10 p-6 text-center">
          <p className="text-sm font-medium text-amber-200">Could not load recipes</p>
          <p className="mt-1 text-xs text-neutral-400">{error}</p>
        </div>
      ) : filteredRecipes.length === 0 ? (
        <div className="mt-12 rounded-xl border border-neutral-800 bg-neutral-900/40 p-10 text-center">
          <p className="text-sm font-medium text-neutral-300">No recipes found</p>
          <p className="mt-1 text-xs text-neutral-500">
            Try adjusting your search or be the first to submit a Caduceus OM-3 recipe.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredRecipes.map((recipe) => (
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
