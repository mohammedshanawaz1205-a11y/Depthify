import { AIProgressEvent } from '../types3d';

interface AIDepthResult {
  width: number;
  height: number;
  data: Float32Array; // normalized 0..1 (1 = closest, 0 = farthest)
}

type ProgressListener = (event: AIProgressEvent) => void;

// Singleton lazy-loaded pipeline instance (downloaded once & cached in browser)
let depthPipelinePromise: Promise<any> | null = null;
let loadedDevice: 'webgpu' | 'wasm' | null = null;
const depthResultCache = new Map<string, AIDepthResult>();

const MODEL_ID = 'onnx-community/depth-anything-v2-small';

async function supportsWebGPU(): Promise<boolean> {
  try {
    const nav = navigator as Navigator & { gpu?: { requestAdapter: () => Promise<any> } };
    if (!nav.gpu) return false;
    const adapter = await nav.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

async function getOrCreatePipeline(onProgress?: ProgressListener): Promise<any> {
  if (depthPipelinePromise) return depthPipelinePromise;

  depthPipelinePromise = (async () => {
    const transformers = await import('@huggingface/transformers');
    // Ensure remote HuggingFace model loading works in browser without touching local fs
    transformers.env.allowLocalModels = false;
    transformers.env.useBrowserCache = true;

    const useGpu = await supportsWebGPU();
    const device: 'webgpu' | 'wasm' = useGpu ? 'webgpu' : 'wasm';
    loadedDevice = device;

    const fileProgress = new Map<string, { loaded: number; total: number }>();

    const progressCallback = (info: any) => {
      if (!onProgress) return;
      if (info?.status === 'progress' && info.file) {
        fileProgress.set(info.file, {
          loaded: Number(info.loaded || 0),
          total: Number(info.total || 0),
        });
        let totalLoaded = 0;
        let totalSize = 0;
        for (const entry of fileProgress.values()) {
          totalLoaded += entry.loaded;
          totalSize += entry.total;
        }
        const pct = totalSize > 0 ? Math.min(99, Math.round((totalLoaded / totalSize) * 100)) : 20;
        onProgress({
          status: 'loading',
          progress: pct,
          message: `Downloading Depth Anything V2 (${pct}%)`,
        });
      } else if (info?.status === 'initiate') {
        onProgress({
          status: 'loading',
          progress: 5,
          message: `Initializing ${device.toUpperCase()} depth engine...`,
        });
      }
    };

    try {
      const pipe = await transformers.pipeline('depth-estimation', MODEL_ID, {
        device,
        dtype: device === 'webgpu' ? 'fp16' : 'q8',
        progress_callback: progressCallback,
      });
      onProgress?.({
        status: 'ready',
        progress: 100,
        message: `Depth Anything V2 ready (${device.toUpperCase()})`,
      });
      return pipe;
    } catch {
      // Fallback to WASM quantized if WebGPU compilation fails on user's driver
      if (device === 'webgpu') {
        loadedDevice = 'wasm';
        onProgress?.({
          status: 'loading',
          progress: 15,
          message: 'Switching to WASM depth engine...',
        });
        const wasmPipe = await transformers.pipeline('depth-estimation', MODEL_ID, {
          device: 'wasm',
          dtype: 'q8',
          progress_callback: progressCallback,
        });
        onProgress?.({
          status: 'ready',
          progress: 100,
          message: 'Depth Anything V2 ready (WASM)',
        });
        return wasmPipe;
      }
      throw new Error('Could not initialize AI depth model.');
    }
  })();

  try {
    return await depthPipelinePromise;
  } catch (err) {
    depthPipelinePromise = null;
    throw err;
  }
}

export function getCachedAIDepth(sourceKey: string): AIDepthResult | null {
  return depthResultCache.get(sourceKey) ?? null;
}

export function getLoadedDeviceLabel(): string | null {
  return loadedDevice ? loadedDevice.toUpperCase() : null;
}

/**
 * Runs real neural monocular depth estimation (Depth Anything V2 Small)
 * directly in the browser on any image source URL or data URI.
 */
export async function estimateDepthWithAI(
  imageSrc: string,
  onProgress?: ProgressListener
): Promise<AIDepthResult> {
  const cached = depthResultCache.get(imageSrc);
  if (cached) {
    onProgress?.({
      status: 'ready',
      progress: 100,
      message: `Depth Anything V2 ready (${loadedDevice?.toUpperCase() || 'Cached'})`,
    });
    return cached;
  }

  const pipe = await getOrCreatePipeline(onProgress);
  onProgress?.({
    status: 'loading',
    progress: 100,
    message: 'Inferring 3D depth map...',
  });

  const output = await pipe(imageSrc);
  const depthImg = output?.depth;
  if (!depthImg || !depthImg.data || !depthImg.width || !depthImg.height) {
    throw new Error('Invalid depth output returned by model.');
  }

  const width: number = depthImg.width;
  const height: number = depthImg.height;
  const raw: Uint8Array | Uint8ClampedArray | Float32Array = depthImg.data;
  const channels: number = Math.max(1, Math.round(raw.length / (width * height)));

  const field = new Float32Array(width * height);
  let minVal = Infinity;
  let maxVal = -Infinity;

  for (let i = 0; i < width * height; i += 1) {
    const val = raw[i * channels];
    field[i] = val;
    if (val < minVal) minVal = val;
    if (val > maxVal) maxVal = val;
  }

  const span = Math.max(1e-5, maxVal - minVal);
  for (let i = 0; i < field.length; i += 1) {
    field[i] = (field[i] - minVal) / span;
  }

  const result: AIDepthResult = { width, height, data: field };
  depthResultCache.set(imageSrc, result);

  // Keep memory tidy if user uploads dozens of large images in one session
  if (depthResultCache.size > 16) {
    const oldestKey = depthResultCache.keys().next().value;
    if (oldestKey) depthResultCache.delete(oldestKey);
  }

  onProgress?.({
    status: 'ready',
    progress: 100,
    message: `Depth Anything V2 ready (${loadedDevice?.toUpperCase() || 'AI'})`,
  });

  return result;
}
