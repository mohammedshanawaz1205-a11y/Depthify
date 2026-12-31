import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { CameraPreset, ProcessedReliefData, ReliefSettings, SurfaceFinish, ViewportStats } from '../types3d';
import { downloadDataURL, sampleDepthBilinear } from '../utils/depthEstimator';

export interface ReliefViewportHandle {
  exportSnapshotPNG: (filename?: string) => void;
  exportGLB: (filename?: string) => Promise<void>;
  exportSTL: (filename?: string) => void;
  exportOBJ: (filename?: string) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  zoomBy: (factor: number) => void;
  resetView: () => void;
}

interface ReliefViewport3DProps {
  reliefData: ProcessedReliefData | null;
  settings: ReliefSettings;
  onStats?: (stats: ViewportStats) => void;
}

const BACKDROP_COLORS: Record<ReliefSettings['backdrop'], number> = {
  dark: 0x0b0f16,
  studio: 0x161c26,
  light: 0xe6e9ef,
};

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  front: { pos: [0, 0, 4.3], target: [0, 0, 0.12] },
  hero: { pos: [1.95, 0.65, 3.85], target: [0, 0, 0.12] },
  isometric: { pos: [2.75, 2.0, 2.95], target: [0, 0, 0.1] },
  left: { pos: [-3.1, 0.25, 2.75], target: [0, 0, 0.12] },
  right: { pos: [3.1, 0.25, 2.75], target: [0, 0, 0.12] },
  top: { pos: [0, 3.6, 1.65], target: [0, 0, 0.1] },
};

const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 64, 14, 128, 64, 120);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.16)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Watertight extruded side walls & rear closing cap for solid 3D-printable bas-relief.
 */
function buildSolidSkirtGeometry(
  width: number,
  height: number,
  segX: number,
  segY: number,
  frontZ: Float32Array,
  backZ: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];

  const pushQuad = (
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    x3: number,
    y3: number,
    z3: number,
    u0: number,
    v0: number,
    u1: number,
    v1: number
  ) => {
    positions.push(x0, y0, z0, x1, y1, z1, x2, y2, z2);
    positions.push(x0, y0, z0, x2, y2, z2, x3, y3, z3);
    uvs.push(u0, v0, u1, v0, u1, v1);
    uvs.push(u0, v0, u1, v1, u0, v1);
  };

  const cols = segX + 1;
  const halfW = width / 2;
  const halfH = height / 2;

  // Top edge
  for (let ix = 0; ix < segX; ix += 1) {
    const u0 = ix / segX;
    const u1 = (ix + 1) / segX;
    pushQuad(
      -halfW + u0 * width, halfH, frontZ[ix],
      -halfW + u1 * width, halfH, frontZ[ix + 1],
      -halfW + u1 * width, halfH, backZ,
      -halfW + u0 * width, halfH, backZ,
      u0, 1, u1, 0
    );
  }
  // Bottom edge
  for (let ix = 0; ix < segX; ix += 1) {
    const u0 = ix / segX;
    const u1 = (ix + 1) / segX;
    pushQuad(
      -halfW + u1 * width, -halfH, frontZ[segY * cols + ix + 1],
      -halfW + u0 * width, -halfH, frontZ[segY * cols + ix],
      -halfW + u0 * width, -halfH, backZ,
      -halfW + u1 * width, -halfH, backZ,
      u1, 1, u0, 0
    );
  }
  // Left edge
  for (let iy = 0; iy < segY; iy += 1) {
    const v0 = iy / segY;
    const v1 = (iy + 1) / segY;
    pushQuad(
      -halfW, halfH - v1 * height, frontZ[(iy + 1) * cols],
      -halfW, halfH - v0 * height, frontZ[iy * cols],
      -halfW, halfH - v0 * height, backZ,
      -halfW, halfH - v1 * height, backZ,
      1 - v1, 1, 1 - v0, 0
    );
  }
  // Right edge
  for (let iy = 0; iy < segY; iy += 1) {
    const v0 = iy / segY;
    const v1 = (iy + 1) / segY;
    pushQuad(
      halfW, halfH - v0 * height, frontZ[iy * cols + segX],
      halfW, halfH - v1 * height, frontZ[(iy + 1) * cols + segX],
      halfW, halfH - v1 * height, backZ,
      halfW, halfH - v0 * height, backZ,
      1 - v0, 1, 1 - v1, 0
    );
  }
  // Rear cap
  pushQuad(-halfW, -halfH, backZ, halfW, -halfH, backZ, halfW, halfH, backZ, -halfW, halfH, backZ, 0, 0, 1, 1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Clean optional thin gallery bezel when the user explicitly toggles Frame ON.
 */
function buildThinFrameGroup(
  width: number,
  height: number,
  backZ: number,
  frontEdgeZ: number,
  material: THREE.Material
): THREE.Group {
  const frameGroup = new THREE.Group();
  frameGroup.name = 'GalleryFrame';
  const t = 0.032;
  const depth = Math.abs(frontEdgeZ - backZ) + 0.08;
  const cz = (backZ + frontEdgeZ) * 0.5;

  const bars: Array<[number, number, number, number, number]> = [
    [width + t * 2, t, 0, height / 2 + t / 2, cz],
    [width + t * 2, t, 0, -height / 2 - t / 2, cz],
    [t, height, -width / 2 - t / 2, 0, cz],
    [t, height, width / 2 + t / 2, 0, cz],
  ];

  for (const [bw, bh, x, y, z] of bars) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, depth), material);
    mesh.position.set(x, y, z);
    frameGroup.add(mesh);
  }
  return frameGroup;
}

/**
 * Filters triangle indices to suppress stretched "taffy bridge" triangles across
 * sharp silhouette depth jumps in frameless 3D Photo mode.
 */
function cullDepthTearTriangles(
  geometry: THREE.BufferGeometry,
  depthNormalized: Float32Array,
  tearThreshold: number
): void {
  if (tearThreshold >= 0.99) return;
  const index = geometry.getIndex();
  if (!index) return;
  const arr = index.array;
  const kept: number[] = [];

  for (let i = 0; i < arr.length; i += 3) {
    const a = arr[i];
    const b = arr[i + 1];
    const c = arr[i + 2];
    const da = depthNormalized[a];
    const db = depthNormalized[b];
    const dc = depthNormalized[c];
    const span = Math.max(da, db, dc) - Math.min(da, db, dc);
    if (span <= tearThreshold) {
      kept.push(a, b, c);
    }
  }

  geometry.setIndex(kept);
}

function disposeGroup(group: THREE.Group): void {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  const seenTex = new Set<THREE.Texture>();

  group.traverse((child) => {
    const m = child as THREE.Mesh & THREE.Points;
    if (m.geometry && !seenGeo.has(m.geometry)) {
      seenGeo.add(m.geometry);
      m.geometry.dispose();
    }
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      if (seenMat.has(mat)) continue;
      seenMat.add(mat);
      const std = mat as THREE.MeshStandardMaterial;
      for (const k of ['map', 'normalMap', 'aoMap', 'roughnessMap', 'metalnessMap'] as const) {
        const tex = std[k];
        if (tex && !seenTex.has(tex)) {
          seenTex.add(tex);
          tex.dispose();
        }
      }
      mat.dispose();
    }
  });
  group.clear();
}

function createAxisLabelSprite(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.font = '600 32px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
  ctx.fillText(text, 32, 32);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.24, 0.24, 1);
  return sprite;
}

function buildViewportGizmo(group: THREE.Group, width: number, height: number, depth: number, centerZ: number) {
  disposeGroup(group);
  const pad = 0.22;
  const bw = width + pad * 2;
  const bh = height + pad * 2;
  const bd = Math.max(0.95, depth + pad * 2.2);

  // Subtle wireframe bounding cube matching DCC viewport aesthetic
  const boxGeo = new THREE.BoxGeometry(bw, bh, bd);
  const edges = new THREE.EdgesGeometry(boxGeo);
  boxGeo.dispose();
  const boxMat = new THREE.LineBasicMaterial({
    color: 0xcbd5e1,
    transparent: true,
    opacity: 0.26,
  });
  const boxLines = new THREE.LineSegments(edges, boxMat);
  boxLines.position.z = centerZ;
  group.add(boxLines);

  // Thin circular orbit guide rings
  const ringRadius = Math.max(width, height) * 0.56;
  const ringPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 72; i += 1) {
    const a = (i / 72) * Math.PI * 2;
    ringPts.push(new THREE.Vector3(Math.cos(a) * ringRadius, Math.sin(a) * ringRadius, 0));
  }
  const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
  const ringMat = new THREE.LineBasicMaterial({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0.28,
  });

  const ringXY = new THREE.Line(ringGeo, ringMat);
  ringXY.position.z = centerZ;
  group.add(ringXY);

  const ringXZ = new THREE.Line(ringGeo.clone(), ringMat.clone());
  ringXZ.rotation.x = Math.PI / 2;
  ringXZ.position.z = centerZ;
  group.add(ringXZ);

  // Subtle X / Y / Z axis arrows & labels
  const arrowLen = Math.max(width, height) * 0.62;
  const arrowColor = 0xe2e8f0;
  const origin = new THREE.Vector3(0, 0, centerZ);

  const xArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), origin, arrowLen, arrowColor, 0.14, 0.08);
  const yArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), origin, arrowLen * 0.92, arrowColor, 0.14, 0.08);
  const zArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), origin, Math.max(1.15, bd * 0.95), arrowColor, 0.14, 0.08);
  for (const ah of [xArrow, yArrow, zArrow]) {
    (ah.line.material as THREE.LineBasicMaterial).transparent = true;
    (ah.line.material as THREE.LineBasicMaterial).opacity = 0.45;
    (ah.cone.material as THREE.MeshBasicMaterial).transparent = true;
    (ah.cone.material as THREE.MeshBasicMaterial).opacity = 0.55;
    group.add(ah);
  }

  const xLbl = createAxisLabelSprite('X');
  xLbl.position.set(arrowLen + 0.18, 0, centerZ);
  const yLbl = createAxisLabelSprite('Y');
  yLbl.position.set(0, arrowLen * 0.92 + 0.18, centerZ);
  const zLbl = createAxisLabelSprite('Z');
  zLbl.position.set(0, 0, centerZ + Math.max(1.15, bd * 0.95) + 0.18);
  group.add(xLbl, yLbl, zLbl);
}

export const ReliefViewport3D = forwardRef<ReliefViewportHandle, ReliefViewport3DProps>(
  function ReliefViewport3D({ reliefData, settings, onStats }, ref) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);

    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const modelGroupRef = useRef<THREE.Group | null>(null);
    const gizmoGroupRef = useRef<THREE.Group | null>(null);
    const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
    const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
    const shadowPlaneRef = useRef<THREE.Mesh | null>(null);
    const gridRef = useRef<THREE.GridHelper | null>(null);
    const isSoftwareGlRef = useRef<boolean>(false);
    const settingsRef = useRef<ReliefSettings>(settings);
    settingsRef.current = settings;
    const onStatsRef = useRef(onStats);
    onStatsRef.current = onStats;
    const meshCountsRef = useRef<{ verts: number; polys: number }>({ verts: 0, polys: 0 });
    const rendererLabelRef = useRef<string>('WebGL 2.0');

    const cameraGoalRef = useRef<{
      active: boolean;
      pos: THREE.Vector3;
      target: THREE.Vector3;
    }>({
      active: false,
      pos: new THREE.Vector3(...CAMERA_PRESETS.hero.pos),
      target: new THREE.Vector3(...CAMERA_PRESETS.hero.target),
    });

    const requestRenderRef = useRef<() => void>(() => {});
    const startLoopRef = useRef<() => void>(() => {});

    // Expose pro export & camera API
    useImperativeHandle(ref, () => ({
      exportSnapshotPNG(filename = 'parallax-render.png') {
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        if (!renderer || !scene || !camera) return;
        renderer.render(scene, camera);
        downloadDataURL(renderer.domElement.toDataURL('image/png'), filename);
      },
      async exportGLB(filename = 'parallax-model.glb') {
        const group = modelGroupRef.current;
        if (!group || group.children.length === 0) return;
        const exporter = new GLTFExporter();
        return new Promise<void>((resolve, reject) => {
          exporter.parse(
            group,
            (result) => {
              if (result instanceof ArrayBuffer) {
                triggerBlobDownload(
                  new Blob([result], { type: 'model/gltf-binary' }),
                  filename
                );
              } else {
                triggerBlobDownload(
                  new Blob([JSON.stringify(result)], { type: 'application/json' }),
                  filename.replace(/\.glb$/, '.gltf')
                );
              }
              resolve();
            },
            (err) => reject(err),
            { binary: true }
          );
        });
      },
      exportSTL(filename = 'parallax-relief.stl') {
        const group = modelGroupRef.current;
        if (!group || group.children.length === 0) return;
        const exporter = new STLExporter();
        const dataView = exporter.parse(group, { binary: true });
        triggerBlobDownload(
          new Blob([dataView as unknown as BlobPart], { type: 'application/octet-stream' }),
          filename
        );
      },
      exportOBJ(filename = 'parallax-mesh.obj') {
        const group = modelGroupRef.current;
        if (!group || group.children.length === 0) return;
        const exporter = new OBJExporter();
        const objText = exporter.parse(group);
        triggerBlobDownload(
          new Blob([objText], { type: 'text/plain;charset=utf-8' }),
          filename
        );
      },
      setCameraPreset(preset: CameraPreset) {
        const target = CAMERA_PRESETS[preset];
        if (!target) return;
        cameraGoalRef.current.pos.set(...target.pos);
        cameraGoalRef.current.target.set(...target.target);
        if (isSoftwareGlRef.current && cameraRef.current && controlsRef.current) {
          cameraRef.current.position.copy(cameraGoalRef.current.pos);
          controlsRef.current.target.copy(cameraGoalRef.current.target);
          controlsRef.current.update();
          cameraGoalRef.current.active = false;
          requestRenderRef.current();
          return;
        }
        cameraGoalRef.current.active = true;
        startLoopRef.current();
      },
      zoomBy(factor: number) {
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (!camera || !controls) return;
        const offset = camera.position.clone().sub(controls.target);
        const nextLen = THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance);
        offset.setLength(nextLen);
        cameraGoalRef.current.pos.copy(controls.target).add(offset);
        cameraGoalRef.current.target.copy(controls.target);
        if (isSoftwareGlRef.current) {
          camera.position.copy(cameraGoalRef.current.pos);
          controls.update();
          cameraGoalRef.current.active = false;
          requestRenderRef.current();
          return;
        }
        cameraGoalRef.current.active = true;
        startLoopRef.current();
      },
      resetView() {
        const target = CAMERA_PRESETS.hero;
        cameraGoalRef.current.pos.set(...target.pos);
        cameraGoalRef.current.target.set(...target.target);
        if (isSoftwareGlRef.current && cameraRef.current && controlsRef.current) {
          cameraRef.current.position.copy(cameraGoalRef.current.pos);
          controlsRef.current.target.copy(cameraGoalRef.current.target);
          controlsRef.current.update();
          cameraGoalRef.current.active = false;
          requestRenderRef.current();
          return;
        }
        cameraGoalRef.current.active = true;
        startLoopRef.current();
      },
    }));

    // Initialize WebGL scene once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      isSoftwareGlRef.current = isSoftwareGl;

      const scene = new THREE.Scene();
      const bgHex = BACKDROP_COLORS[settingsRef.current.backdrop];
      scene.background = new THREE.Color(bgHex);
      scene.fog = new THREE.FogExp2(bgHex, 0.032);
      sceneRef.current = scene;

      const width = container.clientWidth || 960;
      const height = container.clientHeight || 640;

      const camera = new THREE.PerspectiveCamera(36, width / height, 0.08, 60);
      camera.position.set(...CAMERA_PRESETS.hero.pos);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.04;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      rendererRef.current = renderer;
      rendererLabelRef.current = isSoftwareGl ? 'WebGL SW' : 'WebGL 2.0';

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      pmremGenerator.dispose();

      // Balanced studio 3-point lighting rig
      const hemi = new THREE.HemisphereLight(0xeef4ff, 0x262930, 0.78);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff4e6, settingsRef.current.lightIntensity);
      keyLight.position.set(2.8, 2.8, 4.4);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 16;
      const d = 3.2;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.018;
      scene.add(keyLight);
      keyLightRef.current = keyLight;

      const rimLight = new THREE.DirectionalLight(settingsRef.current.rimLightColor || 0xbcd6ff, 0.9);
      rimLight.position.set(-3.8, 1.8, -3.2);
      scene.add(rimLight);
      rimLightRef.current = rimLight;

      // Subtle architectural floor grid (toggleable)
      const grid = new THREE.GridHelper(8, 24, 0x334155, 0x1e293b);
      grid.position.set(0, -1.65, 0);
      grid.visible = settingsRef.current.showGrid;
      const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
      for (const gm of gridMats) {
        gm.transparent = true;
        gm.opacity = 0.35;
      }
      scene.add(grid);
      gridRef.current = grid;

      // Ground contact shadow plane
      const shadowTex = createContactShadowTexture();
      const shadowGeo = new THREE.PlaneGeometry(4.2, 2.4);
      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.42,
      });
      const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.set(0, -1.64, 0.15);
      scene.add(shadowPlane);
      shadowPlaneRef.current = shadowPlane;

      const modelGroup = new THREE.Group();
      modelGroup.name = 'DepthifySculptureRoot';
      scene.add(modelGroup);
      modelGroupRef.current = modelGroup;

      // Separate overlay group for bounding box & XYZ gizmo (never exported to GLB/STL/OBJ)
      const gizmoGroup = new THREE.Group();
      gizmoGroup.name = 'ViewportGizmoOverlay';
      gizmoGroup.visible = Boolean(settingsRef.current.showGizmo);
      scene.add(gizmoGroup);
      gizmoGroupRef.current = gizmoGroup;

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.065;
      controls.minDistance = 1.4;
      controls.maxDistance = 12;
      controls.enablePan = true;
      controls.target.set(...CAMERA_PRESETS.hero.target);
      controls.autoRotate = !isSoftwareGl && settingsRef.current.autoRotate;
      controls.autoRotateSpeed = 1.1;
      controls.update();
      controlsRef.current = controls;

      let frameId = 0;
      let disposed = false;
      let renderBusy = false;
      let renderDirty = false;
      let loopActive = false;

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const requestRender = () => {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = window.requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          controls.update();
          renderer.render(scene, camera);
          const done = () => {
            renderBusy = false;
            if (renderDirty) requestRender();
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      };
      requestRenderRef.current = requestRender;

      let lastTime = performance.now();
      let fpsFrames = 0;
      let fpsTimer = performance.now();
      const stepLoop = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        fpsFrames += 1;
        if (now - fpsTimer >= 600) {
          const fps = Math.max(1, Math.round((fpsFrames * 1000) / (now - fpsTimer)));
          fpsFrames = 0;
          fpsTimer = now;
          onStatsRef.current?.({
            verts: meshCountsRef.current.verts,
            polys: meshCountsRef.current.polys,
            fps,
            rendererLabel: rendererLabelRef.current,
          });
        }

        let keepRunning = false;

        if (cameraGoalRef.current.active) {
          _targetCamPos.copy(cameraGoalRef.current.pos);
          _targetLookAt.copy(cameraGoalRef.current.target);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 7, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 7, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 7, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, 7, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, 7, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, 7, dt);

          const dist =
            camera.position.distanceTo(_targetCamPos) +
            controls.target.distanceTo(_targetLookAt);
          if (dist < 0.015) {
            camera.position.copy(_targetCamPos);
            controls.target.copy(_targetLookAt);
            cameraGoalRef.current.active = false;
          } else {
            keepRunning = true;
          }
        }

        if (!isSoftwareGl && settingsRef.current.autoRotate) {
          keepRunning = true;
        }

        controls.update();
        renderer.render(scene, camera);

        if (keepRunning && !isSoftwareGl) {
          frameId = window.requestAnimationFrame(stepLoop);
        } else {
          loopActive = false;
        }
      };

      const startLoop = () => {
        if (disposed) return;
        if (isSoftwareGl) {
          requestRender();
          return;
        }
        if (!loopActive) {
          loopActive = true;
          lastTime = performance.now();
          frameId = window.requestAnimationFrame(stepLoop);
        }
      };
      startLoopRef.current = startLoop;

      const onControlStart = () => {
        cameraGoalRef.current.active = false;
      };
      const onControlChange = () => {
        if (!loopActive) requestRender();
      };
      controls.addEventListener('start', onControlStart);
      controls.addEventListener('change', onControlChange);

      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry || disposed) return;
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      });
      ro.observe(container);

      const onLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const onRestored = () => {
        setContextLost(false);
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', onLost);
      renderer.domElement.addEventListener('webglcontextrestored', onRestored);

      if (!isSoftwareGl) renderer.compile(scene, camera);
      requestRender();

      return () => {
        disposed = true;
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        ro.disconnect();
        controls.removeEventListener('start', onControlStart);
        controls.removeEventListener('change', onControlChange);
        controls.dispose();
        renderer.domElement.removeEventListener('webglcontextlost', onLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
        disposeGroup(modelGroup);
        disposeGroup(gizmoGroup);
        shadowGeo.dispose();
        shadowMat.dispose();
        shadowTex.dispose();
        envRT.texture.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    // Lightweight scene updates (lights, colors, exposure, transform, backdrop, grid, autoRotate)
    useEffect(() => {
      const scene = sceneRef.current;
      const renderer = rendererRef.current;
      const keyLight = keyLightRef.current;
      const rimLight = rimLightRef.current;
      const controls = controlsRef.current;
      const grid = gridRef.current;
      const shadowPlane = shadowPlaneRef.current;
      const group = modelGroupRef.current;
      if (!scene || !keyLight || !controls || !renderer) return;

      const bgHex = BACKDROP_COLORS[settings.backdrop];
      (scene.background as THREE.Color).setHex(bgHex);
      if (scene.fog instanceof THREE.FogExp2) scene.fog.color.setHex(bgHex);

      renderer.toneMappingExposure = settings.exposure;

      if (grid) {
        grid.visible = settings.showGrid;
        const gm = grid.material as THREE.LineBasicMaterial;
        gm.color.setHex(settings.backdrop === 'light' ? 0x94a3b8 : 0x334155);
      }

      if (shadowPlane) {
        const sm = shadowPlane.material as THREE.MeshBasicMaterial;
        sm.opacity = settings.backdrop === 'light' ? 0.2 : 0.45;
      }

      const rad = THREE.MathUtils.degToRad(settings.lightAngle);
      keyLight.position.set(Math.sin(rad) * 5.0, 2.8, Math.cos(rad) * 5.0);
      keyLight.intensity = settings.lightIntensity;
      keyLight.color.set(settings.keyLightColor || '#fff4e6');

      if (rimLight) {
        rimLight.color.set(settings.rimLightColor || '#bcd6ff');
      }

      if (group) {
        group.rotation.x = THREE.MathUtils.degToRad(settings.tiltX);
        group.rotation.y = THREE.MathUtils.degToRad(settings.tiltY);
        group.scale.set(1, 1, settings.scaleZ);
      }

      if (gizmoGroupRef.current) {
        gizmoGroupRef.current.visible = Boolean(settings.showGizmo);
        gizmoGroupRef.current.rotation.x = THREE.MathUtils.degToRad(settings.tiltX);
        gizmoGroupRef.current.rotation.y = THREE.MathUtils.degToRad(settings.tiltY);
        gizmoGroupRef.current.scale.set(1, 1, settings.scaleZ);
      }

      controls.autoRotate = !isSoftwareGlRef.current && settings.autoRotate;
      if (settings.autoRotate && !isSoftwareGlRef.current) {
        startLoopRef.current();
      } else {
        requestRenderRef.current();
      }
    }, [
      settings.backdrop,
      settings.exposure,
      settings.lightAngle,
      settings.lightIntensity,
      settings.keyLightColor,
      settings.rimLightColor,
      settings.tiltX,
      settings.tiltY,
      settings.scaleZ,
      settings.showGrid,
      settings.showGizmo,
      settings.autoRotate,
    ]);

    // Rebuild 3D sculpture mesh when depth data or geometry/material settings change
    useEffect(() => {
      const group = modelGroupRef.current;
      const renderer = rendererRef.current;
      const shadowPlane = shadowPlaneRef.current;
      const grid = gridRef.current;
      if (!group || !renderer || !reliefData) return;

      disposeGroup(group);

      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const aspect = reliefData.aspectRatio;
      const maxExtent = 2.75;
      const width = aspect >= 1 ? maxExtent : maxExtent * aspect;
      const height = aspect >= 1 ? maxExtent / aspect : maxExtent;

      if (shadowPlane && grid) {
        const floorY = -height / 2 - 0.24;
        grid.position.y = floorY;
        shadowPlane.position.y = floorY + 0.005;
        shadowPlane.scale.set(width / 2.4, 1, 1);
      }

      // Auto-cap geometry density on software WebGL so preview stays snappy
      const targetSeg = isSoftwareGlRef.current ? Math.min(128, settings.resolution) : settings.resolution;
      const segX = aspect >= 1 ? targetSeg : Math.max(64, Math.round(targetSeg * aspect));
      const segY = aspect >= 1 ? Math.max(64, Math.round(targetSeg / aspect)) : targetSeg;
      const depthScale = settings.depthStrength;
      const backZ = -0.14;

      // High-res textures (2048px albedo, crisp linear filtering + anisotropy)
      const albedoTex = new THREE.CanvasTexture(reliefData.albedoCanvas);
      albedoTex.colorSpace = THREE.SRGBColorSpace;
      albedoTex.anisotropy = maxAniso;
      albedoTex.generateMipmaps = true;
      albedoTex.minFilter = THREE.LinearMipmapLinearFilter;
      albedoTex.magFilter = THREE.LinearFilter;
      albedoTex.needsUpdate = true;

      const normalTex = new THREE.CanvasTexture(reliefData.normalCanvas);
      normalTex.anisotropy = maxAniso;
      normalTex.needsUpdate = true;

      const aoTex = new THREE.CanvasTexture(reliefData.aoCanvas);
      aoTex.anisotropy = maxAniso;
      aoTex.needsUpdate = true;

      const activeFinish: SurfaceFinish =
        settings.viewMode === 'clay' ? 'clay' : settings.surfaceFinish;

      // Point Cloud mode
      if (settings.viewMode === 'points') {
        const stepX = Math.min(isSoftwareGlRef.current ? 110 : 200, segX);
        const stepY = Math.min(isSoftwareGlRef.current ? 110 : 200, segY);
        const pxCanvas = document.createElement('canvas');
        pxCanvas.width = stepX;
        pxCanvas.height = stepY;
        const pCtx = pxCanvas.getContext('2d', { willReadFrequently: true })!;
        pCtx.drawImage(reliefData.albedoCanvas, 0, 0, stepX, stepY);
        const px = pCtx.getImageData(0, 0, stepX, stepY).data;

        const positions: number[] = [];
        const colors: number[] = [];
        const tmpColor = new THREE.Color();

        for (let iy = 0; iy < stepY; iy += 1) {
          const v = iy / (stepY - 1);
          const y = height / 2 - v * height;
          for (let ix = 0; ix < stepX; ix += 1) {
            const u = ix / (stepX - 1);
            const d = sampleDepthBilinear(
              reliefData.depthField,
              reliefData.depthWidth,
              reliefData.depthHeight,
              u,
              v
            );
            // Hide completely clipped background pixels so subject floats cleanly
            if (settings.depthCutoff > 0 && d <= 0.004) continue;
            positions.push(
              -width / 2 + u * width,
              y,
              (d - 0.35) * depthScale * 1.15
            );
            const o = (iy * stepX + ix) * 4;
            if (activeFinish === 'clay') {
              const s = 0.48 + d * 0.42;
              colors.push(s, s, s);
            } else {
              tmpColor.setRGB(px[o] / 255, px[o + 1] / 255, px[o + 2] / 255);
              tmpColor.convertSRGBToLinear();
              colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
            }
          }
        }

        const ptGeo = new THREE.BufferGeometry();
        ptGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        ptGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

        const ptMat = new THREE.PointsMaterial({
          size: 0.022,
          vertexColors: true,
          sizeAttenuation: true,
        });
        const points = new THREE.Points(ptGeo, ptMat);
        points.name = 'DepthifyPointCloud';
        group.add(points);

        const ptCount = positions.length / 3;
        meshCountsRef.current = { verts: ptCount, polys: 0 };
        onStatsRef.current?.({
          verts: ptCount,
          polys: 0,
          fps: isSoftwareGlRef.current ? 30 : 60,
          rendererLabel: rendererLabelRef.current,
        });

        if (gizmoGroupRef.current) {
          buildViewportGizmo(gizmoGroupRef.current, width, height, depthScale * 1.15, 0.1);
          gizmoGroupRef.current.visible = Boolean(settings.showGizmo);
        }

        albedoTex.dispose();
        normalTex.dispose();
        aoTex.dispose();
        requestRenderRef.current();
        return;
      }

      // Displaced High-Resolution Sculpture Mesh
      const frontGeo = new THREE.PlaneGeometry(width, height, segX, segY);
      const posAttr = frontGeo.attributes.position as THREE.BufferAttribute;
      const cols = segX + 1;
      const rows = segY + 1;
      const frontZ = new Float32Array(cols * rows);
      const depthNorm = new Float32Array(cols * rows);
      let maxFrontZ = 0;

      for (let iy = 0; iy < rows; iy += 1) {
        const v = iy / segY;
        const edgeY = Math.min(v, 1 - v);
        for (let ix = 0; ix < cols; ix += 1) {
          const u = ix / segX;
          const edgeX = Math.min(u, 1 - u);
          const edgeDist = Math.min(edgeX, edgeY);
          // Only apply gentle edge bevel in Solid Relief mode for clean 3D-print walls
          const bevel =
            settings.viewMode === 'solid' ? Math.min(1, edgeDist / 0.018) : 1.0;

          const dVal = sampleDepthBilinear(
            reliefData.depthField,
            reliefData.depthWidth,
            reliefData.depthHeight,
            u,
            v
          );
          const z = dVal * depthScale * (0.18 + 0.82 * bevel);
          const idx = iy * cols + ix;
          frontZ[idx] = z;
          depthNorm[idx] = dVal;
          if (z > maxFrontZ) maxFrontZ = z;
          posAttr.setZ(idx, z);
        }
      }
      posAttr.needsUpdate = true;

      // In frameless 3D Photo mode, cull stretched silhouette bridge triangles!
      if (settings.viewMode === 'depth-mesh') {
        cullDepthTearTriangles(frontGeo, depthNorm, settings.tearThreshold);
      }

      frontGeo.computeVertexNormals();

      // Clean, sharp PBR material driven by live designer Material Lab sliders
      const nStrength = settings.normalDetail;
      let frontMat: THREE.Material;

      if (settings.viewMode === 'normal-view') {
        normalTex.colorSpace = THREE.SRGBColorSpace;
        frontMat = new THREE.MeshBasicMaterial({
          map: normalTex,
          side: THREE.DoubleSide,
        });
      } else if (activeFinish === 'clay') {
        frontMat = new THREE.MeshPhysicalMaterial({
          color: 0xdad7d1,
          roughness: settings.roughness,
          metalness: settings.metalness,
          clearcoat: settings.clearcoat,
          clearcoatRoughness: 0.14,
          aoMap: aoTex,
          aoMapIntensity: 0.68,
          normalMap: normalTex,
          normalScale: new THREE.Vector2(Math.max(0.25, nStrength), Math.max(0.25, nStrength)),
          envMapIntensity: 0.72,
          side: settings.viewMode === 'depth-mesh' ? THREE.DoubleSide : THREE.FrontSide,
        });
      } else if (activeFinish === 'bronze') {
        frontMat = new THREE.MeshPhysicalMaterial({
          color: 0xc89558,
          roughness: Math.max(0.08, settings.roughness * 0.55),
          metalness: Math.max(0.55, settings.metalness),
          clearcoat: settings.clearcoat,
          clearcoatRoughness: 0.1,
          aoMap: aoTex,
          aoMapIntensity: 0.72,
          normalMap: normalTex,
          normalScale: new THREE.Vector2(Math.max(0.35, nStrength), Math.max(0.35, nStrength)),
          envMapIntensity: 1.3,
          side: settings.viewMode === 'depth-mesh' ? THREE.DoubleSide : THREE.FrontSide,
        });
      } else if (activeFinish === 'obsidian') {
        frontMat = new THREE.MeshPhysicalMaterial({
          color: 0x161920,
          roughness: Math.max(0.06, settings.roughness * 0.35),
          metalness: Math.max(0.6, settings.metalness),
          clearcoat: Math.max(0.7, settings.clearcoat),
          clearcoatRoughness: 0.08,
          aoMap: aoTex,
          aoMapIntensity: 0.58,
          normalMap: normalTex,
          normalScale: new THREE.Vector2(Math.max(0.3, nStrength), Math.max(0.3, nStrength)),
          envMapIntensity: 1.4,
          side: settings.viewMode === 'depth-mesh' ? THREE.DoubleSide : THREE.FrontSide,
        });
      } else {
        frontMat = new THREE.MeshPhysicalMaterial({
          map: albedoTex,
          roughness: settings.roughness,
          metalness: settings.metalness,
          clearcoat: settings.clearcoat,
          clearcoatRoughness: 0.12,
          aoMap: aoTex,
          aoMapIntensity: 0.38,
          normalMap: nStrength > 0.01 ? normalTex : null,
          normalScale: new THREE.Vector2(nStrength, nStrength),
          envMapIntensity: 0.65,
          side: settings.viewMode === 'depth-mesh' ? THREE.DoubleSide : THREE.FrontSide,
        });
      }

      const zOffset = -maxFrontZ * 0.28;
      const frontMesh = new THREE.Mesh(frontGeo, frontMat);
      frontMesh.name = 'ParallaxSurface';
      frontMesh.position.z = zOffset;
      frontMesh.castShadow = true;
      frontMesh.receiveShadow = true;
      group.add(frontMesh);

      // Solid watertight walls & backplate ONLY in Solid Relief / Clay mode
      if (settings.viewMode === 'solid' || settings.viewMode === 'clay') {
        const skirtGeo = buildSolidSkirtGeometry(width, height, segX, segY, frontZ, backZ);
        const sideColor =
          activeFinish === 'bronze'
            ? 0x5c4228
            : activeFinish === 'clay'
            ? 0xb6b3ab
            : 0x1b2029;
        const sideMat = new THREE.MeshStandardMaterial({
          color: sideColor,
          roughness: activeFinish === 'bronze' ? 0.34 : 0.65,
          metalness: activeFinish === 'bronze' ? 0.8 : 0.14,
        });
        const skirtMesh = new THREE.Mesh(skirtGeo, sideMat);
        skirtMesh.name = 'ParallaxSolidBase';
        skirtMesh.position.z = zOffset;
        skirtMesh.castShadow = true;
        skirtMesh.receiveShadow = true;
        group.add(skirtMesh);
      }

      // Optional thin bezel frame (OFF by default — frameless sculpture!)
      if (settings.showFrame) {
        const frameMat = new THREE.MeshStandardMaterial({
          color: activeFinish === 'bronze' ? 0x3b2a19 : 0x181c24,
          roughness: 0.3,
          metalness: 0.65,
        });
        group.add(
          buildThinFrameGroup(
            width,
            height,
            backZ + zOffset,
            Math.max(0.06, maxFrontZ * 0.18) + zOffset,
            frameMat
          )
        );
      }

      // Wireframe topology overlay
      if (settings.wireframe) {
        const wireMat = new THREE.MeshBasicMaterial({
          color: activeFinish === 'clay' ? 0x0f172a : 0x60a5fa,
          wireframe: true,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
        });
        const wire = new THREE.Mesh(frontGeo, wireMat);
        wire.position.z = zOffset + 0.003;
        wire.name = 'ParallaxWireframe';
        group.add(wire);
      }

      // Update bounding box & XYZ gizmo overlay
      if (gizmoGroupRef.current) {
        buildViewportGizmo(gizmoGroupRef.current, width, height, maxFrontZ, zOffset + maxFrontZ * 0.45);
        gizmoGroupRef.current.visible = Boolean(settings.showGizmo);
      }

      // Report real geometry vertex/polygon counts
      let totalVerts = 0;
      let totalPolys = 0;
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.name !== 'DepthifyWireframe' && obj.name !== 'ParallaxWireframe') {
          const g = obj.geometry;
          if (g.attributes.position) totalVerts += g.attributes.position.count;
          if (g.index) totalPolys += Math.floor(g.index.count / 3);
          else if (g.attributes.position) totalPolys += Math.floor(g.attributes.position.count / 3);
        }
      });
      meshCountsRef.current = { verts: totalVerts, polys: totalPolys };
      onStatsRef.current?.({
        verts: totalVerts,
        polys: totalPolys,
        fps: isSoftwareGlRef.current ? 30 : 60,
        rendererLabel: rendererLabelRef.current,
      });

      if (activeFinish !== 'original' || settings.viewMode === 'normal-view') albedoTex.dispose();
      if (activeFinish === 'original' && settings.viewMode !== 'normal-view' && nStrength <= 0.01) normalTex.dispose();

      requestRenderRef.current();
    }, [
      reliefData,
      settings.depthStrength,
      settings.depthCutoff,
      settings.tearThreshold,
      settings.normalDetail,
      settings.viewMode,
      settings.surfaceFinish,
      settings.roughness,
      settings.metalness,
      settings.clearcoat,
      settings.wireframe,
      settings.showFrame,
      settings.showGizmo,
      settings.resolution,
    ]);

    return (
      <div className="relative h-full w-full overflow-hidden">
        <div
          ref={mountRef}
          className="h-full w-full cursor-grab active:cursor-grabbing"
          aria-label="Interactive 3D sculpture viewport"
        />

        {contextLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 text-slate-200 p-6 text-center">
            <div>
              <p className="font-display text-lg font-semibold">3D viewport paused</p>
              <p className="mt-1 text-sm text-slate-400">
                Graphics context was temporarily interrupted. Refresh or choose another image to resume.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);
