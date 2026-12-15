import { useEffect, useState, type RefObject } from 'react';
import { renderQueue } from '../engine/renderQueue';
import type { SampleImage } from '../context/SampleImageContext';

export interface UseRecipePreviewOptions {
  maxWidth?: number;
  eager?: boolean;
}

export interface UseRecipePreviewResult {
  previewUrl: string | null;
  loading: boolean;
  error: string | null;
}

export function useRecipePreview(
  recipeId: string,
  op1Code: string,
  activeSample: SampleImage,
  targetRef?: RefObject<HTMLElement | null>,
  options?: UseRecipePreviewOptions
): UseRecipePreviewResult {
  const maxWidth = options?.maxWidth ?? 520;
  const eager = options?.eager ?? false;

  const [isVisible, setIsVisible] = useState(eager);
  const [previewUrl, setPreviewUrl] = useState<string | null>(() => {
    if (!op1Code) return null;
    return (
      renderQueue.getCached({
        recipeId,
        op1Code,
        sampleId: activeSample.id,
        sampleUrl: activeSample.url,
        maxWidth,
      }) ?? null
    );
  });
  const [loading, setLoading] = useState<boolean>(!previewUrl && !!op1Code);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (eager) {
      setIsVisible(true);
      return;
    }
    const el = targetRef?.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true);
          }
        }
      },
      { rootMargin: '200px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [eager, targetRef]);

  useEffect(() => {
    if (!op1Code) {
      setPreviewUrl(null);
      setLoading(false);
      setError(null);
      return;
    }

    const req = {
      recipeId,
      op1Code,
      sampleId: activeSample.id,
      sampleUrl: activeSample.url,
      maxWidth,
    };

    const cached = renderQueue.getCached(req);
    if (cached) {
      setPreviewUrl(cached);
      setLoading(false);
      setError(null);
      return;
    }

    if (!isVisible) return;

    setLoading(true);
    setError(null);

    let active = true;
    const { promise, cancel } = renderQueue.enqueue(req);
    promise
      .then((url) => {
        if (!active) return;
        setPreviewUrl(url);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Preview render failed');
        setLoading(false);
      });

    return () => {
      active = false;
      cancel();
    };
  }, [recipeId, op1Code, activeSample.id, activeSample.url, maxWidth, isVisible]);

  return { previewUrl, loading, error };
}
