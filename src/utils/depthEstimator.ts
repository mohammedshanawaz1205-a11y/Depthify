import { DepthMode, ProcessedReliefData } from '../types3d';

export interface DepthComputeOptions {
  depthMode: DepthMode;
  smoothing: number; // 0..5 edge-preserving bilateral passes
  contrast: number; // 0.5..2.2
  depthCutoff: number; // 0..0.55 clips flat far background
  invert: boolean;
  customDepthSrc?: string | null;
  aiDepthField?: { width: number; height: number; data: Float32Array } | null;
  brightness?: number;
  imageContrast?: number;
  saturation?: number;
  sculptDelta?: { width: number; height: number; data: Float32Array } | null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image source.'));
    img.src = src;
  });
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * High-quality bilinear resampler for float32 depth fields.
 */
function resampleField(
  src: Float32Array,
  sw: number,
  sh: number,
  dw: number,
  dh: number
): Float32Array {
  if (sw === dw && sh === dh) return new Float32Array(src);
  const out = new Float32Array(dw * dh);
  for (let y = 0; y < dh; y += 1) {
    const v = y / Math.max(1, dh - 1);
    const sy = v * (sh - 1);
    const y0 = Math.floor(sy);
    const y1 = Math.min(sh - 1, y0 + 1);
    const ty = sy - y0;
    for (let x = 0; x < dw; x += 1) {
      const u = x / Math.max(1, dw - 1);
      const sx = u * (sw - 1);
      const x0 = Math.floor(sx);
      const x1 = Math.min(sw - 1, x0 + 1);
      const tx = sx - x0;

      const d00 = src[y0 * sw + x0];
      const d10 = src[y0 * sw + x1];
      const d01 = src[y1 * sw + x0];
      const d11 = src[y1 * sw + x1];
      const top = d00 + (d10 - d00) * tx;
      const bot = d01 + (d11 - d01) * tx;
      out[y * dw + x] = top + (bot - top) * ty;
    }
  }
  return out;
}

/**
 * Edge-preserving bilateral filter: smooths flat noise on skin/sky/walls
 * while preserving crisp 3D silhouettes (unlike blurry box blur).
 */
function bilateralSmooth(
  src: Float32Array,
  width: number,
  height: number,
  passes: number
): Float32Array {
  if (passes <= 0) return new Float32Array(src);

  let current = new Float32Array(src);
  let next = new Float32Array(src.length);
  const radius = Math.min(3, Math.max(1, Math.round(passes * 0.6)));
  const sigmaRange = 0.085;
  const invRangeDenom = 1 / (2 * sigmaRange * sigmaRange);
  const totalPasses = Math.min(3, Math.ceil(passes * 0.6));

  for (let p = 0; p < totalPasses; p += 1) {
    for (let y = 0; y < height; y += 1) {
      const y0 = Math.max(0, y - radius);
      const y1 = Math.min(height - 1, y + radius);
      for (let x = 0; x < width; x += 1) {
        const center = current[y * width + x];
        const x0 = Math.max(0, x - radius);
        const x1 = Math.min(width - 1, x + radius);

        let sum = 0;
        let wSum = 0;
        for (let ky = y0; ky <= y1; ky += 1) {
          const row = ky * width;
          for (let kx = x0; kx <= x1; kx += 1) {
            const sample = current[row + kx];
            const diff = sample - center;
            const w = Math.exp(-(diff * diff) * invRangeDenom);
            sum += sample * w;
            wSum += w;
          }
        }
        next[y * width + x] = wSum > 0 ? sum / wSum : center;
      }
    }
    const swap = current;
    current = next;
    next = swap;
  }

  return current;
}

/**
 * Generates Sobel edge magnitude map (0..1) for crisp sculptural bevel fallback.
 */
function computeEdgeMap(lum: Float32Array, width: number, height: number): Float32Array {
  const edges = new Float32Array(width * height);
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const tl = lum[(y - 1) * width + (x - 1)];
      const tc = lum[(y - 1) * width + x];
      const tr = lum[(y - 1) * width + (x + 1)];
      const ml = lum[y * width + (x - 1)];
      const mr = lum[y * width + (x + 1)];
      const bl = lum[(y + 1) * width + (x - 1)];
      const bc = lum[(y + 1) * width + x];
      const br = lum[(y + 1) * width + (x + 1)];

      const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      edges[y * width + x] = clamp01(Math.sqrt(gx * gx + gy * gy) * 1.25);
    }
  }
  return edges;
}

function buildDepthCanvas(depth: Float32Array, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(width, height);
  const data = imgData.data;

  for (let i = 0; i < depth.length; i += 1) {
    const byte = Math.round(clamp01(depth[i]) * 255);
    const o = i * 4;
    data[o] = byte;
    data[o + 1] = byte;
    data[o + 2] = byte;
    data[o + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Tangent-space Sobel normal map with crisp 3x3 derivatives.
 */
function buildNormalCanvas(
  depth: Float32Array,
  width: number,
  height: number,
  strength = 6.2
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(width, height);
  const data = imgData.data;

  for (let y = 0; y < height; y += 1) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(height - 1, y + 1);
    for (let x = 0; x < width; x += 1) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(width - 1, x + 1);

      const tl = depth[ym * width + xm];
      const tc = depth[ym * width + x];
      const tr = depth[ym * width + xp];
      const ml = depth[y * width + xm];
      const mr = depth[y * width + xp];
      const bl = depth[yp * width + xm];
      const bc = depth[yp * width + x];
      const br = depth[yp * width + xp];

      const dX = (tl + 2 * ml + bl - (tr + 2 * mr + br)) * (strength / 4);
      const dY = (tl + 2 * tc + tr - (bl + 2 * bc + br)) * (strength / 4);
      const dZ = 1.0;

      const invLen = 1 / Math.sqrt(dX * dX + dY * dY + dZ * dZ);
      const o = (y * width + x) * 4;
      data[o] = Math.round((dX * invLen * 0.5 + 0.5) * 255);
      data[o + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
      data[o + 2] = Math.round((dZ * invLen * 0.5 + 0.5) * 255);
      data[o + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Computes a tactile Ambient Occlusion / cavity map from depth heightfield
 * so crevices, carvings, folds, and ridges gain realistic studio shadowing.
 */
function buildAOCanvas(depth: Float32Array, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(width, height);
  const data = imgData.data;

  const radii = [2, 5, 11];
  const dirs: Array<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [0.707, 0.707],
    [-0.707, 0.707],
    [0.707, -0.707],
    [-0.707, -0.707],
  ];

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const center = depth[y * width + x];
      let occlusion = 0;
      let weightSum = 0;

      for (const r of radii) {
        const w = 1 / r;
        for (const [dx, dy] of dirs) {
          const sx = Math.max(0, Math.min(width - 1, Math.round(x + dx * r)));
          const sy = Math.max(0, Math.min(height - 1, Math.round(y + dy * r)));
          const diff = depth[sy * width + sx] - center;
          if (diff > 0) {
            occlusion += Math.min(1, diff * 7.5) * w;
          }
          weightSum += w;
        }
      }

      const ao = clamp01(1 - (occlusion / Math.max(1e-5, weightSum)) * 1.45);
      const byte = Math.round(ao * 255);
      const o = (y * width + x) * 4;
      data[o] = byte;
      data[o + 1] = byte;
      data[o + 2] = byte;
      data[o + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

function autoNormalizeDepth(field: Float32Array): Float32Array {
  const sampleStep = Math.max(1, Math.floor(field.length / 8192));
  const samples: number[] = [];
  for (let i = 0; i < field.length; i += sampleStep) {
    samples.push(field[i]);
  }
  samples.sort((a, b) => a - b);
  const low = samples[Math.floor(samples.length * 0.015)] ?? 0;
  const high = samples[Math.floor(samples.length * 0.985)] ?? 1;
  const range = Math.max(0.04, high - low);

  const out = new Float32Array(field.length);
  for (let i = 0; i < field.length; i += 1) {
    out[i] = clamp01((field[i] - low) / range);
  }
  return out;
}

export async function processImageToRelief(
  imageSrc: string,
  options: DepthComputeOptions
): Promise<ProcessedReliefData> {
  const img = await loadImage(imageSrc);
  const sourceWidth = img.naturalWidth || img.width || 1024;
  const sourceHeight = img.naturalHeight || img.height || 1024;
  const aspectRatio = Math.max(0.45, Math.min(2.4, sourceWidth / sourceHeight));

  // Sharp high-resolution albedo texture (up to 2048px max side)
  const maxAlbedo = 2048;
  const albedoScale = Math.min(1, maxAlbedo / Math.max(sourceWidth, sourceHeight));
  const albedoW = Math.max(128, Math.round(sourceWidth * albedoScale));
  const albedoH = Math.max(128, Math.round(sourceHeight * albedoScale));

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = albedoW;
  albedoCanvas.height = albedoH;
  const aCtx = albedoCanvas.getContext('2d')!;
  aCtx.imageSmoothingEnabled = true;
  aCtx.imageSmoothingQuality = 'high';
  const br = Math.round((options.brightness ?? 1) * 100);
  const ic = Math.round((options.imageContrast ?? 1) * 100);
  const sat = Math.round((options.saturation ?? 1) * 100);
  if (br !== 100 || ic !== 100 || sat !== 100) {
    aCtx.filter = `brightness(${br}%) contrast(${ic}%) saturate(${sat}%)`;
  }
  aCtx.drawImage(img, 0, 0, albedoW, albedoH);
  aCtx.filter = 'none';

  // High-resolution depth working field (up to 560px max side for crisp sculpting)
  const maxDepthDim = 560;
  const depthScale = Math.min(1, maxDepthDim / Math.max(sourceWidth, sourceHeight));
  const depthW = Math.max(128, Math.round(sourceWidth * depthScale));
  const depthH = Math.max(128, Math.round(sourceHeight * depthScale));

  let rawDepth: Float32Array;
  let usedAIEngine = false;

  if (options.customDepthSrc) {
    const workCanvas = document.createElement('canvas');
    workCanvas.width = depthW;
    workCanvas.height = depthH;
    const wCtx = workCanvas.getContext('2d', { willReadFrequently: true })!;
    const depthImg = await loadImage(options.customDepthSrc);
    wCtx.drawImage(depthImg, 0, 0, depthW, depthH);
    const px = wCtx.getImageData(0, 0, depthW, depthH).data;
    rawDepth = new Float32Array(depthW * depthH);
    for (let i = 0; i < rawDepth.length; i += 1) {
      const o = i * 4;
      rawDepth[i] = (0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2]) / 255;
    }
  } else if (options.depthMode === 'ai' && options.aiDepthField) {
    usedAIEngine = true;
    rawDepth = resampleField(
      options.aiDepthField.data,
      options.aiDepthField.width,
      options.aiDepthField.height,
      depthW,
      depthH
    );
  } else {
    // High-resolution multi-cue fallback when AI model is loading or disabled
    const workCanvas = document.createElement('canvas');
    workCanvas.width = depthW;
    workCanvas.height = depthH;
    const wCtx = workCanvas.getContext('2d', { willReadFrequently: true })!;
    wCtx.drawImage(img, 0, 0, depthW, depthH);
    const px = wCtx.getImageData(0, 0, depthW, depthH).data;

    const pixelCount = depthW * depthH;
    const lum = new Float32Array(pixelCount);
    for (let i = 0; i < pixelCount; i += 1) {
      const o = i * 4;
      lum[i] = (0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2]) / 255;
    }
    const edges = computeEdgeMap(lum, depthW, depthH);
    rawDepth = new Float32Array(pixelCount);

    for (let y = 0; y < depthH; y += 1) {
      const ny = (y / (depthH - 1)) * 2 - 1;
      const vBottom = y / (depthH - 1);
      for (let x = 0; x < depthW; x += 1) {
        const nx = (x / (depthW - 1)) * 2 - 1;
        const idx = y * depthW + x;
        const radial = Math.max(0, 1 - Math.sqrt(nx * nx * 0.9 + ny * ny * 0.85) * 0.92);
        const smoothRadial = radial * radial * (3 - 2 * radial);

        if (options.depthMode === 'portrait') {
          rawDepth[idx] = lum[idx] * 0.42 + smoothRadial * 0.5 + edgeSafe(edges[idx], 0.08);
        } else if (options.depthMode === 'landscape') {
          rawDepth[idx] = lum[idx] * 0.34 + Math.pow(vBottom, 1.45) * 0.56 + edgeSafe(edges[idx], 0.1);
        } else if (options.depthMode === 'luminance') {
          rawDepth[idx] = lum[idx];
        } else {
          rawDepth[idx] = lum[idx] * 0.58 + smoothRadial * 0.28 + edgeSafe(edges[idx], 0.14);
        }
      }
    }
  }

  // Edge-preserving bilateral smooth + percentile normalization
  const smoothed = bilateralSmooth(rawDepth, depthW, depthH, options.smoothing);
  const normalized = autoNormalizeDepth(smoothed);

  const finalDepth = new Float32Array(depthW * depthH);
  const gamma = Math.max(0.45, Math.min(2.2, options.contrast));
  const cutoff = Math.max(0, Math.min(0.6, options.depthCutoff));
  const cutoffRange = Math.max(0.05, 1 - cutoff);

  const sculptDelta = options.sculptDelta
    ? resampleField(
        options.sculptDelta.data,
        options.sculptDelta.width,
        options.sculptDelta.height,
        depthW,
        depthH
      )
    : null;

  for (let i = 0; i < finalDepth.length; i += 1) {
    let v = normalized[i];
    if (options.invert) v = 1 - v;
    if (cutoff > 0) {
      v = v <= cutoff ? 0 : (v - cutoff) / cutoffRange;
    }
    let sculpted = Math.pow(v, 1 / gamma);
    if (sculptDelta) {
      sculpted += sculptDelta[i];
    }
    finalDepth[i] = clamp01(sculpted);
  }

  const depthCanvas = buildDepthCanvas(finalDepth, depthW, depthH);
  const normalCanvas = buildNormalCanvas(finalDepth, depthW, depthH, usedAIEngine ? 5.6 : 4.8);
  const aoCanvas = buildAOCanvas(finalDepth, depthW, depthH);

  return {
    sourceWidth,
    sourceHeight,
    aspectRatio,
    depthWidth: depthW,
    depthHeight: depthH,
    depthField: finalDepth,
    usedAIEngine,
    albedoCanvas,
    depthCanvas,
    normalCanvas,
    aoCanvas,
  };
}

function edgeSafe(val: number, weight: number): number {
  return val * weight;
}

export function sampleDepthBilinear(
  field: Float32Array,
  width: number,
  height: number,
  u: number,
  v: number
): number {
  const x = Math.max(0, Math.min(width - 1, u * (width - 1)));
  const y = Math.max(0, Math.min(height - 1, v * (height - 1)));

  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(width - 1, x0 + 1);
  const y1 = Math.min(height - 1, y0 + 1);

  const tx = x - x0;
  const ty = y - y0;

  const d00 = field[y0 * width + x0];
  const d10 = field[y0 * width + x1];
  const d01 = field[y1 * width + x0];
  const d11 = field[y1 * width + x1];

  const top = d00 + (d10 - d00) * tx;
  const bot = d01 + (d11 - d01) * tx;
  return top + (bot - top) * ty;
}

export function downloadCanvasPNG(canvas: HTMLCanvasElement, filename: string): void {
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function downloadDataURL(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
