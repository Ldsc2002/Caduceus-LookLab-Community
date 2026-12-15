import type { RecordModel } from 'pocketbase';
import { pb } from './pb';

export interface RecipeRecord extends RecordModel {
  title: string;
  description: string;
  op1_code: string;
  camera?: 'om3' | 'ep7';
  tags: string[];
  author: string;
  author_name: string;
  likes_count: number;
  expand?: {
    author?: {
      id: string;
      name?: string;
      username?: string;
      email?: string;
    };
  };
}

export interface LikeRecord extends RecordModel {
  recipe: string;
  user: string;
}

export interface RecipeInput {
  title: string;
  description: string;
  op1_code: string;
  camera: 'om3' | 'ep7';
  tags: string[];
}

export type SortMode = 'newest' | 'most_liked';

export function getAuthorDisplayName(recipe: RecipeRecord): string {
  if (recipe.author_name?.trim()) return recipe.author_name.trim();
  const expanded = recipe.expand?.author;
  if (expanded?.name?.trim()) return expanded.name.trim();
  if (expanded?.username?.trim()) return expanded.username.trim();
  return 'Anonymous';
}

export function getRecipeOrigin(recipe: RecipeRecord): 'om3' | 'ep7' {
  if (recipe.camera === 'ep7') return 'ep7';
  if (recipe.camera === 'om3') return 'om3';
  return 'om3';
}

export async function listRecipes(sort: SortMode = 'newest'): Promise<RecipeRecord[]> {
  const sortExpr = sort === 'most_liked' ? '-likes_count,-created' : '-created';
  const records = await pb.collection('recipes').getFullList<RecipeRecord>({
    sort: sortExpr,
    expand: 'author',
  });
  return records.map((r) => ({
    ...r,
    tags: Array.isArray(r.tags) ? r.tags : [],
    likes_count: typeof r.likes_count === 'number' ? r.likes_count : 0,
  }));
}

export async function listUserRecipes(userId: string): Promise<RecipeRecord[]> {
  const records = await pb.collection('recipes').getFullList<RecipeRecord>({
    filter: `author = "${userId}"`,
    sort: '-created',
    expand: 'author',
  });
  return records.map((r) => ({
    ...r,
    tags: Array.isArray(r.tags) ? r.tags : [],
    likes_count: typeof r.likes_count === 'number' ? r.likes_count : 0,
  }));
}

export async function getRecipe(id: string): Promise<RecipeRecord> {
  const record = await pb.collection('recipes').getOne<RecipeRecord>(id, {
    expand: 'author',
  });
  return {
    ...record,
    tags: Array.isArray(record.tags) ? record.tags : [],
    likes_count: typeof record.likes_count === 'number' ? record.likes_count : 0,
  };
}

export async function createRecipe(input: RecipeInput, userId: string, authorName: string): Promise<RecipeRecord> {
  return pb.collection('recipes').create<RecipeRecord>({
    ...input,
    author: userId,
    author_name: authorName,
    likes_count: 0,
  });
}

export async function updateRecipe(id: string, input: RecipeInput): Promise<RecipeRecord> {
  return pb.collection('recipes').update<RecipeRecord>(id, input);
}

export async function deleteRecipe(id: string): Promise<void> {
  await pb.collection('recipes').delete(id);
}

export async function getUserLikedRecipeIds(userId: string): Promise<Map<string, string>> {
  const likes = await pb.collection('likes').getFullList<LikeRecord>({
    filter: `user = "${userId}"`,
  });
  const map = new Map<string, string>();
  for (const like of likes) {
    map.set(like.recipe, like.id);
  }
  return map;
}

export async function listLikedRecipes(
  userId: string
): Promise<{ recipes: RecipeRecord[]; likedMap: Map<string, string> }> {
  const likes = await pb.collection('likes').getFullList<
    LikeRecord & { expand?: { recipe?: RecipeRecord } }
  >({
    filter: `user = "${userId}"`,
    sort: '-created',
    expand: 'recipe,recipe.author',
  });

  const recipes: RecipeRecord[] = [];
  const likedMap = new Map<string, string>();

  for (const like of likes) {
    likedMap.set(like.recipe, like.id);
    const rec = like.expand?.recipe;
    if (rec) {
      recipes.push({
        ...rec,
        tags: Array.isArray(rec.tags) ? rec.tags : [],
        likes_count: typeof rec.likes_count === 'number' ? rec.likes_count : 0,
      });
    }
  }

  return { recipes, likedMap };
}

export async function toggleRecipeLike(
  recipeId: string,
  userId: string,
  existingLikeId?: string
): Promise<{ liked: boolean; likeId?: string; delta: number }> {
  if (existingLikeId) {
    await pb.collection('likes').delete(existingLikeId);
    return { liked: false, delta: -1 };
  }
  const created = await pb.collection('likes').create<LikeRecord>({
    recipe: recipeId,
    user: userId,
  });
  return { liked: true, likeId: created.id, delta: 1 };
}
