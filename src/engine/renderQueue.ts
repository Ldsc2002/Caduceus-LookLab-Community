import { decodeOp1, toEp7Look } from '../looklab/codec';
import { renderLook } from '../looklab/preview';
import type { Look } from '../looklab/pack';

export interface RenderRequest {
  recipeId: string;
  op1Code: string;
  sampleId: string;
  sampleUrl: string;
  maxWidth?: number;
  camera?: 'om3' | 'ep7';
}

interface QueueJob {
  key: string;
  req: RenderRequest;
  resolve: (url: string) => void;
  reject: (err: Error) => void;
  cancelled: boolean;
}

const MAX_CACHE_ENTRIES = 240;

class SingletonRenderQueue {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private sampleCache = new Map<string, Promise<ImageData>>();
  private lookCache = new Map<string, Promise<Look>>();
  private resultCache = new Map<string, string>();
  private inFlight = new Map<string, QueueJob[]>();
  private queue: QueueJob[] = [];
  private processing = false;

  private ensureCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      const ctx = this.canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Unable to initialize 2D canvas context');
      this.ctx = ctx;
    }
    return { canvas: this.canvas, ctx: this.ctx! };
  }

  public getCacheKey(req: RenderRequest): string {
    return `${req.recipeId}::${req.sampleId}::${req.maxWidth ?? 520}::${req.camera ?? 'auto'}`;
  }

  public getCached(req: RenderRequest): string | undefined {
    const key = this.getCacheKey(req);
    const hit = this.resultCache.get(key);
    if (hit) {
      // Refresh LRU order
      this.resultCache.delete(key);
      this.resultCache.set(key, hit);
    }
    return hit;
  }

  public clearSample(sampleId: string): void {
    for (const [k] of this.sampleCache) {
      if (k.startsWith(`${sampleId}::`)) {
        this.sampleCache.delete(k);
      }
    }
    for (const [k, url] of this.resultCache) {
      if (k.includes(`::${sampleId}::`)) {
        URL.revokeObjectURL(url);
        this.resultCache.delete(k);
      }
    }
  }

  public enqueue(req: RenderRequest): { promise: Promise<string>; cancel: () => void } {
    const key = this.getCacheKey(req);
    const cached = this.getCached(req);
    if (cached) {
      return { promise: Promise.resolve(cached), cancel: () => {} };
    }

    let jobRef!: QueueJob;
    const promise = new Promise<string>((resolve, reject) => {
      jobRef = { key, req, resolve, reject, cancelled: false };
      const existing = this.inFlight.get(key);
      if (existing) {
        existing.push(jobRef);
      } else {
        this.inFlight.set(key, [jobRef]);
        this.queue.push(jobRef);
        this.scheduleNext();
      }
    });

    const cancel = () => {
      jobRef.cancelled = true;
      const waiters = this.inFlight.get(key);
      if (waiters) {
        const idx = waiters.indexOf(jobRef);
        if (idx >= 0) waiters.splice(idx, 1);
        if (waiters.length === 0) {
          this.inFlight.delete(key);
          const qIdx = this.queue.indexOf(jobRef);
          if (qIdx >= 0) this.queue.splice(qIdx, 1);
        }
      }
    };

    return { promise, cancel };
  }

  private scheduleNext(): void {
    if (this.processing || this.queue.length === 0) return;
    this.processing = true;
    const tick = () => {
      void this.processNext();
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => setTimeout(tick, 0));
    } else {
      setTimeout(tick, 0);
    }
  }

  private async processNext(): Promise<void> {
    const job = this.queue.shift();
    if (!job) {
      this.processing = false;
      return;
    }

    const waiters = this.inFlight.get(job.key);
    if (!waiters || waiters.length === 0 || waiters.every((w) => w.cancelled)) {
      this.inFlight.delete(job.key);
      this.processing = false;
      this.scheduleNext();
      return;
    }

    try {
      const url = await this.renderToObjectUrl(job.req);
      this.setCached(job.key, url);
      const activeWaiters = this.inFlight.get(job.key) ?? [];
      this.inFlight.delete(job.key);
      for (const w of activeWaiters) {
        if (!w.cancelled) w.resolve(url);
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      const activeWaiters = this.inFlight.get(job.key) ?? [];
      this.inFlight.delete(job.key);
      for (const w of activeWaiters) {
        if (!w.cancelled) w.reject(error);
      }
    } finally {
      this.processing = false;
      this.scheduleNext();
    }
  }

  private setCached(key: string, url: string): void {
    if (this.resultCache.has(key)) {
      URL.revokeObjectURL(this.resultCache.get(key)!);
      this.resultCache.delete(key);
    }
    this.resultCache.set(key, url);
    while (this.resultCache.size > MAX_CACHE_ENTRIES) {
      const oldestKey = this.resultCache.keys().next().value;
      if (!oldestKey) break;
      const oldestUrl = this.resultCache.get(oldestKey);
      if (oldestUrl) URL.revokeObjectURL(oldestUrl);
      this.resultCache.delete(oldestKey);
    }
  }

  private loadLook(op1Code: string): Promise<Look> {
    let p = this.lookCache.get(op1Code);
    if (!p) {
      p = decodeOp1(op1Code).catch((err) => {
        this.lookCache.delete(op1Code);
        throw err;
      });
      this.lookCache.set(op1Code, p);
    }
    return p;
  }

  private loadSampleImageData(sampleId: string, sampleUrl: string, maxWidth: number): Promise<ImageData> {
    const key = `${sampleId}::${maxWidth}`;
    let p = this.sampleCache.get(key);
    if (!p) {
      p = new Promise<ImageData>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          try {
            const scale = Math.min(1, maxWidth / Math.max(img.naturalWidth, 1));
            const w = Math.max(1, Math.round(img.naturalWidth * scale));
            const h = Math.max(1, Math.round(img.naturalHeight * scale));
            const off = document.createElement('canvas');
            off.width = w;
            off.height = h;
            const ctx = off.getContext('2d', { willReadFrequently: true });
            if (!ctx) throw new Error('Failed to create sample canvas context');
            ctx.drawImage(img, 0, 0, w, h);
            resolve(ctx.getImageData(0, 0, w, h));
          } catch (e) {
            reject(e);
          }
        };
        img.onerror = () => reject(new Error(`Failed to load sample image: ${sampleUrl}`));
        img.src = sampleUrl;
      }).catch((err) => {
        this.sampleCache.delete(key);
        throw err;
      });
      this.sampleCache.set(key, p);
    }
    return p;
  }

  private async renderToObjectUrl(req: RenderRequest): Promise<string> {
    const maxWidth = req.maxWidth ?? 520;
    const [src, look] = await Promise.all([
      this.loadSampleImageData(req.sampleId, req.sampleUrl, maxWidth),
      this.loadLook(req.op1Code),
    ]);

    const { canvas, ctx } = this.ensureCanvas();
    if (canvas.width !== src.width || canvas.height !== src.height) {
      canvas.width = src.width;
      canvas.height = src.height;
    }

    const dst = ctx.createImageData(src.width, src.height);
    const effectiveCamera = req.camera ?? (look.kind === 'mono' ? 'ep7' : 'om3');
    const renderInput = effectiveCamera === 'ep7' ? toEp7Look(look) : look;
    renderLook(src, dst, renderInput, { advice: true, camera: effectiveCamera, quiet: true });
    ctx.putImageData(dst, 0, 0);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Canvas toBlob returned null'))),
        'image/jpeg',
        0.9
      );
    });

    return URL.createObjectURL(blob);
  }
}

export const renderQueue = new SingletonRenderQueue();
