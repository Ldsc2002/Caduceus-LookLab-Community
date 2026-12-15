import { useState } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SampleImageProvider } from './context/SampleImageContext';
import { Header } from './components/Header';
import { AuthModal } from './components/AuthModal';
import { SubmitRecipeModal } from './components/SubmitRecipeModal';
import { GalleryPage } from './pages/GalleryPage';
import { RecipeDetailPage } from './pages/RecipeDetailPage';
import { MyRecipesPage } from './pages/MyRecipesPage';
import { SavedRecipesPage } from './pages/SavedRecipesPage';
import { ComparePage } from './pages/ComparePage';
import { UserProfilePage } from './pages/UserProfilePage';
import type { RecipeRecord } from './lib/recipes';

export function App() {
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<RecipeRecord | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleOpenCreate = () => {
    setEditingRecipe(null);
    setSubmitModalOpen(true);
  };

  const handleOpenEdit = (recipe: RecipeRecord) => {
    setEditingRecipe(recipe);
    setSubmitModalOpen(true);
  };

  const handleSaved = () => {
    setRefreshKey((k) => k + 1);
  };

  return (
    <HashRouter>
      <AuthProvider>
        <SampleImageProvider>
          <div className="min-h-screen bg-neutral-950 text-neutral-100">
            <Header
              onOpenSubmit={handleOpenCreate}
              onOpenAuth={() => setAuthModalOpen(true)}
            />

            <Routes>
              <Route
                path="/"
                element={
                  <GalleryPage
                    refreshKey={refreshKey}
                    onRequireAuth={() => setAuthModalOpen(true)}
                  />
                }
              />
              <Route
                path="/recipe/:id"
                element={
                  <RecipeDetailPage
                    refreshKey={refreshKey}
                    onEdit={handleOpenEdit}
                    onRequireAuth={() => setAuthModalOpen(true)}
                  />
                }
              />
              <Route
                path="/my-recipes"
                element={
                  <MyRecipesPage
                    refreshKey={refreshKey}
                    onEdit={handleOpenEdit}
                    onCreate={handleOpenCreate}
                    onRequireAuth={() => setAuthModalOpen(true)}
                  />
                }
              />
              <Route
                path="/saved"
                element={
                  <SavedRecipesPage
                    refreshKey={refreshKey}
                    onRequireAuth={() => setAuthModalOpen(true)}
                  />
                }
              />
              <Route path="/compare/:idA" element={<ComparePage />} />
              <Route path="/compare/:idA/:idB" element={<ComparePage />} />
              <Route
                path="/user/:id"
                element={
                  <UserProfilePage
                    refreshKey={refreshKey}
                    onRequireAuth={() => setAuthModalOpen(true)}
                  />
                }
              />
            </Routes>

            <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
            <SubmitRecipeModal
              open={submitModalOpen}
              editingRecipe={editingRecipe}
              onClose={() => setSubmitModalOpen(false)}
              onSaved={handleSaved}
            />
          </div>
        </SampleImageProvider>
      </AuthProvider>
    </HashRouter>
  );
}

export default App;
