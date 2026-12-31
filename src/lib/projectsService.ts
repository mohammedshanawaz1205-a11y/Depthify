import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from './firebase';
import { DepthMode, ReliefSettings, SurfaceFinish, ViewMode3D } from '../types3d';

export interface SavedStudioProject {
  id: string;
  ownerId: string;
  title: string;
  sourceLabel: string;
  sampleId?: string;
  depthMode: DepthMode;
  viewMode: ViewMode3D;
  surfaceFinish: SurfaceFinish;
  backdrop: 'dark' | 'studio' | 'light';
  settings: {
    depthStrength: number;
    smoothing: number;
    contrast: number;
    depthCutoff: number;
    tearThreshold: number;
    normalDetail: number;
    invert: boolean;
    wireframe: boolean;
    showGrid: boolean;
    showFrame: boolean;
    autoRotate: boolean;
    lightAngle: number;
    lightIntensity: number;
    resolution: 192 | 256 | 320;
    brightness?: number;
    imageContrast?: number;
    saturation?: number;
    exposure?: number;
    roughness?: number;
    metalness?: number;
    clearcoat?: number;
    scaleZ?: number;
    tiltX?: number;
    tiltY?: number;
    keyLightColor?: string;
    rimLightColor?: string;
  };
  createdAtMs: number;
}

const PROJECTS_COLLECTION = 'projects';

export async function listUserProjects(uid: string): Promise<SavedStudioProject[]> {
  try {
    const q = query(
      collection(db, PROJECTS_COLLECTION),
      where('ownerId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    const items: SavedStudioProject[] = [];
    snap.forEach((d) => {
      const data = d.data() as any;
      const ts = data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now();
      items.push({
        id: d.id,
        ownerId: data.ownerId,
        title: data.title,
        sourceLabel: data.sourceLabel,
        sampleId: data.sampleId,
        depthMode: data.depthMode,
        viewMode: data.viewMode,
        surfaceFinish: data.surfaceFinish,
        backdrop: data.backdrop,
        settings: data.settings,
        createdAtMs: ts,
      });
    });
    return items.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, PROJECTS_COLLECTION);
  }
}

export async function saveStudioProject(params: {
  title: string;
  sourceLabel: string;
  sampleId?: string | null;
  settings: ReliefSettings;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in with Google to save projects.');

  const cleanTitle = params.title.trim().slice(0, 80) || 'Untitled 3D Scene';
  const cleanSource = params.sourceLabel.trim().slice(0, 80) || 'Custom Image';
  const s = params.settings;

  const payload: Record<string, any> = {
    ownerId: user.uid,
    title: cleanTitle,
    sourceLabel: cleanSource,
    depthMode: s.depthMode,
    viewMode: s.viewMode,
    surfaceFinish: s.surfaceFinish,
    backdrop: s.backdrop,
    settings: {
      depthStrength: Math.min(2.0, Math.max(0.05, s.depthStrength)),
      smoothing: Math.min(6, Math.max(0, s.smoothing)),
      contrast: Math.min(2.5, Math.max(0.4, s.contrast)),
      depthCutoff: Math.min(0.65, Math.max(0, s.depthCutoff)),
      tearThreshold: Math.min(1.0, Math.max(0.05, s.tearThreshold)),
      normalDetail: Math.min(1.5, Math.max(0, s.normalDetail)),
      invert: Boolean(s.invert),
      wireframe: Boolean(s.wireframe),
      showGrid: Boolean(s.showGrid),
      showFrame: Boolean(s.showFrame),
      autoRotate: Boolean(s.autoRotate),
      lightAngle: Math.min(180, Math.max(-180, s.lightAngle)),
      lightIntensity: Math.min(4.0, Math.max(0.5, s.lightIntensity)),
      resolution: s.resolution,
      brightness: s.brightness,
      imageContrast: s.imageContrast,
      saturation: s.saturation,
      exposure: s.exposure,
      roughness: s.roughness,
      metalness: s.metalness,
      clearcoat: s.clearcoat,
      scaleZ: s.scaleZ,
      tiltX: s.tiltX,
      tiltY: s.tiltY,
      keyLightColor: s.keyLightColor,
      rimLightColor: s.rimLightColor,
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.sampleId) {
    payload.sampleId = params.sampleId.slice(0, 64);
  }

  try {
    const ref = await addDoc(collection(db, PROJECTS_COLLECTION), payload);
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, PROJECTS_COLLECTION);
  }
}

export async function deleteUserProject(projectId: string): Promise<void> {
  const path = `${PROJECTS_COLLECTION}/${projectId}`;
  try {
    await deleteDoc(doc(db, PROJECTS_COLLECTION, projectId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
