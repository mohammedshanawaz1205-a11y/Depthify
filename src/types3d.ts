export type DepthMode = 'ai' | 'smart' | 'portrait' | 'landscape' | 'luminance';

export type DepthEngineStatus = 'idle' | 'loading' | 'ready' | 'fallback' | 'error';

export type ViewMode3D = 'depth-mesh' | 'solid' | 'clay' | 'points' | 'normal-view';

export type SurfaceFinish = 'original' | 'clay' | 'bronze' | 'obsidian';

export type CameraPreset = 'front' | 'hero' | 'left' | 'right' | 'top' | 'isometric';

export type ViewportLayerMode = '3d' | 'compare' | 'albedo' | 'depth' | 'normal' | 'ao';

export interface ViewportStats {
  verts: number;
  polys: number;
  fps: number;
  rendererLabel: string;
}

export interface ReliefSettings {
  depthStrength: number; // 0.05 to 1.6
  smoothing: number; // 0 to 5 (bilateral edge-preserving passes)
  contrast: number; // 0.5 to 2.2
  depthCutoff: number; // 0 to 0.55 (clips flat far background)
  tearThreshold: number; // 0.08 to 1.0 (culls stretched edge bridge triangles)
  normalDetail: number; // 0 to 1.2 (micro-surface normal bump strength)
  invert: boolean;
  depthMode: DepthMode;
  viewMode: ViewMode3D;
  surfaceFinish: SurfaceFinish;
  wireframe: boolean;
  showGrid: boolean;
  showFrame: boolean;
  showGizmo?: boolean;
  autoRotate: boolean;
  lightAngle: number; // degrees -180 to 180
  lightIntensity: number; // 0.8 to 3.4
  resolution: 192 | 256 | 320;
  backdrop: 'dark' | 'studio' | 'light';
  // Advanced Color Grading
  brightness: number; // 0.5 to 1.6
  imageContrast: number; // 0.5 to 1.8
  saturation: number; // 0 to 2.0
  // Advanced PBR Material Overrides
  roughness: number; // 0.05 to 1.0
  metalness: number; // 0 to 1.0
  clearcoat: number; // 0 to 1.0
  // Advanced 3D Transform
  scaleZ: number; // 0.4 to 2.0
  tiltX: number; // -30 to 30 degrees
  tiltY: number; // -30 to 30 degrees
  // Advanced Studio Lighting & Exposure
  exposure: number; // 0.6 to 1.8
  keyLightColor: string;
  rimLightColor: string;
}

export interface SampleAsset {
  id: string;
  label: string;
  subtitle: string;
  src: string;
  defaultDepthMode: DepthMode;
  defaultDepthStrength: number;
  defaultSmoothing: number;
  defaultContrast: number;
  defaultCutoff: number;
}

export interface ProcessedReliefData {
  sourceWidth: number;
  sourceHeight: number;
  aspectRatio: number;
  depthWidth: number;
  depthHeight: number;
  depthField: Float32Array; // normalized 0..1, row-major top-to-bottom (1 = nearest, 0 = farthest)
  usedAIEngine: boolean;
  albedoCanvas: HTMLCanvasElement;
  depthCanvas: HTMLCanvasElement;
  normalCanvas: HTMLCanvasElement;
  aoCanvas: HTMLCanvasElement;
}

export interface AIProgressEvent {
  status: DepthEngineStatus;
  progress: number; // 0..100
  message: string;
}
