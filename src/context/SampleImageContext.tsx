import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { renderQueue } from '../engine/renderQueue';

export interface SampleImage {
  id: string;
  label: string;
  url: string;
  isCustom?: boolean;
}

const BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

export const CURATED_SAMPLES: SampleImage[] = [
  { id: 'portrait', label: 'Portrait', url: `${BASE}samples/portrait.jpg` },
  { id: 'taxi', label: 'Street', url: `${BASE}samples/taxi.jpg` },
  { id: 'meadow', label: 'Meadow', url: `${BASE}samples/meadow.jpg` },
  { id: 'forest', label: 'Foliage', url: `${BASE}samples/forest.jpg` },
  { id: 'bluehour', label: 'Blue Hour', url: `${BASE}samples/bluehour.jpg` },
  { id: 'neon', label: 'Night', url: `${BASE}samples/neon.jpg` },
];

interface SampleImageContextValue {
  samples: SampleImage[];
  activeSample: SampleImage;
  customSample: SampleImage | null;
  selectSample: (id: string) => void;
  setCustomPhoto: (file: File) => void;
  clearCustomPhoto: () => void;
}

const SampleImageContext = createContext<SampleImageContextValue | null>(null);

export function SampleImageProvider({ children }: { children: ReactNode }) {
  const [activeId, setActiveId] = useState<string>(CURATED_SAMPLES[0].id);
  const [customSample, setCustomSample] = useState<SampleImage | null>(null);
  const customUrlRef = useRef<string | null>(null);
  const customRevRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (customUrlRef.current) {
        URL.revokeObjectURL(customUrlRef.current);
      }
    };
  }, []);

  const setCustomPhoto = (file: File) => {
    if (customUrlRef.current) {
      URL.revokeObjectURL(customUrlRef.current);
    }
    if (customSample) {
      renderQueue.clearSample(customSample.id);
    }
    const url = URL.createObjectURL(file);
    customUrlRef.current = url;
    customRevRef.current += 1;
    const next: SampleImage = {
      id: `custom-${customRevRef.current}`,
      label: 'Your Photo',
      url,
      isCustom: true,
    };
    setCustomSample(next);
    setActiveId(next.id);
  };

  const clearCustomPhoto = () => {
    if (customUrlRef.current) {
      URL.revokeObjectURL(customUrlRef.current);
      customUrlRef.current = null;
    }
    if (customSample) {
      renderQueue.clearSample(customSample.id);
    }
    setCustomSample(null);
    setActiveId(CURATED_SAMPLES[0].id);
  };

  const samples = customSample ? [customSample, ...CURATED_SAMPLES] : CURATED_SAMPLES;
  const activeSample = samples.find((s) => s.id === activeId) ?? CURATED_SAMPLES[0];

  return (
    <SampleImageContext.Provider
      value={{
        samples,
        activeSample,
        customSample,
        selectSample: setActiveId,
        setCustomPhoto,
        clearCustomPhoto,
      }}
    >
      {children}
    </SampleImageContext.Provider>
  );
}

export function useSampleImage(): SampleImageContextValue {
  const ctx = useContext(SampleImageContext);
  if (!ctx) throw new Error('useSampleImage must be used within a SampleImageProvider');
  return ctx;
}
