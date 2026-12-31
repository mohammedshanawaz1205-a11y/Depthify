import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Box,
  CheckCircle2,
  Cpu,
  Download,
  FolderOpen,
  ImagePlus,
  Move3d,
  Paintbrush,
  Redo2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  SplitSquareHorizontal,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AIProgressEvent,
  CameraPreset,
  DepthMode,
  ProcessedReliefData,
  ReliefSettings,
  SurfaceFinish,
  ViewportLayerMode,
  ViewportStats,
} from '../types3d';
import {
  downloadCanvasPNG,
  processImageToRelief,
} from '../utils/depthEstimator';
import {
  estimateDepthWithAI,
  getCachedAIDepth,
} from '../utils/aiDepthEngine';
import { SAMPLE_ASSETS } from '../utils/sampleAssets';
import { ReliefViewport3D, ReliefViewportHandle } from './ReliefViewport3D';

interface ReliefStudioProps {
  initialSampleId?: string;
  onNotify: (message: string) => void;
  onExitToHome?: () => void;
}

type StudioWorkspaceTab = 'generate' | 'refine' | 'export' | 'library';
type ModelTypePreset = 'organic' | 'object' | 'architecture';
type LightingMood = 'studio' | 'natural' | 'dramatic';
type ViewportDisplayMode = 'shaded' | 'wireframe' | 'textured' | 'normal' | 'points';
type ExportFormatId = 'glb' | 'obj' | 'stl' | 'depth' | 'normal' | 'ao' | 'render';

interface SessionAsset {
  id: string;
  label: string;
  subtitle: string;
  src: string;
  sampleId?: string;
}

const DEFAULT_SETTINGS: ReliefSettings = {
  depthStrength: 0.96,
  smoothing: 1,
  contrast: 1.24,
  depthCutoff: 0.16,
  tearThreshold: 0.34,
  normalDetail: 0.28,
  invert: false,
  depthMode: 'ai',
  viewMode: 'depth-mesh',
  surfaceFinish: 'original',
  wireframe: false,
  showGrid: true,
  showFrame: false,
  showGizmo: true,
  autoRotate: false,
  lightAngle: 28,
  lightIntensity: 2.2,
  resolution: 256,
  backdrop: 'dark',
  brightness: 1.0,
  imageContrast: 1.04,
  saturation: 1.04,
  roughness: 0.54,
  metalness: 0.05,
  clearcoat: 0.1,
  scaleZ: 1.0,
  tiltX: 0,
  tiltY: 0,
  exposure: 1.08,
  keyLightColor: '#f8fafc',
  rimLightColor: '#7dd3fc',
};

const DEPTH_MODES: Array<{ id: DepthMode; label: string }> = [
  { id: 'ai', label: 'AI V2' },
  { id: 'smart', label: 'Smart' },
  { id: 'portrait', label: 'Portrait' },
  { id: 'landscape', label: 'Terrain' },
  { id: 'luminance', label: 'Luma' },
];

const FINISH_OPTIONS: Array<{ id: SurfaceFinish; label: string }> = [
  { id: 'original', label: 'Original' },
  { id: 'clay', label: 'Clay' },
  { id: 'bronze', label: 'Bronze' },
  { id: 'obsidian', label: 'Obsidian' },
];

const DISPLAY_MODES: Array<{ id: ViewportDisplayMode; label: string }> = [
  { id: 'shaded', label: 'Shaded' },
  { id: 'wireframe', label: 'Wireframe' },
  { id: 'textured', label: 'Textured' },
  { id: 'normal', label: 'Normal Map' },
  { id: 'points', label: 'Point Cloud' },
];

const EXPORT_FORMATS: Array<{ id: ExportFormatId; label: string; hint: string }> = [
  { id: 'glb', label: 'GLTF / GLB', hint: 'Textured 3D' },
  { id: 'obj', label: 'OBJ', hint: 'Universal mesh' },
  { id: 'stl', label: 'STL', hint: '3D print solid' },
  { id: 'depth', label: 'Depth PNG', hint: 'Heightmap' },
  { id: 'normal', label: 'Normal PNG', hint: 'Tangent map' },
  { id: 'ao', label: 'AO Map PNG', hint: 'Cavity map' },
  { id: 'render', label: 'Render PNG', hint: 'Snapshot' },
];

const KEY_LIGHT_SWATCHES = [
  { label: 'Neutral', color: '#f8fafc' },
  { label: 'Warm', color: '#fff1db' },
  { label: 'Sky', color: '#bae6fd' },
  { label: 'Amber', color: '#fde68a' },
  { label: 'Slate', color: '#cbd5e1' },
];

const RIM_LIGHT_SWATCHES = [
  { label: 'Cyan', color: '#7dd3fc' },
  { label: 'Cool', color: '#cbd5e1' },
  { label: 'Teal', color: '#5eead4' },
  { label: 'Steel', color: '#93c5fd' },
  { label: 'White', color: '#f1f5f9' },
];

const SCULPT_GRID = 160;

function formatCompactCount(num: number): string {
  return num.toLocaleString('en-US');
}

export const ReliefStudio: React.FC<ReliefStudioProps> = ({
  initialSampleId,
  onNotify,
  onExitToHome,
}) => {
  const initialSample =
    SAMPLE_ASSETS.find((s) => s.id === initialSampleId) ?? SAMPLE_ASSETS[0];

  const [workspaceTab, setWorkspaceTab] = useState<StudioWorkspaceTab>('generate');
  const [modelType, setModelType] = useState<ModelTypePreset>('organic');
  const [lightingMood, setLightingMood] = useState<LightingMood>('studio');
  const [activeCamera, setActiveCamera] = useState<CameraPreset>('hero');
  const [displayMode, setDisplayMode] = useState<ViewportDisplayMode>('textured');
  const [selectedExportFormat, setSelectedExportFormat] = useState<ExportFormatId>('glb');

  const [sourceSrc, setSourceSrc] = useState<string>(initialSample.src);
  const [sourceLabel, setSourceLabel] = useState<string>(initialSample.label);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(initialSample.id);
  const [customDepthSrc, setCustomDepthSrc] = useState<string | null>(null);
  const [sessionUploads, setSessionUploads] = useState<SessionAsset[]>([]);

  const [settings, setSettings] = useState<ReliefSettings>({
    ...DEFAULT_SETTINGS,
    depthMode: initialSample.defaultDepthMode,
    depthStrength: initialSample.defaultDepthStrength,
    smoothing: initialSample.defaultSmoothing,
    contrast: initialSample.defaultContrast,
    depthCutoff: initialSample.defaultCutoff,
  });

  // Undo / Redo Stacks
  const [past, setPast] = useState<ReliefSettings[]>([]);
  const [future, setFuture] = useState<ReliefSettings[]>([]);

  const updateSettings = useCallback(
    (updater: (prev: ReliefSettings) => ReliefSettings, recordUndo = true) => {
      setSettings((prev) => {
        const next = updater(prev);
        if (recordUndo) {
          setPast((p) => [...p.slice(-24), prev]);
          setFuture([]);
        }
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setSettings((current) => {
        setFuture((f) => [current, ...f.slice(0, 24)]);
        return previous;
      });
      return prevPast.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setSettings((current) => {
        setPast((p) => [...p.slice(-24), current]);
        return next;
      });
      return prevFuture.slice(1);
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, handleRedo]);

  const [layerMode, setLayerMode] = useState<ViewportLayerMode>('3d');
  const [compareSplit, setCompareSplit] = useState<number>(50);
  const [reliefData, setReliefData] = useState<ProcessedReliefData | null>(null);
  const [aiDepth, setAiDepth] = useState<{
    src: string;
    field: { width: number; height: number; data: Float32Array };
  } | null>(null);
  const [aiState, setAiState] = useState<AIProgressEvent>({
    status: 'idle',
    progress: 0,
    message: 'Depth Anything V2 ready',
  });

  // Real timing metrics for bottom 3-step pipeline strip
  const [depthTimeSec, setDepthTimeSec] = useState<number | null>(null);
  const [meshTimeSec, setMeshTimeSec] = useState<number | null>(null);
  const [stats, setStats] = useState<ViewportStats>({
    verts: 0,
    polys: 0,
    fps: 60,
    rendererLabel: 'WebGL 2.0',
  });

  // Interactive Sculpt Depth Brush state
  const [brushEnabled, setBrushEnabled] = useState(false);
  const [brushDirection, setBrushDirection] = useState<'raise' | 'lower'>('raise');
  const [brushSize, setBrushSize] = useState(14);
  const [brushStrength, setBrushStrength] = useState(0.08);
  const [sculptVersion, setSculptVersion] = useState(0);
  const sculptDeltaRef = useRef<Float32Array>(new Float32Array(SCULPT_GRID * SCULPT_GRID));
  const isPaintingRef = useRef(false);

  const [isProcessing, setIsProcessing] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const viewportRef = useRef<ReliefViewportHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const depthInputRef = useRef<HTMLInputElement | null>(null);
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compareAlbedoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compareDepthCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Refs for the 4 right-panel live material map thumbnails
  const thumbAlbedoRef = useRef<HTMLCanvasElement | null>(null);
  const thumbNormalRef = useRef<HTMLCanvasElement | null>(null);
  const thumbDepthRef = useRef<HTMLCanvasElement | null>(null);
  const thumbAoRef = useRef<HTMLCanvasElement | null>(null);

  // Sync sample switch from Landing Page
  useEffect(() => {
    if (!initialSampleId) return;
    const match = SAMPLE_ASSETS.find((s) => s.id === initialSampleId);
    if (!match) return;
    setActiveSampleId(match.id);
    setSourceSrc(match.src);
    setSourceLabel(match.label);
    setCustomDepthSrc(null);
    sculptDeltaRef.current = new Float32Array(SCULPT_GRID * SCULPT_GRID);
    setSculptVersion(0);
    setSettings((prev) => ({
      ...prev,
      depthMode: match.defaultDepthMode,
      depthStrength: match.defaultDepthStrength,
      smoothing: match.defaultSmoothing,
      contrast: match.defaultContrast,
      depthCutoff: match.defaultCutoff,
    }));
  }, [initialSampleId]);

  // Run AI Depth Anything V2 inference when source changes in AI mode
  useEffect(() => {
    if (settings.depthMode !== 'ai' || customDepthSrc) return;
    let cancelled = false;

    const cached = getCachedAIDepth(sourceSrc);
    if (cached) {
      setAiDepth({ src: sourceSrc, field: cached });
      setDepthTimeSec(0.1);
      setAiState({
        status: 'ready',
        progress: 100,
        message: 'Depth Anything V2 ready (Cached)',
      });
      return;
    }

    const startMs = performance.now();
    setAiState({
      status: 'loading',
      progress: 8,
      message: 'Estimating depth with AI...',
    });

    estimateDepthWithAI(sourceSrc, (evt) => {
      if (!cancelled) setAiState(evt);
    })
      .then((result) => {
        if (!cancelled) {
          setDepthTimeSec(Number(((performance.now() - startMs) / 1000).toFixed(1)));
          setAiDepth({ src: sourceSrc, field: result });
          onNotify('AI 3D depth map ready');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAiState({
            status: 'fallback',
            progress: 0,
            message: 'Using high-res fallback depth',
          });
          setSettings((prev) =>
            prev.depthMode === 'ai' ? { ...prev, depthMode: 'smart' } : prev
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [sourceSrc, settings.depthMode, customDepthSrc, onNotify]);

  // Recompute high-res albedo, depth, normal, and AO maps
  useEffect(() => {
    let cancelled = false;
    setIsProcessing(true);
    setErrorMsg(null);
    const startMs = performance.now();

    const activeAIField =
      settings.depthMode === 'ai' && aiDepth && aiDepth.src === sourceSrc
        ? aiDepth.field
        : null;

    const timer = window.setTimeout(() => {
      processImageToRelief(sourceSrc, {
        depthMode: activeAIField
          ? 'ai'
          : settings.depthMode === 'ai'
          ? 'smart'
          : settings.depthMode,
        smoothing: settings.smoothing,
        contrast: settings.contrast,
        depthCutoff: settings.depthCutoff,
        invert: settings.invert,
        customDepthSrc,
        aiDepthField: activeAIField,
        brightness: settings.brightness,
        imageContrast: settings.imageContrast,
        saturation: settings.saturation,
        sculptDelta:
          sculptVersion > 0
            ? { width: SCULPT_GRID, height: SCULPT_GRID, data: sculptDeltaRef.current }
            : null,
      })
        .then((data) => {
          if (!cancelled) {
            setReliefData(data);
            setMeshTimeSec(Math.max(0.1, Number(((performance.now() - startMs) / 1000).toFixed(1))));
            setIsProcessing(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setErrorMsg('Could not decode this image. Please try another PNG, JPG, or WebP file.');
            setIsProcessing(false);
          }
        });
    }, 25);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    sourceSrc,
    settings.depthMode,
    settings.smoothing,
    settings.contrast,
    settings.depthCutoff,
    settings.invert,
    settings.brightness,
    settings.imageContrast,
    settings.saturation,
    customDepthSrc,
    aiDepth,
    sculptVersion,
  ]);

  // Paint right-panel live 2x2 Material & Texture map thumbnails
  useEffect(() => {
    if (!reliefData) return;
    const drawThumb = (target: HTMLCanvasElement | null, source: HTMLCanvasElement) => {
      if (!target) return;
      target.width = 180;
      target.height = 180;
      const ctx = target.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#090c11';
      ctx.fillRect(0, 0, 180, 180);
      const scale = Math.max(180 / source.width, 180 / source.height);
      const dw = source.width * scale;
      const dh = source.height * scale;
      ctx.drawImage(source, (180 - dw) / 2, (180 - dh) / 2, dw, dh);
    };
    drawThumb(thumbAlbedoRef.current, reliefData.albedoCanvas);
    drawThumb(thumbNormalRef.current, reliefData.normalCanvas);
    drawThumb(thumbDepthRef.current, reliefData.depthCanvas);
    drawThumb(thumbAoRef.current, reliefData.aoCanvas);
  }, [reliefData]);

  // Paint active full-size 2D map preview (Albedo / Depth / Normal / AO / Compare)
  useEffect(() => {
    if (!reliefData) return;

    if (
      (layerMode === 'albedo' || layerMode === 'depth' || layerMode === 'normal' || layerMode === 'ao') &&
      mapCanvasRef.current
    ) {
      const srcCanvas =
        layerMode === 'albedo'
          ? reliefData.albedoCanvas
          : layerMode === 'depth'
          ? reliefData.depthCanvas
          : layerMode === 'normal'
          ? reliefData.normalCanvas
          : reliefData.aoCanvas;
      const target = mapCanvasRef.current;
      target.width = srcCanvas.width;
      target.height = srcCanvas.height;
      target.getContext('2d')?.drawImage(srcCanvas, 0, 0);
    }

    if (
      layerMode === 'compare' &&
      compareAlbedoCanvasRef.current &&
      compareDepthCanvasRef.current
    ) {
      const aTarget = compareAlbedoCanvasRef.current;
      aTarget.width = reliefData.albedoCanvas.width;
      aTarget.height = reliefData.albedoCanvas.height;
      aTarget.getContext('2d')?.drawImage(reliefData.albedoCanvas, 0, 0);

      const dTarget = compareDepthCanvasRef.current;
      dTarget.width = reliefData.albedoCanvas.width;
      dTarget.height = reliefData.albedoCanvas.height;
      const dCtx = dTarget.getContext('2d');
      if (dCtx) {
        dCtx.imageSmoothingEnabled = true;
        dCtx.drawImage(reliefData.depthCanvas, 0, 0, dTarget.width, dTarget.height);
      }
    }
  }, [reliefData, layerMode]);

  // Map top floating pill displayMode -> real Three.js settings
  const applyDisplayMode = (mode: ViewportDisplayMode) => {
    setDisplayMode(mode);
    setLayerMode('3d');
    if (mode === 'shaded') {
      updateSettings((s) => ({ ...s, viewMode: 'clay', wireframe: false, surfaceFinish: 'clay' }), false);
    } else if (mode === 'wireframe') {
      updateSettings((s) => ({ ...s, viewMode: 'depth-mesh', wireframe: true, surfaceFinish: 'original' }), false);
    } else if (mode === 'textured') {
      updateSettings((s) => ({ ...s, viewMode: 'depth-mesh', wireframe: false, surfaceFinish: 'original' }), false);
    } else if (mode === 'normal') {
      updateSettings((s) => ({ ...s, viewMode: 'normal-view', wireframe: false }), false);
    } else if (mode === 'points') {
      updateSettings((s) => ({ ...s, viewMode: 'points', wireframe: false }), false);
    }
  };

  // Apply Model Type preset cleanly
  const applyModelType = (type: ModelTypePreset) => {
    setModelType(type);
    if (type === 'organic') {
      updateSettings((s) => ({
        ...s,
        depthStrength: 0.96,
        smoothing: 2,
        contrast: 1.24,
        depthCutoff: 0.16,
      }));
    } else if (type === 'object') {
      updateSettings((s) => ({
        ...s,
        depthStrength: 1.08,
        smoothing: 1,
        contrast: 1.32,
        depthCutoff: 0.24,
      }));
    } else {
      updateSettings((s) => ({
        ...s,
        depthStrength: 0.92,
        smoothing: 0,
        contrast: 1.18,
        depthCutoff: 0.04,
      }));
    }
  };

  // Apply Studio / Natural / Dramatic lighting mood
  const applyLightingMood = (mood: LightingMood) => {
    setLightingMood(mood);
    if (mood === 'studio') {
      updateSettings((s) => ({
        ...s,
        lightAngle: 28,
        lightIntensity: 2.2,
        exposure: 1.08,
        keyLightColor: '#f8fafc',
        rimLightColor: '#7dd3fc',
        backdrop: 'dark',
      }), false);
    } else if (mood === 'natural') {
      updateSettings((s) => ({
        ...s,
        lightAngle: 48,
        lightIntensity: 2.0,
        exposure: 1.16,
        keyLightColor: '#fff5e0',
        rimLightColor: '#cbd5e1',
        backdrop: 'studio',
      }), false);
    } else {
      updateSettings((s) => ({
        ...s,
        lightAngle: -56,
        lightIntensity: 2.9,
        exposure: 0.96,
        keyLightColor: '#e0f2fe',
        rimLightColor: '#38bdf8',
        backdrop: 'dark',
      }), false);
    }
  };

  const applyCamera = (preset: CameraPreset) => {
    setActiveCamera(preset);
    setLayerMode('3d');
    viewportRef.current?.setCameraPreset(preset);
  };

  // Interactive Sculpt Brush dab
  const applyBrushAtEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!brushEnabled || layerMode !== 'depth' || !mapCanvasRef.current) return;
    const rect = mapCanvasRef.current.getBoundingClientRect();
    const u = (e.clientX - rect.left) / Math.max(1, rect.width);
    const v = (e.clientY - rect.top) / Math.max(1, rect.height);
    if (u < 0 || u > 1 || v < 0 || v > 1) return;

    const cx = u * (SCULPT_GRID - 1);
    const cy = v * (SCULPT_GRID - 1);
    const r = brushSize;
    const rSq = r * r;
    const sign = brushDirection === 'raise' ? 1 : -1;
    const delta = sculptDeltaRef.current;

    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(SCULPT_GRID - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(SCULPT_GRID - 1, Math.ceil(cy + r));

    for (let y = y0; y <= y1; y += 1) {
      const dy = y - cy;
      for (let x = x0; x <= x1; x += 1) {
        const dx = x - cx;
        const distSq = dx * dx + dy * dy;
        if (distSq > rSq) continue;
        const falloff = Math.cos((Math.sqrt(distSq) / r) * Math.PI * 0.5);
        const idx = y * SCULPT_GRID + x;
        delta[idx] = Math.max(-0.8, Math.min(0.8, delta[idx] + sign * brushStrength * falloff * falloff));
      }
    }
    setSculptVersion((vNum) => vNum + 1);
  };

  const resetBrushStrokes = () => {
    sculptDeltaRef.current = new Float32Array(SCULPT_GRID * SCULPT_GRID);
    setSculptVersion(0);
    onNotify('Cleared sculpt brush strokes');
  };

  const loadUploadedFile = (file: File, target: 'source' | 'depth') => {
    if (!file.type.startsWith('image/')) {
      onNotify('Please upload a valid PNG, JPG, or WebP image');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') return;
      if (target === 'depth') {
        setCustomDepthSrc(result);
        onNotify('Applied custom depth map');
      } else {
        const cleanName = file.name.replace(/\.[^.]+$/, '');
        setActiveSampleId(null);
        setSourceSrc(result);
        setSourceLabel(cleanName);
        setCustomDepthSrc(null);
        sculptDeltaRef.current = new Float32Array(SCULPT_GRID * SCULPT_GRID);
        setSculptVersion(0);
        setLayerMode('3d');
        setWorkspaceTab('generate');
        setSessionUploads((prev) => [
          {
            id: `upload-${Date.now()}`,
            label: cleanName,
            subtitle: 'Uploaded image',
            src: result,
          },
          ...prev.slice(0, 7),
        ]);
        onNotify(`Loaded ${file.name}`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadUploadedFile(file, 'source');
  };

  const handleSelectSample = (sampleId: string) => {
    const match = SAMPLE_ASSETS.find((s) => s.id === sampleId);
    if (!match) return;
    setActiveSampleId(match.id);
    setSourceSrc(match.src);
    setSourceLabel(match.label);
    setCustomDepthSrc(null);
    sculptDeltaRef.current = new Float32Array(SCULPT_GRID * SCULPT_GRID);
    setSculptVersion(0);
    setLayerMode('3d');
    setWorkspaceTab('generate');
    updateSettings((prev) => ({
      ...prev,
      depthMode: match.defaultDepthMode,
      depthStrength: match.defaultDepthStrength,
      smoothing: match.defaultSmoothing,
      contrast: match.defaultContrast,
      depthCutoff: match.defaultCutoff,
    }));
  };

  const safeSlug = sourceLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'model';

  const handleExportFormat = async (format: ExportFormatId) => {
    if (!reliefData) return;
    if (format === 'depth') {
      downloadCanvasPNG(reliefData.depthCanvas, `depthify-${safeSlug}-depth.png`);
      onNotify('Downloaded Depth Map PNG');
      return;
    }
    if (format === 'normal') {
      downloadCanvasPNG(reliefData.normalCanvas, `depthify-${safeSlug}-normal.png`);
      onNotify('Downloaded Normal Map PNG');
      return;
    }
    if (format === 'ao') {
      downloadCanvasPNG(reliefData.aoCanvas, `depthify-${safeSlug}-ao.png`);
      onNotify('Downloaded AO Map PNG');
      return;
    }
    if (layerMode !== '3d') {
      setLayerMode('3d');
      onNotify('Switched to 3D View — click Download again');
      return;
    }
    if (!viewportRef.current) return;

    setIsExporting(true);
    try {
      if (format === 'glb') {
        await viewportRef.current.exportGLB(`depthify-${safeSlug}.glb`);
        onNotify('Exported GLB 3D model');
      } else if (format === 'stl') {
        viewportRef.current.exportSTL(`depthify-${safeSlug}.stl`);
        onNotify('Exported STL 3D print mesh');
      } else if (format === 'obj') {
        viewportRef.current.exportOBJ(`depthify-${safeSlug}.obj`);
        onNotify('Exported OBJ mesh');
      } else if (format === 'render') {
        viewportRef.current.exportSnapshotPNG(`depthify-${safeSlug}-render.png`);
        onNotify('Saved 3D render PNG');
      }
    } catch {
      onNotify(`Failed to export ${format.toUpperCase()}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleReset = () => {
    const activeSample = SAMPLE_ASSETS.find((s) => s.id === activeSampleId);
    sculptDeltaRef.current = new Float32Array(SCULPT_GRID * SCULPT_GRID);
    setSculptVersion(0);
    setDisplayMode('textured');
    setLayerMode('3d');
    setLightingMood('studio');
    setActiveCamera('hero');
    updateSettings(() => ({
      ...DEFAULT_SETTINGS,
      depthMode: activeSample?.defaultDepthMode ?? 'ai',
      depthStrength: activeSample?.defaultDepthStrength ?? 0.96,
      smoothing: activeSample?.defaultSmoothing ?? 1,
      contrast: activeSample?.defaultContrast ?? 1.24,
      depthCutoff: activeSample?.defaultCutoff ?? 0.16,
    }));
    viewportRef.current?.resetView();
    onNotify('Reset all parameters');
  };

  const isGenerating = isProcessing || (settings.depthMode === 'ai' && !customDepthSrc && aiState.status === 'loading');
  const libraryAssets: SessionAsset[] = [
    ...sessionUploads,
    ...SAMPLE_ASSETS.map((s) => ({
      id: s.id,
      label: s.label,
      subtitle: s.subtitle,
      src: s.src,
      sampleId: s.id,
    })),
  ];

  const resolutionTier =
    settings.resolution <= 192 ? 'low' : settings.resolution <= 256 ? 'medium' : 'high';

  return (
    <div
      className="flex flex-col min-h-screen lg:h-screen lg:overflow-hidden bg-[#0b0f15] text-zinc-100 select-none"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={handleDrop}
    >
      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) loadUploadedFile(f, 'source');
          e.target.value = '';
        }}
      />
      <input
        ref={depthInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) loadUploadedFile(f, 'depth');
          e.target.value = '';
        }}
      />

      {/* TOP STUDIO WORKSPACE BAR */}
      <header className="h-12 shrink-0 bg-[#10161f] border-b border-[#222c3a] px-3 sm:px-4 flex items-center justify-between gap-4">
        {/* Left: Back + Brand + Project Name */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExitToHome}
            className="inline-flex items-center gap-2 text-zinc-100 hover:text-sky-400 transition-colors shrink-0 whitespace-nowrap"
            title="Back to Depthify landing page"
          >
            <ArrowLeft className="h-4 w-4 text-zinc-400" />
            <Box className="h-4 w-4 text-sky-400" />
            <span className="font-display text-sm font-semibold tracking-tight">Depthify</span>
          </button>

          <span className="hidden sm:inline text-zinc-600" aria-hidden="true">›</span>

          <div className="hidden sm:flex items-center gap-1.5 text-xs truncate">
            <span className="text-zinc-400">Project:</span>
            <span className="font-medium text-zinc-100 truncate max-w-[180px]">
              {sourceLabel.replace(/\s+/g, '_')}
            </span>
          </div>
        </div>

        {/* Center: 4 Workspace Tabs */}
        <nav aria-label="Studio workspace tabs" className="flex items-center gap-1 sm:gap-5 h-full overflow-x-auto">
          {(
            [
              { id: 'generate', label: 'Generate' },
              { id: 'refine', label: 'Edit & Refine' },
              { id: 'export', label: 'Export & Engine' },
              { id: 'library', label: 'Assets Library' },
            ] as Array<{ id: StudioWorkspaceTab; label: string }>
          ).map((tab) => {
            const active = workspaceTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setWorkspaceTab(tab.id)}
                className={`relative h-full px-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center ${
                  active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-sky-400" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Undo/Redo + Upload */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center rounded-md border border-[#253140] bg-[#0c1118] p-0.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={past.length === 0}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="inline-flex h-6 w-6 items-center justify-center rounded text-zinc-300 hover:bg-[#1a2330] disabled:opacity-30 transition-colors"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0}
              title="Redo (Ctrl+Shift+Z)"
              aria-label="Redo"
              className="inline-flex h-6 w-6 items-center justify-center rounded text-zinc-300 hover:bg-[#1a2330] disabled:opacity-30 transition-colors"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2d3b4d] bg-[#161f2b] hover:bg-[#1e2938] px-3 py-1.5 text-xs font-medium text-zinc-100 transition-colors whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-sky-400" />
            <span>Upload Image</span>
          </button>
        </div>
      </header>

      {/* MAIN 3-COLUMN STUDIO BODY */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* LEFT DOCKED PANEL: Asset & Input / Controls */}
        <aside className="w-full lg:w-[292px] xl:w-[308px] shrink-0 bg-[#10161f] border-b lg:border-b-0 lg:border-r border-[#222c3a] flex flex-col min-h-0 overflow-y-auto">
          <div className="px-4 py-3 border-b border-[#222c3a] flex items-center justify-between">
            <h2 className="text-xs font-semibold text-zinc-100 tracking-wide">
              {workspaceTab === 'refine'
                ? 'Edit & Refine'
                : workspaceTab === 'export'
                ? 'Engine & Lighting'
                : 'Asset & Input'}
            </h2>
            <button
              type="button"
              onClick={handleReset}
              className="text-[11px] text-zinc-400 hover:text-sky-400 transition-colors"
            >
              Reset
            </button>
          </div>

          <div className="p-4 space-y-5 flex-1">
            {/* Source Input Thumbnail (always visible in Generate & Export) */}
            {(workspaceTab === 'generate' || workspaceTab === 'export' || workspaceTab === 'library') && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                  <FolderOpen className="h-3.5 w-3.5 text-zinc-400" />
                  <span>Source Input</span>
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="group relative w-full rounded-lg border border-[#263242] bg-[#0a0f15] p-2 hover:border-sky-500/60 transition-colors text-left"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-md bg-[#090d12]">
                    <img
                      src={sourceSrc}
                      alt={sourceLabel}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-zinc-300 truncate font-medium">
                      {sourceLabel}
                    </span>
                    <span className="font-mono-tabular text-zinc-500 shrink-0">
                      {reliefData ? `${reliefData.sourceWidth}×${reliefData.sourceHeight}` : '...'}
                    </span>
                  </div>
                  <div className="pointer-events-none absolute inset-2 bottom-7 rounded-md bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-xs font-medium text-white gap-1.5">
                    <ImagePlus className="h-4 w-4 text-sky-400" />
                    <span>Replace Image</span>
                  </div>
                </button>
              </div>
            )}

            {/* GENERATE TAB: Processing Parameters */}
            {(workspaceTab === 'generate' || workspaceTab === 'library') && (
              <div className="space-y-4 pt-3 border-t border-[#222c3a]">
                <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-sky-400" />
                  <span>Processing Parameters</span>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] text-zinc-400">Model Type</div>
                  <div className="grid grid-cols-3 rounded-md border border-[#253140] bg-[#0b1017] p-0.5 gap-0.5">
                    {(
                      [
                        { id: 'organic', label: 'Organic' },
                        { id: 'object', label: 'Object' },
                        { id: 'architecture', label: 'Arch.' },
                      ] as Array<{ id: ModelTypePreset; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => applyModelType(opt.id)}
                        className={`py-1.5 text-[11px] font-medium rounded transition-colors ${
                          modelType === opt.id
                            ? 'bg-[#2a384b] text-white'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] text-zinc-400">Density</div>
                  <div className="grid grid-cols-3 rounded-md border border-[#253140] bg-[#0b1017] p-0.5 gap-0.5">
                    {(
                      [
                        { id: 'low', label: 'Low', res: 192 },
                        { id: 'medium', label: 'Medium', res: 256 },
                        { id: 'high', label: 'High', res: 320 },
                      ] as Array<{ id: string; label: string; res: 192 | 256 | 320 }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateSettings((s) => ({ ...s, resolution: opt.res }))}
                        className={`py-1.5 text-[11px] font-medium rounded transition-colors ${
                          resolutionTier === opt.id
                            ? 'bg-[#2a384b] text-white'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] text-zinc-400">Depth Engine</div>
                  <div className="grid grid-cols-5 rounded-md border border-[#253140] bg-[#0b1017] p-0.5 gap-0.5">
                    {DEPTH_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => updateSettings((s) => ({ ...s, depthMode: m.id }))}
                        className={`py-1 text-[10px] font-medium rounded transition-colors ${
                          settings.depthMode === m.id
                            ? 'bg-[#2a384b] text-sky-300'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3.5 pt-1">
                  <StudioSlider
                    label="Depth Detail"
                    value={settings.depthStrength}
                    min={0.1}
                    max={1.6}
                    step={0.02}
                    display={`${Math.round((settings.depthStrength / 1.6) * 100)}%`}
                    onChange={(v) => updateSettings((s) => ({ ...s, depthStrength: v }), false)}
                  />
                  <StudioSlider
                    label="Smoothness"
                    value={settings.smoothing}
                    min={0}
                    max={5}
                    step={1}
                    display={`${Math.round((settings.smoothing / 5) * 100)}%`}
                    onChange={(v) => updateSettings((s) => ({ ...s, smoothing: v }))}
                  />
                  <StudioSlider
                    label="Depth Contrast"
                    value={settings.contrast}
                    min={0.5}
                    max={2.2}
                    step={0.05}
                    display={settings.contrast.toFixed(2)}
                    onChange={(v) => updateSettings((s) => ({ ...s, contrast: v }), false)}
                  />
                  <StudioSlider
                    label="Edge Cutoff"
                    value={settings.depthCutoff}
                    min={0}
                    max={0.55}
                    step={0.01}
                    display={`${Math.round(settings.depthCutoff * 100)}%`}
                    onChange={(v) => updateSettings((s) => ({ ...s, depthCutoff: v }), false)}
                  />
                  <StudioSlider
                    label="Normal Map Strength"
                    value={settings.normalDetail}
                    min={0}
                    max={1.2}
                    step={0.02}
                    display={`${Math.round((settings.normalDetail / 1.2) * 100)}%`}
                    onChange={(v) => updateSettings((s) => ({ ...s, normalDetail: v }), false)}
                  />
                  <StudioSlider
                    label="Tear Threshold"
                    value={settings.tearThreshold}
                    min={0.08}
                    max={1.0}
                    step={0.02}
                    display={settings.tearThreshold.toFixed(2)}
                    onChange={(v) => updateSettings((s) => ({ ...s, tearThreshold: v }), false)}
                  />
                </div>
              </div>
            )}

            {/* EDIT & REFINE TAB: Brush, Color, PBR, Transform */}
            {workspaceTab === 'refine' && (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => {
                    setLayerMode('depth');
                    setBrushEnabled(true);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-sky-500/40 bg-sky-500/12 hover:bg-sky-500/20 px-3 py-2 text-xs font-medium text-sky-300 transition-colors"
                >
                  <Paintbrush className="h-3.5 w-3.5" />
                  <span>Open Depth Sculpt Brush</span>
                </button>

                <div className="space-y-1.5">
                  <div className="text-[11px] text-zinc-400">Surface Finish</div>
                  <div className="grid grid-cols-4 rounded-md border border-[#253140] bg-[#0b1017] p-0.5 gap-0.5">
                    {FINISH_OPTIONS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => updateSettings((s) => ({ ...s, surfaceFinish: f.id }))}
                        className={`py-1.5 text-[11px] font-medium rounded transition-colors ${
                          settings.surfaceFinish === f.id
                            ? 'bg-[#2a384b] text-white'
                            : 'text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-[#222c3a] space-y-3">
                  <div className="text-[11px] font-medium text-zinc-300">PBR Material</div>
                  <StudioSlider
                    label="Roughness"
                    value={settings.roughness}
                    min={0.05}
                    max={1.0}
                    step={0.02}
                    display={settings.roughness.toFixed(2)}
                    onChange={(v) => updateSettings((s) => ({ ...s, roughness: v }), false)}
                  />
                  <StudioSlider
                    label="Metalness"
                    value={settings.metalness}
                    min={0}
                    max={1.0}
                    step={0.02}
                    display={settings.metalness.toFixed(2)}
                    onChange={(v) => updateSettings((s) => ({ ...s, metalness: v }), false)}
                  />
                  <StudioSlider
                    label="Clearcoat"
                    value={settings.clearcoat}
                    min={0}
                    max={1.0}
                    step={0.02}
                    display={settings.clearcoat.toFixed(2)}
                    onChange={(v) => updateSettings((s) => ({ ...s, clearcoat: v }), false)}
                  />
                </div>

                <div className="pt-2 border-t border-[#222c3a] space-y-3">
                  <div className="text-[11px] font-medium text-zinc-300">Color Grading</div>
                  <StudioSlider
                    label="Brightness"
                    value={settings.brightness}
                    min={0.5}
                    max={1.6}
                    step={0.02}
                    display={`${Math.round(settings.brightness * 100)}%`}
                    onChange={(v) => updateSettings((s) => ({ ...s, brightness: v }), false)}
                  />
                  <StudioSlider
                    label="Contrast"
                    value={settings.imageContrast}
                    min={0.5}
                    max={1.8}
                    step={0.02}
                    display={`${Math.round(settings.imageContrast * 100)}%`}
                    onChange={(v) => updateSettings((s) => ({ ...s, imageContrast: v }), false)}
                  />
                  <StudioSlider
                    label="Saturation"
                    value={settings.saturation}
                    min={0}
                    max={2.0}
                    step={0.02}
                    display={`${Math.round(settings.saturation * 100)}%`}
                    onChange={(v) => updateSettings((s) => ({ ...s, saturation: v }), false)}
                  />
                </div>

                <div className="pt-2 border-t border-[#222c3a] space-y-3">
                  <div className="text-[11px] font-medium text-zinc-300">3D Transform</div>
                  <StudioSlider
                    label="Z-Extrude Scale"
                    value={settings.scaleZ}
                    min={0.4}
                    max={2.0}
                    step={0.05}
                    display={`${settings.scaleZ.toFixed(2)}×`}
                    onChange={(v) => updateSettings((s) => ({ ...s, scaleZ: v }), false)}
                  />
                  <StudioSlider
                    label="Tilt X"
                    value={settings.tiltX}
                    min={-30}
                    max={30}
                    step={1}
                    display={`${settings.tiltX}°`}
                    onChange={(v) => updateSettings((s) => ({ ...s, tiltX: v }), false)}
                  />
                  <StudioSlider
                    label="Tilt Y"
                    value={settings.tiltY}
                    min={-30}
                    max={30}
                    step={1}
                    display={`${settings.tiltY}°`}
                    onChange={(v) => updateSettings((s) => ({ ...s, tiltY: v }), false)}
                  />
                </div>

                <div className="pt-2 border-t border-[#222c3a] grid grid-cols-2 gap-y-2.5 gap-x-2 text-xs text-zinc-300">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.showGizmo)}
                      onChange={(e) => updateSettings((s) => ({ ...s, showGizmo: e.target.checked }))}
                      className="h-3.5 w-3.5 rounded accent-sky-500"
                    />
                    Axis Gizmo
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.showGrid}
                      onChange={(e) => updateSettings((s) => ({ ...s, showGrid: e.target.checked }))}
                      className="h-3.5 w-3.5 rounded accent-sky-500"
                    />
                    Floor Grid
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.showFrame}
                      onChange={(e) => updateSettings((s) => ({ ...s, showFrame: e.target.checked }))}
                      className="h-3.5 w-3.5 rounded accent-sky-500"
                    />
                    Thin Frame
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.invert}
                      onChange={(e) => updateSettings((s) => ({ ...s, invert: e.target.checked }))}
                      className="h-3.5 w-3.5 rounded accent-sky-500"
                    />
                    Invert Depth
                  </label>
                </div>
              </div>
            )}

            {/* EXPORT & ENGINE TAB: Lighting + Custom Depth Upload */}
            {workspaceTab === 'export' && (
              <div className="space-y-4 pt-3 border-t border-[#222c3a]">
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-zinc-300">Custom Depth Map Override</div>
                  <button
                    type="button"
                    onClick={() => depthInputRef.current?.click()}
                    className="w-full rounded-md border border-[#2a384b] bg-[#0b1017] hover:border-sky-500/60 px-3 py-2 text-xs text-zinc-200 transition-colors"
                  >
                    {customDepthSrc ? 'Replace Custom Depth PNG' : '+ Upload Custom Depth Map'}
                  </button>
                  {customDepthSrc && (
                    <button
                      type="button"
                      onClick={() => setCustomDepthSrc(null)}
                      className="text-[11px] text-zinc-400 hover:text-sky-400"
                    >
                      Revert to AI depth map
                    </button>
                  )}
                </div>

                <div className="pt-2 border-t border-[#222c3a] space-y-3">
                  <div className="text-[11px] font-medium text-zinc-300">Studio Lighting</div>
                  <StudioSlider
                    label="Key Angle"
                    value={settings.lightAngle}
                    min={-180}
                    max={180}
                    step={2}
                    display={`${settings.lightAngle}°`}
                    onChange={(v) => updateSettings((s) => ({ ...s, lightAngle: v }), false)}
                  />
                  <StudioSlider
                    label="Key Intensity"
                    value={settings.lightIntensity}
                    min={0.8}
                    max={3.6}
                    step={0.1}
                    display={settings.lightIntensity.toFixed(1)}
                    onChange={(v) => updateSettings((s) => ({ ...s, lightIntensity: v }), false)}
                  />
                  <StudioSlider
                    label="Exposure"
                    value={settings.exposure}
                    min={0.6}
                    max={1.8}
                    step={0.02}
                    display={settings.exposure.toFixed(2)}
                    onChange={(v) => updateSettings((s) => ({ ...s, exposure: v }), false)}
                  />

                  <div className="space-y-1.5">
                    <div className="text-[11px] text-zinc-400">Key Color</div>
                    <div className="flex gap-2">
                      {KEY_LIGHT_SWATCHES.map((sw) => (
                        <button
                          key={sw.color}
                          type="button"
                          onClick={() => updateSettings((s) => ({ ...s, keyLightColor: sw.color }))}
                          title={sw.label}
                          className={`h-6 w-6 rounded-full border-2 ${
                            settings.keyLightColor === sw.color
                              ? 'border-sky-400 scale-110'
                              : 'border-[#334155]'
                          }`}
                          style={{ backgroundColor: sw.color }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] text-zinc-400">Rim Color</div>
                    <div className="flex gap-2">
                      {RIM_LIGHT_SWATCHES.map((sw) => (
                        <button
                          key={sw.color}
                          type="button"
                          onClick={() => updateSettings((s) => ({ ...s, rimLightColor: sw.color }))}
                          title={sw.label}
                          className={`h-6 w-6 rounded-full border-2 ${
                            settings.rimLightColor === sw.color
                              ? 'border-sky-400 scale-110'
                              : 'border-[#334155]'
                          }`}
                          style={{ backgroundColor: sw.color }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* CENTER 3D VIEWPORT STAGE + BOTTOM PIPELINE STRIP */}
        <section className="flex-1 flex flex-col min-w-0 min-h-[520px] bg-[#090d12]">
          {/* Viewport Canvas Area */}
          <div className="relative flex-1 min-h-[420px] overflow-hidden">
            {/* Top Floating Mode Switcher (Shaded / Wireframe / Textured / Normal Map / Point Cloud) */}
            <div className="absolute top-3.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-0.5 rounded-lg border border-[#2a3646] bg-[#10161f]/90 backdrop-blur-md p-1 shadow-xl">
              {layerMode === '3d' ? (
                DISPLAY_MODES.map((m) => {
                  const active = displayMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => applyDisplayMode(m.id)}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#2a384b] text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })
              ) : (
                <div className="flex items-center gap-2 px-2">
                  <button
                    type="button"
                    onClick={() => setLayerMode('3d')}
                    className="inline-flex items-center gap-1 rounded-md bg-sky-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-sky-500 whitespace-nowrap"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    <span>Back to 3D</span>
                  </button>
                  <span className="text-xs text-zinc-300 capitalize whitespace-nowrap pr-1">
                    {layerMode === 'compare'
                      ? `Compare (${compareSplit}%)`
                      : layerMode === 'depth'
                      ? 'Displacement Map'
                      : `${layerMode} Map`}
                  </span>
                  {layerMode === 'depth' && (
                    <button
                      type="button"
                      onClick={() => setBrushEnabled((b) => !b)}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                        brushEnabled ? 'bg-sky-500 text-zinc-950' : 'bg-[#243040] text-zinc-200'
                      }`}
                    >
                      <Paintbrush className="h-3 w-3" />
                      <span>{brushEnabled ? 'Brush ON' : 'Sculpt'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Active 3D Viewport */}
            {layerMode === '3d' && (
              <ReliefViewport3D
                ref={viewportRef}
                reliefData={reliefData}
                settings={settings}
                onStats={setStats}
              />
            )}

            {/* 2D Map Inspector (Albedo / Displacement / Normal / AO) */}
            {(layerMode === 'albedo' || layerMode === 'depth' || layerMode === 'normal' || layerMode === 'ao') && (
              <div className="h-full w-full flex flex-col items-center justify-center p-10 pt-16 gap-3 bg-[#090d12]">
                <canvas
                  ref={mapCanvasRef}
                  onPointerDown={(e) => {
                    if (layerMode === 'depth' && brushEnabled) {
                      isPaintingRef.current = true;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      applyBrushAtEvent(e);
                    }
                  }}
                  onPointerMove={(e) => {
                    if (isPaintingRef.current) applyBrushAtEvent(e);
                  }}
                  onPointerUp={() => {
                    isPaintingRef.current = false;
                  }}
                  onPointerLeave={() => {
                    isPaintingRef.current = false;
                  }}
                  className={`max-h-[82%] max-w-full rounded-lg border border-[#2a3646] shadow-2xl touch-none ${
                    layerMode === 'depth' && brushEnabled ? 'cursor-crosshair' : ''
                  }`}
                />
                {layerMode === 'depth' && brushEnabled && (
                  <div className="flex flex-wrap items-center justify-center gap-3 rounded-lg bg-[#10161f]/95 border border-[#2a3646] px-4 py-2 text-xs text-zinc-200">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setBrushDirection('raise')}
                        className={`px-2 py-0.5 rounded font-medium ${
                          brushDirection === 'raise' ? 'bg-sky-600 text-white' : 'text-zinc-400'
                        }`}
                      >
                        + Raise
                      </button>
                      <button
                        type="button"
                        onClick={() => setBrushDirection('lower')}
                        className={`px-2 py-0.5 rounded font-medium ${
                          brushDirection === 'lower' ? 'bg-sky-600 text-white' : 'text-zinc-400'
                        }`}
                      >
                        − Lower
                      </button>
                    </div>
                    <label className="flex items-center gap-2">
                      <span className="text-zinc-400">Size</span>
                      <input
                        type="range"
                        min={4}
                        max={36}
                        value={brushSize}
                        onChange={(e) => setBrushSize(Number(e.target.value))}
                        className="w-20 accent-sky-400"
                      />
                    </label>
                    <label className="flex items-center gap-2">
                      <span className="text-zinc-400">Force</span>
                      <input
                        type="range"
                        min={0.02}
                        max={0.2}
                        step={0.01}
                        value={brushStrength}
                        onChange={(e) => setBrushStrength(Number(e.target.value))}
                        className="w-20 accent-sky-400"
                      />
                    </label>
                    {sculptVersion > 0 && (
                      <button
                        type="button"
                        onClick={resetBrushStrokes}
                        className="text-zinc-400 hover:text-red-400"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Split Compare View */}
            {layerMode === 'compare' && (
              <div className="h-full w-full flex items-center justify-center p-10 pt-16 bg-[#090d12]">
                <div className="relative max-h-full max-w-full overflow-hidden rounded-lg border border-[#2a3646]">
                  <canvas
                    ref={compareAlbedoCanvasRef}
                    className="block max-h-[500px] w-auto max-w-full"
                  />
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - compareSplit}% 0 0)` }}
                  >
                    <canvas
                      ref={compareDepthCanvasRef}
                      className="block h-full w-full object-cover"
                    />
                  </div>
                  <div
                    className="pointer-events-none absolute inset-y-0 w-0.5 bg-sky-400 shadow"
                    style={{ left: `${compareSplit}%` }}
                  />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={compareSplit}
                    onChange={(e) => setCompareSplit(Number(e.target.value))}
                    aria-label="Compare depth map against original image"
                    className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
                  />
                  <div className="pointer-events-none absolute top-3 left-3 rounded bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white">
                    Depth Map
                  </div>
                  <div className="pointer-events-none absolute top-3 right-3 rounded bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white">
                    Original
                  </div>
                </div>
              </div>
            )}

            {/* Assets Library Overlay when tab is active */}
            {workspaceTab === 'library' && (
              <div className="absolute inset-0 z-30 bg-[#0b0f15]/95 backdrop-blur-md p-6 overflow-y-auto">
                <div className="max-w-4xl mx-auto space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-display text-lg font-semibold text-white">Assets Library</h3>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Select a sample scene or upload any 2D image to generate a 3D model locally.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 hover:bg-sky-500 px-3.5 py-2 text-xs font-medium text-white"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload New Image</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {libraryAssets.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          if (item.sampleId) {
                            handleSelectSample(item.sampleId);
                          } else {
                            setActiveSampleId(null);
                            setSourceSrc(item.src);
                            setSourceLabel(item.label);
                            setWorkspaceTab('generate');
                            setLayerMode('3d');
                          }
                        }}
                        className="group rounded-xl border border-[#253140] bg-[#10161f] overflow-hidden text-left hover:border-sky-500/60 transition-colors"
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden bg-black">
                          <img
                            src={item.src}
                            alt={item.label}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                        </div>
                        <div className="p-3">
                          <div className="text-xs font-medium text-zinc-100 truncate">{item.label}</div>
                          <div className="text-[11px] text-zinc-400 truncate mt-0.5">{item.subtitle}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Real Telemetry Readout (bottom-left of viewport) */}
            {layerMode === '3d' && workspaceTab !== 'library' && (
              <div className="pointer-events-none hidden sm:block absolute bottom-14 left-3.5 z-10 rounded-md border border-[#232f3f]/90 bg-[#0d121a]/80 backdrop-blur-xs px-3 py-2 text-[11px] font-mono-tabular leading-relaxed text-zinc-300">
                <div>FPS: <span className="text-white">{stats.fps}</span></div>
                <div>Verts: <span className="text-white">{formatCompactCount(stats.verts)}</span></div>
                <div>Polys: <span className="text-white">{formatCompactCount(stats.polys)}</span></div>
                <div>
                  Textures:{' '}
                  <span className="text-white">
                    {reliefData ? `${reliefData.albedoCanvas.width}px` : '—'}
                  </span>
                </div>
                <div>Render: <span className="text-sky-300">{stats.rendererLabel}</span></div>
              </div>
            )}

            {/* Bottom Floating Viewport Toolbar (Tools | Lighting | Camera) */}
            {layerMode === '3d' && workspaceTab !== 'library' && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 max-w-[96%] overflow-x-auto">
                {/* Tool icons */}
                <div className="flex items-center gap-0.5 rounded-lg border border-[#2a3646] bg-[#10161f]/92 backdrop-blur-md p-1 shadow-lg shrink-0">
                  <button
                    type="button"
                    onClick={() => updateSettings((s) => ({ ...s, showGizmo: !s.showGizmo }), false)}
                    title="Toggle axis gizmo"
                    className={`p-1.5 rounded-md transition-colors ${
                      settings.showGizmo ? 'bg-[#2a384b] text-sky-300' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Move3d className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSettings((s) => ({ ...s, autoRotate: !s.autoRotate }), false)}
                    title="Toggle auto-rotate"
                    className={`p-1.5 rounded-md transition-colors ${
                      settings.autoRotate ? 'bg-[#2a384b] text-sky-300' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => viewportRef.current?.zoomBy(0.84)}
                    title="Zoom in"
                    className="p-1.5 rounded-md text-zinc-400 hover:text-white transition-colors"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => viewportRef.current?.zoomBy(1.18)}
                    title="Zoom out"
                    className="p-1.5 rounded-md text-zinc-400 hover:text-white transition-colors"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => viewportRef.current?.resetView()}
                    title="Reset camera view"
                    className="p-1.5 rounded-md text-zinc-400 hover:text-white transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayerMode('compare')}
                    title="Split compare original vs depth"
                    className="p-1.5 rounded-md text-zinc-400 hover:text-white transition-colors"
                  >
                    <SplitSquareHorizontal className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Lighting Mood */}
                <div className="hidden sm:flex items-center gap-0.5 rounded-lg border border-[#2a3646] bg-[#10161f]/92 backdrop-blur-md p-1 shadow-lg shrink-0">
                  {(
                    [
                      { id: 'studio', label: 'Studio' },
                      { id: 'natural', label: 'Natural' },
                      { id: 'dramatic', label: 'Dramatic' },
                    ] as Array<{ id: LightingMood; label: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => applyLightingMood(m.id)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                        lightingMood === m.id
                          ? 'bg-[#2a384b] text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* Camera Presets */}
                <div className="hidden md:flex items-center gap-0.5 rounded-lg border border-[#2a3646] bg-[#10161f]/92 backdrop-blur-md p-1 shadow-lg shrink-0">
                  {(
                    [
                      { id: 'front', label: 'Front' },
                      { id: 'top', label: 'Top' },
                      { id: 'isometric', label: 'Isometric' },
                      { id: 'hero', label: 'Perspective' },
                    ] as Array<{ id: CameraPreset; label: string }>
                  ).map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => applyCamera(cam.id)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                        activeCamera === cam.id
                          ? 'bg-[#2a384b] text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Drag-and-Drop Overlay */}
            {isDraggingFile && (
              <div className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center bg-sky-950/75 border-2 border-dashed border-sky-400 text-white">
                <ImagePlus className="h-9 w-9 mb-2 text-sky-300" />
                <p className="font-display text-lg font-semibold">Drop your 2D image here</p>
                <p className="text-xs text-sky-200 mt-1">Generates a live 3D model completely in your browser</p>
              </div>
            )}

            {errorMsg && (
              <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#090d12]/92 p-6 text-center">
                <div className="max-w-sm">
                  <p className="font-display text-lg font-semibold text-white">Image error</p>
                  <p className="mt-1.5 text-sm text-zinc-400">{errorMsg}</p>
                  <button
                    type="button"
                    onClick={() => handleSelectSample(SAMPLE_ASSETS[0].id)}
                    className="mt-4 rounded-lg bg-sky-600 px-4 py-2 text-xs font-medium text-white hover:bg-sky-500"
                  >
                    Load sample image
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* BOTTOM 3-STEP PIPELINE & QUICK SAMPLE STRIP */}
          <div className="shrink-0 bg-[#0e141c] border-t border-[#222c3a] px-3 py-2.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            {/* 3-Step Real Generation Pipeline */}
            <div className="grid grid-cols-3 gap-2 flex-1 max-w-2xl">
              <div className="flex items-center gap-2 rounded-lg border border-[#243040] bg-[#121923] px-2.5 py-2 min-w-0">
                <Cpu className="h-4 w-4 text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-zinc-100 truncate">
                    Step 1: Depth
                  </div>
                  <div className="text-[10px] font-mono-tabular text-zinc-400 truncate">
                    {aiState.status === 'loading'
                      ? `${Math.max(8, aiState.progress)}%...`
                      : depthTimeSec !== null
                      ? `Done, ${depthTimeSec}s`
                      : 'Ready'}
                  </div>
                </div>
                {aiState.status !== 'loading' && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 ml-auto hidden sm:block" />
                )}
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-[#243040] bg-[#121923] px-2.5 py-2 min-w-0">
                <Box className="h-4 w-4 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-zinc-100 truncate">
                    Step 2: Mesh
                  </div>
                  <div className="text-[10px] font-mono-tabular text-zinc-400 truncate">
                    {isProcessing
                      ? 'Building...'
                      : meshTimeSec !== null
                      ? `Done, ${meshTimeSec}s`
                      : 'Ready'}
                  </div>
                </div>
                {!isProcessing && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 ml-auto hidden sm:block" />
                )}
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-[#243040] bg-[#121923] px-2.5 py-2 min-w-0">
                <SlidersHorizontal className="h-4 w-4 text-sky-300 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-zinc-100 truncate">
                    Step 3: PBR Maps
                  </div>
                  <div className="text-[10px] font-mono-tabular text-zinc-400 truncate">
                    {reliefData ? `${reliefData.albedoCanvas.width}px Ready` : 'Pending'}
                  </div>
                </div>
                {reliefData && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 ml-auto hidden sm:block" />
                )}
              </div>
            </div>

            {/* Right-side Quick Switch Sample Thumbnails */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 xl:pb-0">
              {SAMPLE_ASSETS.map((s) => {
                const active = activeSampleId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectSample(s.id)}
                    title={`Switch to ${s.label}`}
                    className={`h-11 w-14 rounded-md overflow-hidden border transition-all shrink-0 ${
                      active
                        ? 'border-sky-400 ring-1 ring-sky-400/50'
                        : 'border-[#263242] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={s.src}
                      alt={s.label}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* RIGHT DOCKED PANEL: 3D Outputs & Material Info */}
        <aside className="w-full lg:w-[272px] xl:w-[288px] shrink-0 bg-[#10161f] border-t lg:border-t-0 lg:border-l border-[#222c3a] flex flex-col min-h-0 overflow-y-auto">
          <div className="px-4 py-3 border-b border-[#222c3a]">
            <h2 className="text-xs font-semibold text-zinc-100 tracking-wide">
              3D Outputs &amp; Material Maps
            </h2>
          </div>

          <div className="p-4 space-y-5 flex-1">
            {/* Generation Status Banner */}
            <div
              className={`rounded-lg border px-3 py-2.5 flex items-center gap-2.5 text-xs font-medium ${
                isGenerating
                  ? 'border-sky-500/35 bg-sky-500/10 text-sky-200'
                  : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
              }`}
            >
              {isGenerating ? (
                <div className="h-3.5 w-3.5 rounded-full border-2 border-sky-400 border-t-transparent animate-spin shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              )}
              <span className="truncate">
                {isGenerating
                  ? settings.depthMode === 'ai' && aiState.status === 'loading'
                    ? aiState.message
                    : 'Updating 3D mesh...'
                  : '3D Generation Complete'}
              </span>
            </div>

            {/* 2x2 LIVE Material & Texture Map Previews */}
            <div className="space-y-2.5">
              <div className="text-xs font-medium text-zinc-200">
                Material &amp; Textures
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { id: 'albedo', label: 'Albedo / Diffuse', ref: thumbAlbedoRef },
                    { id: 'normal', label: 'Normal Map', ref: thumbNormalRef },
                    { id: 'depth', label: 'Displacement', ref: thumbDepthRef },
                    { id: 'ao', label: 'AO / Cavity', ref: thumbAoRef },
                  ] as Array<{
                    id: ViewportLayerMode;
                    label: string;
                    ref: React.MutableRefObject<HTMLCanvasElement | null>;
                  }>
                ).map((map) => {
                  const active = layerMode === map.id;
                  return (
                    <button
                      key={map.id}
                      type="button"
                      onClick={() => setLayerMode((prev) => (prev === map.id ? '3d' : map.id))}
                      className="group text-left"
                    >
                      <div
                        className={`aspect-square w-full overflow-hidden rounded-lg border transition-all bg-[#090d12] ${
                          active
                            ? 'border-sky-400 ring-1 ring-sky-400/40'
                            : 'border-[#253140] group-hover:border-sky-500/50'
                        }`}
                      >
                        <canvas
                          ref={map.ref}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div
                        className={`mt-1 text-[11px] truncate text-center ${
                          active ? 'text-sky-300 font-medium' : 'text-zinc-400 group-hover:text-zinc-200'
                        }`}
                      >
                        {map.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Export Model Selector List */}
            <div className="space-y-2.5 pt-3 border-t border-[#222c3a]">
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                <Download className="h-3.5 w-3.5 text-sky-400" />
                <span>Export Model</span>
              </div>

              <div className="rounded-lg border border-[#253140] bg-[#0b1017] overflow-hidden divide-y divide-[#1e2733]">
                {EXPORT_FORMATS.map((fmt) => {
                  const active = selectedExportFormat === fmt.id;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setSelectedExportFormat(fmt.id)}
                      className={`w-full px-3 py-2 flex items-center justify-between text-xs transition-colors ${
                        active
                          ? 'bg-[#1c2a3a] text-white font-medium'
                          : 'text-zinc-300 hover:bg-[#141c27]'
                      }`}
                    >
                      <span>{fmt.label}</span>
                      <span className="text-[10px] text-zinc-500">{fmt.hint}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => void handleExportFormat(selectedExportFormat)}
                disabled={isExporting || !reliefData}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-sky-500 hover:bg-sky-400 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition-colors disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {isExporting
                    ? 'Exporting...'
                    : `Download ${selectedExportFormat.toUpperCase()} Asset`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setLayerMode((m) => (m === 'compare' ? '3d' : 'compare'))}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#2a384b] bg-[#141b25] hover:bg-[#1c2633] px-4 py-2 text-xs font-medium text-zinc-200 transition-colors"
              >
                <SplitSquareHorizontal className="h-3.5 w-3.5 text-sky-400" />
                <span>{layerMode === 'compare' ? 'Back to 3D View' : 'Split Compare View'}</span>
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

interface StudioSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}

const StudioSlider: React.FC<StudioSliderProps> = ({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-zinc-300">{label}</span>
      <span className="font-mono-tabular text-zinc-100">{display}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full h-1.5 rounded-lg appearance-none bg-[#232f3f] accent-sky-400 cursor-pointer"
    />
  </div>
);
