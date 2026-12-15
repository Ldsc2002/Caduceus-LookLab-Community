import { useRef, type ChangeEvent } from 'react';
import { Upload, X } from 'lucide-react';
import { useSampleImage } from '../context/SampleImageContext';

export function SceneSwitcher() {
  const { samples, activeSample, selectSample, setCustomPhoto, clearCustomPhoto } = useSampleImage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      setCustomPhoto(file);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="flex items-center gap-1 overflow-x-auto py-0.5">
        {samples.map((sample) => {
          const isActive = sample.id === activeSample.id;
          return (
            <div key={sample.id} className="relative flex items-center">
              <button
                type="button"
                onClick={() => selectSample(sample.id)}
                className={`group flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-medium transition ${
                  isActive
                    ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                    : 'border-neutral-800 bg-neutral-900 text-neutral-300 hover:border-neutral-700 hover:text-neutral-100'
                }`}
                title={`Preview all recipes on ${sample.label}`}
              >
                <img
                  src={sample.url}
                  alt={sample.label}
                  className="h-4 w-4 rounded-full object-cover"
                />
                <span>{sample.label}</span>
              </button>
              {sample.isCustom && (
                <button
                  type="button"
                  onClick={clearCustomPhoto}
                  className="ml-0.5 rounded-full p-0.5 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100"
                  title="Remove your local photo"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png"
        className="hidden"
        onChange={handleFileChange}
      />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-neutral-700 bg-neutral-900/70 px-2.5 py-1 text-xs font-medium text-neutral-300 transition hover:border-amber-400/60 hover:text-amber-200"
        title="Load a local JPEG/PNG into browser memory only (never uploaded)"
      >
        <Upload className="h-3.5 w-3.5" />
        <span>Test with your photo</span>
      </button>
    </div>
  );
}
