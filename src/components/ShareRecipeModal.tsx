import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, QrCode, Share2, X } from 'lucide-react';

interface ShareRecipeModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  recipeUrl: string;
  om3LookLabUrl?: string | null;
  ep7LookLabUrl?: string | null;
}

type ShareTarget = 'page' | 'om3' | 'ep7';

export function ShareRecipeModal({
  open,
  onClose,
  title,
  recipeUrl,
  om3LookLabUrl,
  ep7LookLabUrl,
}: ShareRecipeModalProps) {
  const [target, setTarget] = useState<ShareTarget>('page');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const activeUrl =
    target === 'om3' && om3LookLabUrl
      ? om3LookLabUrl
      : target === 'ep7' && ep7LookLabUrl
        ? ep7LookLabUrl
        : recipeUrl;

  useEffect(() => {
    if (!open) return;
    let active = true;
    QRCode.toDataURL(activeUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#171717', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [open, activeUrl]);

  if (!open) return null;

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: `${title} — Caduceus LookLab Community`,
        text: `Check out "${title}" on Caduceus LookLab Community`,
        url: activeUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-neutral-800 bg-neutral-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-amber-400" />
            <h2 className="text-base font-semibold text-neutral-100">Share Recipe</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-1 truncate text-xs text-neutral-400">{title}</p>

        {/* Target switcher */}
        <div className="mt-4 flex rounded-lg bg-neutral-950 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => setTarget('page')}
            className={`flex-1 rounded-md py-1.5 transition ${
              target === 'page' ? 'bg-neutral-800 text-amber-300' : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            Recipe Page
          </button>
          {om3LookLabUrl && (
            <button
              type="button"
              onClick={() => setTarget('om3')}
              className={`flex-1 rounded-md py-1.5 transition ${
                target === 'om3' ? 'bg-neutral-800 text-amber-300' : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              OM-3 LookLab
            </button>
          )}
          {ep7LookLabUrl && (
            <button
              type="button"
              onClick={() => setTarget('ep7')}
              className={`flex-1 rounded-md py-1.5 transition ${
                target === 'ep7' ? 'bg-neutral-800 text-sky-300' : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              E-P7 Panel
            </button>
          )}
        </div>

        {/* QR Code */}
        <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-neutral-800 bg-neutral-950 p-5">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR code for ${title}`}
              className="h-48 w-48 rounded-lg bg-white p-1.5 shadow-md"
            />
          ) : (
            <div className="flex h-48 w-48 items-center justify-center rounded-lg bg-neutral-900 text-xs text-neutral-500">
              Generating QR…
            </div>
          )}
          <p className="mt-2.5 text-[11px] text-neutral-500">
            Scan with your phone to open this link while shooting
          </p>
        </div>

        {/* Copyable URL */}
        <div className="mt-4 flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={activeUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="min-w-0 flex-1 rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 font-mono text-[11px] text-neutral-300 outline-none"
          />
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-neutral-950 transition hover:bg-amber-400"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </button>
        </div>

        {canNativeShare && (
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-neutral-700 bg-neutral-800/80 py-2 text-xs font-semibold text-neutral-100 transition hover:bg-neutral-800"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share via Device…
          </button>
        )}
      </div>
    </div>
  );
}
