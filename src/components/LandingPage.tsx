import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Layers,
  ShieldCheck,
  Stethoscope,
  Zap,
} from 'lucide-react';
import { ProcessedReliefData, ReliefSettings, SampleAsset, SurfaceFinish } from '../types3d';
import { processImageToRelief } from '../utils/depthEstimator';
import { estimateDepthWithAI, getCachedAIDepth } from '../utils/aiDepthEngine';
import { SAMPLE_ASSETS } from '../utils/sampleAssets';
import { ReliefViewport3D } from './ReliefViewport3D';

interface LandingPageProps {
  onOpenStudio: (sampleId?: string) => void;
  onOpenNameLab: () => void;
  onCopyShareUrl: () => void;
  shareCopied: boolean;
}

const DEMO_FINISHES: Array<{ id: SurfaceFinish; label: string }> = [
  { id: 'original', label: 'Original' },
  { id: 'clay', label: 'Clay' },
  { id: 'bronze', label: 'Bronze' },
  { id: 'obsidian', label: 'Obsidian' },
];

interface UseCaseItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  sampleId?: string;
}

const OTHER_USE_CASES: UseCaseItem[] = [
  {
    id: 'ecommerce',
    title: 'E-commerce',
    subtitle: 'Interactive 3D product views',
    description:
      'Turn flat studio product photography into rotatable depth-mapped views shoppers can inspect from subtle angles right on the page.',
    image: '/src/assets/images/depthify_ecommerce_3d_1798695967913.jpg',
  },
  {
    id: 'real-estate',
    title: 'Real Estate',
    subtitle: 'Explorable property spaces',
    description:
      'Give prospective buyers spatial depth from listing photos so interiors and floor layouts feel tangible before a walkthrough.',
    image: '/src/assets/images/depthify_realestate_3d_1798695968323.jpg',
  },
  {
    id: 'education',
    title: 'Education & Research',
    subtitle: 'Engaging learning materials',
    description:
      'Transform diagrams, botanical specimens, and geological cross-sections into interactive models students can orbit in any browser.',
    image: '/src/assets/images/depthify_education_3d_1798695968713.jpg',
    sampleId: 'alpine-peaks',
  },
  {
    id: 'architecture',
    title: 'Design & Architecture',
    subtitle: 'Concept to 3D models',
    description:
      'Extrude facade studies, lighting renders, and architectural sketches into watertight STL, OBJ, or GLB relief meshes in seconds.',
    image: '/src/assets/images/depthify_architecture_3d_1798695967566.jpg',
    sampleId: 'geometric-arches',
  },
  {
    id: 'art',
    title: 'Art & Photography',
    subtitle: 'Creative 3D artwork',
    description:
      'Sculpt dramatic portraits, fine-art plates, and relief photography with custom PBR lighting, metallic shaders, and depth brushing.',
    image: '/src/assets/images/depthify_art_3d_1798695969063.jpg',
    sampleId: 'classical-bust',
  },
];

const SafeImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallbackLabel: string;
}> = ({ src, alt, className = '', fallbackLabel }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-zinc-900 to-sky-950/50 text-zinc-400 p-6 ${className}`}
      >
        <Layers className="h-8 w-8 text-sky-400/70 mb-2" />
        <span className="text-xs font-medium text-zinc-300">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenStudio,
}) => {
  // Keep animal organ specimen strictly for the main 3D converter page
  const landingSamples = SAMPLE_ASSETS.filter(
    (s) =>
      s.id !== 'animal-heart-organ' &&
      s.id !== 'mri-brain-scan' &&
      s.id !== 'ct-thorax-scan'
  );
  const [activeSample, setActiveSample] = useState<SampleAsset>(landingSamples[0]);
  const [finish, setFinish] = useState<SurfaceFinish>('original');
  const [reliefData, setReliefData] = useState<ProcessedReliefData | null>(null);
  const [aiStatusText, setAiStatusText] = useState<string>('Preparing AI preview...');

  useEffect(() => {
    let cancelled = false;

    const cached = getCachedAIDepth(activeSample.src);
    processImageToRelief(activeSample.src, {
      depthMode: cached ? 'ai' : 'portrait',
      smoothing: activeSample.defaultSmoothing,
      contrast: activeSample.defaultContrast,
      depthCutoff: activeSample.defaultCutoff,
      invert: false,
      aiDepthField: cached,
    }).then((data) => {
      if (!cancelled) setReliefData(data);
    });

    if (cached) {
      setAiStatusText('Depth Anything V2');
      return () => {
        cancelled = true;
      };
    }

    estimateDepthWithAI(activeSample.src, (evt) => {
      if (!cancelled) setAiStatusText(evt.message);
    })
      .then((aiField) => {
        if (cancelled) return;
        return processImageToRelief(activeSample.src, {
          depthMode: 'ai',
          smoothing: activeSample.defaultSmoothing,
          contrast: activeSample.defaultContrast,
          depthCutoff: activeSample.defaultCutoff,
          invert: false,
          aiDepthField: aiField,
        });
      })
      .then((data) => {
        if (!cancelled && data) {
          setReliefData(data);
          setAiStatusText('Depth Anything V2');
        }
      })
      .catch(() => {
        if (!cancelled) setAiStatusText('Fast Preview');
      });

    return () => {
      cancelled = true;
    };
  }, [activeSample]);

  const demoSettings: ReliefSettings = {
    depthStrength: activeSample.defaultDepthStrength,
    smoothing: activeSample.defaultSmoothing,
    contrast: activeSample.defaultContrast,
    depthCutoff: activeSample.defaultCutoff,
    tearThreshold: 0.34,
    normalDetail: 0.22,
    invert: false,
    depthMode: 'ai',
    viewMode: 'depth-mesh',
    surfaceFinish: finish,
    wireframe: false,
    showGrid: true,
    showFrame: false,
    autoRotate: true,
    lightAngle: 30,
    lightIntensity: 2.2,
    resolution: 256,
    backdrop: 'dark',
    brightness: 1.0,
    imageContrast: 1.04,
    saturation: 1.05,
    roughness: 0.56,
    metalness: 0.04,
    clearcoat: 0.1,
    scaleZ: 1.0,
    tiltX: 0,
    tiltY: 0,
    exposure: 1.06,
    keyLightColor: '#fff4e6',
    rimLightColor: '#bcd6ff',
  };

  return (
    <div className="space-y-24 sm:space-y-28 pb-20">
      {/* 1. HERO SECTION */}
      <section className="relative pt-6 sm:pt-10 lg:pt-14">
        {/* Subtle ambient cool slate/sky glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 h-[360px] w-[720px] max-w-full rounded-full bg-sky-500/10 blur-3xl opacity-70 dark:opacity-100"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="inline-flex w-fit items-center gap-2 rounded-lg border border-sky-500/25 bg-sky-50 dark:border-sky-400/25 dark:bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-200">
              <ShieldCheck className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>100% Browser-based • Private &amp; Secure</span>
            </div>

            <h1 className="mt-5 font-display text-[clamp(2.4rem,4.3vw,3.75rem)] leading-[1.06] font-semibold tracking-tight text-zinc-900 dark:text-white [text-wrap:balance]">
              Transform Any 2D Image into{' '}
              <span className="text-sky-600 dark:text-sky-400">
                Interactive 3D
              </span>
            </h1>

            <p className="mt-5 text-base sm:text-lg leading-relaxed text-zinc-600 dark:text-zinc-400 max-w-xl">
              Powered by advanced AI depth estimation. Instant, private, and free.
            </p>

            <div className="mt-8 flex flex-col items-start gap-3">
              <button
                type="button"
                onClick={() => onOpenStudio()}
                className="inline-flex items-center gap-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 px-6 py-3.5 text-sm font-semibold text-zinc-950 shadow-[0_8px_28px_-10px_rgba(14,165,233,0.55)] transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090b]"
              >
                <span>Start Converting</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                No account required • Works in Chrome, Edge &amp; Safari
              </p>
            </div>
          </div>

          {/* Live Interactive 3D Viewport Stage */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="relative h-[400px] sm:h-[460px] lg:h-[490px] w-full rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800/90 bg-[#09090b] shadow-xl shadow-black/20">
              <ReliefViewport3D reliefData={reliefData} settings={demoSettings} />

              <div className="pointer-events-none absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between gap-2 text-[11px] text-zinc-300">
                <span className="rounded-md bg-black/60 backdrop-blur-xs px-2.5 py-1 border border-white/10">
                  Drag to orbit · Scroll to zoom
                </span>
                <span className="rounded-md bg-black/60 backdrop-blur-xs px-2.5 py-1 border border-white/10 font-mono-tabular">
                  {aiStatusText}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {landingSamples.map((sample) => {
                  const active = sample.id === activeSample.id;
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => setActiveSample(sample)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        active
                          ? 'border-sky-500/50 bg-sky-500/10 text-sky-700 dark:text-sky-300 dark:border-sky-400/50 dark:bg-sky-500/15'
                          : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {sample.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 w-fit">
                {DEMO_FINISHES.map((opt) => {
                  const active = finish === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFinish(opt.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-white'
                          : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURED USE CASE: MEDICINE & SURGERY (HIGHLIGHTED & PROMINENT) */}
      <section id="use-cases" className="scroll-mt-24">
        <div className="relative rounded-3xl p-[1px] bg-gradient-to-br from-sky-500/55 via-slate-600/40 to-cyan-500/35 shadow-[0_0_70px_-24px_rgba(14,165,233,0.35)]">
          <div className="relative overflow-hidden rounded-[23px] bg-gradient-to-br from-[#0c141d] via-[#0f1620] to-[#0b1118] text-white">
            {/* Soft cool slate/sky ambient rim glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-sky-500/14 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-20 -bottom-24 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl"
            />

            <div className="relative grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-5 p-8 sm:p-10 lg:p-12 flex flex-col justify-center">
                <div className="flex items-center gap-2 text-xs font-medium text-sky-300">
                  <Stethoscope className="h-4 w-4 text-sky-400 shrink-0" />
                  <span>Featured Use Case</span>
                  <span aria-hidden="true" className="text-sky-500/50">·</span>
                  <span className="text-zinc-200">Medicine &amp; Surgery</span>
                </div>

                <h2 className="mt-4 font-display text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.1] text-white [text-wrap:balance]">
                  Empowering Medicine &amp; Surgery
                </h2>

                <p className="mt-4 text-base leading-relaxed text-zinc-300">
                  Convert medical images, scans, and surgical photos into interactive 3D models for better visualization, education, and planning — completely private and secure.
                </p>

                <div className="mt-7 pt-6 border-t border-white/10 space-y-3 text-sm text-zinc-200">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="h-4 w-4 text-sky-400 mt-0.5 shrink-0" />
                    <span>Zero patient data leaves the browser — 100% client-side AI inference</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Layers className="h-4 w-4 text-cyan-400 mt-0.5 shrink-0" />
                    <span>Spatial relief clarity for anatomical study, teaching, and pre-op briefing</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Zap className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                    <span>Export watertight STL models for physical 3D-printed teaching aids</span>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onOpenStudio('cranial-scan')}
                    className="inline-flex items-center gap-2 rounded-xl bg-white text-zinc-950 hover:bg-zinc-100 px-5 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Explore 3D Medical Sample</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <span className="text-xs text-zinc-400">
                    For visualization &amp; education
                  </span>
                </div>
              </div>

              <div className="lg:col-span-7 relative min-h-[280px] lg:min-h-full bg-[#09090b]/80 flex items-center overflow-hidden">
                <SafeImage
                  src="/src/assets/images/depthify_medicine_3d_1798695967493.jpg"
                  alt="High-precision 3D anatomical cranial and vascular scan visualization generated for medical planning and education"
                  fallbackLabel="3D Medical & Surgical Visualization"
                  className="h-full w-full object-cover lg:aspect-auto aspect-[16/9]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0f1620]/85 via-transparent to-transparent hidden lg:block"
                />
              </div>
            </div>

            {/* Clinical Imaging Modalities: MRI & CT Scanning */}
            <div className="relative border-t border-white/10 bg-[#0a1017]/75 p-6 sm:p-8 lg:px-12 lg:py-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <button
                  type="button"
                  onClick={() => onOpenStudio('mri-brain-scan')}
                  className="group text-left rounded-2xl overflow-hidden border border-white/10 bg-[#0f1722] hover:border-sky-400/50 transition-all duration-200 flex flex-col sm:flex-row items-stretch"
                >
                  <div className="sm:w-44 aspect-[16/9] sm:aspect-auto shrink-0 overflow-hidden bg-[#090d12]">
                    <SafeImage
                      src="/src/assets/images/mri_brain_scan_3d_1798697806035.jpg"
                      alt="3D MRI brain scan soft-tissue depth visualization"
                      fallbackLabel="MRI Scanning"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-center">
                    <div className="text-[11px] font-medium text-sky-400">
                      Neurology &amp; Soft Tissue
                    </div>
                    <h3 className="mt-1 font-display text-lg font-semibold text-white">
                      MRI Scanning
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                      Turn 2D MRI slices into interactive 3D soft-tissue relief models for clearer anatomical review, student training, and private case briefings.
                    </p>
                    <div className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-sky-300 group-hover:text-sky-200">
                      <span>Open MRI sample</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenStudio('ct-thorax-scan')}
                  className="group text-left rounded-2xl overflow-hidden border border-white/10 bg-[#0f1722] hover:border-sky-400/50 transition-all duration-200 flex flex-col sm:flex-row items-stretch"
                >
                  <div className="sm:w-44 aspect-[16/9] sm:aspect-auto shrink-0 overflow-hidden bg-[#090d12]">
                    <SafeImage
                      src="/src/assets/images/ct_thorax_scan_3d_1798697804589.jpg"
                      alt="3D CT thoracic ribcage and spine scan visualization"
                      fallbackLabel="CT Scanning"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-center">
                    <div className="text-[11px] font-medium text-cyan-400">
                      Skeletal &amp; Thoracic Imaging
                    </div>
                    <h3 className="mt-1 font-display text-lg font-semibold text-white">
                      CT Scanning
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                      Visualize CT scan renders of bone structure, spine, and thoracic anatomy with rotatable depth contours and watertight STL export.
                    </p>
                    <div className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-sky-300 group-hover:text-sky-200">
                      <span>Open CT sample</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. OTHER PROFESSIONAL USE CASES */}
      <section className="space-y-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-white [text-wrap:balance]">
            Built Across Industries
          </h2>
          <p className="mt-2 text-sm sm:text-base text-zinc-600 dark:text-zinc-400">
            Beyond clinical visualization, teams across commerce, architecture, education, and creative studios turn flat imagery into dimensional 3D models.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {OTHER_USE_CASES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenStudio(item.sampleId)}
              className="group text-left rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-[#111115] hover:border-sky-500/45 dark:hover:border-sky-500/45 transition-all duration-200 flex flex-col"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-zinc-950">
                <SafeImage
                  src={item.image}
                  alt={`${item.title} — ${item.subtitle}`}
                  fallbackLabel={item.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-medium text-sky-600 dark:text-sky-400">
                    {item.subtitle}
                  </div>
                  <h3 className="mt-1.5 font-display text-lg font-semibold text-zinc-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {item.description}
                  </p>
                </div>
                <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                  <span>Open in Studio</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
