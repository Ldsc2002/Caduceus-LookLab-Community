import { Link, useLocation } from 'react-router-dom';
import { Aperture, BookMarked, LogIn, LogOut, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SceneSwitcher } from './SceneSwitcher';

interface HeaderProps {
  onOpenSubmit: () => void;
  onOpenAuth: () => void;
}

export function Header({ onOpenSubmit, onOpenAuth }: HeaderProps) {
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const onMyRecipes = location.pathname === '/my-recipes';

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-800/80 bg-neutral-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 text-neutral-100 hover:opacity-90">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
              <Aperture className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight sm:text-base">
                Caduceus LookLab <span className="text-amber-400">Community</span>
              </h1>
              <p className="hidden text-[11px] text-neutral-400 sm:block">
                OM-3 film recipes rendered live in your browser
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={isAuthenticated ? onOpenSubmit : onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-neutral-950 transition hover:bg-amber-400 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Submit Recipe</span>
            </button>

            {isAuthenticated ? (
              <>
                <Link
                  to="/my-recipes"
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition sm:text-sm ${
                    onMyRecipes
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                      : 'border-neutral-800 bg-neutral-900 text-neutral-200 hover:border-neutral-700 hover:bg-neutral-800'
                  }`}
                >
                  <BookMarked className="h-4 w-4" />
                  <span className="hidden sm:inline">My Recipes</span>
                </Link>
                <div className="flex items-center gap-2 rounded-lg border border-neutral-800 bg-neutral-900 px-2.5 py-1.5">
                  <span className="max-w-[120px] truncate text-xs text-neutral-300">
                    {(user?.name as string) || (user?.email as string) || 'Account'}
                  </span>
                  <button
                    type="button"
                    onClick={logout}
                    className="text-neutral-400 transition hover:text-neutral-100"
                    title="Sign out"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-neutral-200 transition hover:border-neutral-700 hover:bg-neutral-800 sm:text-sm"
              >
                <LogIn className="h-4 w-4" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-neutral-900 pt-2">
          <SceneSwitcher />
        </div>
      </div>
    </header>
  );
}
