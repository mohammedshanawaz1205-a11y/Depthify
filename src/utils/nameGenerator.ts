import {
  GeneratorConfig,
  KeywordPreset,
  NameIdea,
  NameStyle,
  NamingPattern,
  SavedNameItem,
} from '../types';

export const SUGGESTED_KEYWORDS: string[] = [
  'depth',
  'relief',
  'extrude',
  'parallax',
  'layer',
  'sculpt',
  'prism',
  'frame',
  'mesh',
  'luma',
  'orbit',
  'plane',
  'lens',
  'form',
  'contour',
  'voxel',
  'lift',
  'shift',
  'stereo',
  'pixel',
];

export const KEYWORD_PRESETS: KeywordPreset[] = [
  {
    id: 'parallax-relief',
    label: 'Parallax & Relief',
    description: 'Layered depth photos and sculpted prints',
    keywords: ['depth', 'relief', 'layer'],
    recommendedStyle: 'Modern',
  },
  {
    id: 'spatial-optics',
    label: 'Spatial Optics',
    description: 'Light-driven 3D camera refraction tools',
    keywords: ['prism', 'luma', 'lens'],
    recommendedStyle: 'Editorial',
  },
  {
    id: 'sculpt-mesh',
    label: 'Sculpt & Mesh',
    description: 'Geometry extraction and solid modeling',
    keywords: ['sculpt', 'extrude', 'mesh'],
    recommendedStyle: 'Technical',
  },
  {
    id: 'snap-motion',
    label: 'Pop & Motion',
    description: 'Fast social 2D-to-3D photo effects',
    keywords: ['pop', 'frame', 'shift'],
    recommendedStyle: 'Playful',
  },
];

const CORE_3D_ROOTS = [
  'depth',
  'relief',
  'extrude',
  'mesh',
  'voxel',
  'prism',
  'plane',
  'ortho',
  'iso',
  'axis',
  'layer',
  'facet',
  'form',
  'sculpt',
  'eleva',
  'stereo',
  'orbit',
  'tilt',
  'contour',
  'ridge',
  'bevel',
  'solid',
  'poly',
  'apex',
  'strata',
  'slab',
  'volu',
  'zed',
  'zaxis',
  'parallax',
];

const IMAGING_ROOTS = [
  'luma',
  'chroma',
  'frame',
  'pixel',
  'snap',
  'lens',
  'iris',
  'focal',
  'optic',
  'canvas',
  'plate',
  'matte',
  'vista',
  'scene',
  'shot',
  'tone',
  'ray',
  'photo',
  'image',
  'crop',
];

const ACTION_ROOTS = [
  'lift',
  'pop',
  'shift',
  'rise',
  'push',
  'pull',
  'warp',
  'fold',
  'carve',
  'forge',
  'craft',
  'bend',
  'cast',
  'turn',
  'bloom',
  'float',
];

const STYLE_AFFIXES: Record<Exclude<NameStyle, 'All'>, { prefixes: string[]; suffixes: string[] }> = {
  Modern: {
    prefixes: ['re', 'un', 'de', 'co', 'tri', 'neo', 'ver'],
    suffixes: ['ly', 'fy', 'ia', 'is', 'ra', 'va', 'os', 'en', 'al', 'io', 'a', 'o'],
  },
  Technical: {
    prefixes: ['iso', 'ortho', 'geo', 'vec', 'poly', 'sub', 'z'],
    suffixes: ['lab', 'cad', 'core', 'grid', 'map', 'viz', 'kit', 'ray', 'ops', 'forge', 'gen'],
  },
  Editorial: {
    prefixes: ['atelier', 'studio', 'bas', 'mono', 'fine', 'alt'],
    suffixes: ['studio', 'form', 'press', 'folio', 'room', 'craft', 'house', 'field', 'mark', 'set'],
  },
  Playful: {
    prefixes: ['pop', 'snap', 'flip', 'zip', 'hop', 'up'],
    suffixes: ['pop', 'snap', 'box', 'jam', 'mint', 'flip', 'leap', 'bit', 'pad', 'deck'],
  },
  Short: {
    prefixes: ['z', 'v', 'd', 'o', 'p', 'r'],
    suffixes: ['u', 'a', 'o', 'i', 'x', 'ex', 'is', 'on', 'el', 'ar'],
  },
};

const TAGLINE_TEMPLATES: Record<Exclude<NameStyle, 'All'>, string[]> = {
  Modern: [
    'Bring flat {kw} into crisp dimensional space.',
    'Turn everyday photos into tactile {kw} scenes.',
    'Effortless {kw} editing from a single image.',
    'Lift every frame with natural 3D depth.',
  ],
  Technical: [
    'Precision 2D-to-3D reconstruction and {kw} control.',
    'Extract accurate depth, normals, and {kw} geometry.',
    'Built for high-resolution {kw} and mesh workflows.',
    'Direct {kw} extrusion from raster images to 3D.',
  ],
  Editorial: [
    'A quiet studio for sculpted {kw} and visual relief.',
    'Compose light, shadow, and {kw} with gallery clarity.',
    'Thoughtful dimensional craft for {kw} and stills.',
    'Where still photography gains sculptural presence.',
  ],
  Playful: [
    'Make your {kw} leap straight off the screen.',
    'Snap flat. Add {kw}. Share in 3D.',
    'Playful depth tools that make every photo pop.',
    'Quick 2D-to-3D {kw} transformations in seconds.',
  ],
  Short: [
    'Flat images. Real {kw}.',
    'Instant 3D from any shot.',
    'Sculpted {kw} at a glance.',
    'One frame, three dimensions.',
  ],
};

// Seeded pseudo-random generator so each generation run feels fresh yet structured
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function capitalize(word: string): string {
  if (!word) return '';
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function cleanKeyword(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '').trim();
}

export function estimateSyllables(word: string): number {
  const cleaned = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!cleaned) return 1;
  if (cleaned.length <= 3) return 1;

  // Handle common brand endings
  let normalized = cleaned
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '')
    .replace(/^y/, '');
  normalized = normalized.replace(/3d/, 'two');

  const matches = normalized.match(/[aeiouy]{1,2}/g);
  const count = matches ? matches.length : 1;
  return Math.max(1, Math.min(5, count));
}

function describePronunciation(word: string, syllables: number): string {
  const hasDigits = /\d/.test(word);
  if (hasDigits) return 'Alphanumeric · Crisp read';
  if (syllables === 1) return 'Monosyllabic · Punchy';
  if (syllables === 2) return 'Two-beat · Easy recall';
  if (syllables === 3) return 'Rhythmic · Balanced';
  return 'Descriptive · Studio cadence';
}

function blendTwoWords(a: string, b: string): string | null {
  const left = cleanKeyword(a);
  const right = cleanKeyword(b);
  if (left.length < 2 || right.length < 2 || left === right) return null;

  // Find clean vowel/consonant overlap first
  for (let overlap = Math.min(3, left.length - 1, right.length - 1); overlap >= 1; overlap -= 1) {
    const tail = left.slice(-overlap);
    const head = right.slice(0, overlap);
    if (tail === head) {
      const merged = left + right.slice(overlap);
      if (merged.length >= 4 && merged.length <= 16) return merged;
    }
  }

  // Natural cut near syllable/vowel boundary
  const leftCut = Math.max(2, Math.min(left.length - 1, Math.ceil(left.length * 0.58)));
  const rightStart = Math.max(0, Math.min(right.length - 2, Math.floor(right.length * 0.35)));
  const raw = left.slice(0, leftCut) + right.slice(rightStart);

  // Avoid triple identical consonants
  const smoothed = raw.replace(/([a-z])\1\1+/g, '$1$1');
  if (smoothed.length < 4 || smoothed.length > 15) return null;
  if (smoothed === left || smoothed === right) return null;
  return smoothed;
}

function pick<T>(list: T[], rng: () => number): T {
  return list[Math.floor(rng() * list.length)];
}

function buildTaglines(
  style: Exclude<NameStyle, 'All'>,
  keywordsUsed: string[],
  rng: () => number
): { primary: string; alternatives: string[] } {
  const kw = keywordsUsed[0] || 'depth';
  const templates = [...TAGLINE_TEMPLATES[style]];
  // Shuffle deterministically
  for (let i = templates.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [templates[i], templates[j]] = [templates[j], templates[i]];
  }
  const rendered = templates.map((tpl) => tpl.replace('{kw}', kw));
  return {
    primary: rendered[0],
    alternatives: rendered.slice(1, 4),
  };
}

function createSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const ACCENT_HUES = [221, 212, 198, 168, 240, 262, 28, 345, 190, 215];

function evaluatePattern(
  pattern: NamingPattern,
  style: Exclude<NameStyle, 'All'>,
  userKeywords: string[],
  includeNumbers: boolean,
  rng: () => number
): { name: string; etymology: string; keywordsUsed: string[] } | null {
  const hasUserKw = userKeywords.length > 0;
  const kwPool = hasUserKw ? userKeywords : ['depth', 'relief', 'layer', 'frame'];
  const allCompanionRoots = [...CORE_3D_ROOTS, ...IMAGING_ROOTS, ...ACTION_ROOTS];
  const affixes = STYLE_AFFIXES[style];

  const primaryKw = pick(kwPool, rng);
  const secondaryKw =
    hasUserKw && userKeywords.length > 1 && rng() > 0.35
      ? pick(userKeywords.filter((k) => k !== primaryKw), rng) || pick(allCompanionRoots, rng)
      : pick(allCompanionRoots, rng);

  let rawName = '';
  let etymology = '';
  const used: string[] = hasUserKw ? [primaryKw] : [];
  if (hasUserKw && userKeywords.includes(secondaryKw) && secondaryKw !== primaryKw) {
    used.push(secondaryKw);
  }

  if (pattern === 'Blend') {
    const swap = rng() > 0.5;
    const first = swap ? secondaryKw : primaryKw;
    const second = swap ? primaryKw : secondaryKw;
    const blended = blendTwoWords(first, second);
    if (!blended) return null;
    rawName = capitalize(blended);
    etymology = `Blend of "${first}" + "${second}"`;
  } else if (pattern === 'Compound') {
    const swap = rng() > 0.52;
    const first = swap ? secondaryKw : primaryKw;
    const second = swap ? primaryKw : secondaryKw;
    if (first === second) return null;

    if (includeNumbers && rng() > 0.72) {
      rawName = `${capitalize(first)}3D`;
      etymology = `"${first}" + "3D" dimension marker`;
    } else if (style === 'Editorial' && rng() > 0.45) {
      rawName = `${capitalize(first)} ${capitalize(second)}`;
      etymology = `Two-word compound: "${first}" + "${second}"`;
    } else if (rng() > 0.75 && includeNumbers) {
      rawName = `${capitalize(first)}2Form`;
      etymology = `Concept pair: "${first}" → form`;
    } else {
      rawName = `${capitalize(first)}${capitalize(second)}`;
      etymology = `Compound of "${first}" + "${second}"`;
    }
  } else if (pattern === 'Affix') {
    const usePrefix = rng() > 0.62;
    if (usePrefix) {
      const prefix = pick(affixes.prefixes, rng);
      if (primaryKw.startsWith(prefix)) return null;
      const joined = `${prefix}${primaryKw}`;
      rawName =
        prefix === 'z' || prefix === 'v' || prefix === 'd'
          ? `${prefix.toUpperCase()}${capitalize(primaryKw)}`
          : capitalize(joined);
      etymology = `Prefix "${prefix}-" + "${primaryKw}"`;
    } else {
      const suffix = pick(affixes.suffixes, rng);
      if (primaryKw.endsWith(suffix)) return null;
      const base =
        suffix.startsWith('y') || /^[aeiou]/.test(suffix)
          ? primaryKw.replace(/[aeiou]$/, '')
          : primaryKw;
      const candidate =
        style === 'Editorial' && ['studio', 'form', 'press', 'folio', 'room', 'house', 'field'].includes(suffix)
          ? `${capitalize(primaryKw)} ${capitalize(suffix)}`
          : capitalize(`${base}${suffix}`);
      rawName = candidate;
      etymology = `"${primaryKw}" + suffix "-${suffix}"`;
    }
  } else {
    // Abstract Coined: short crisp sculpted names inspired by keyword initials/roots
    const stem = primaryKw.slice(0, Math.min(4, Math.max(2, Math.floor(rng() * 3) + 2)));
    const vowelEndings = ['u', 'a', 'o', 'is', 'ia', 'ra', 'va', 'ex', 'el', 'ix', 'on', 'en', 'or'];
    const bridgeConsonants = ['l', 'v', 'r', 'n', 'm', 't', 'z', 'k', 's'];
    const bridge = /[aeiou]$/.test(stem) ? pick(bridgeConsonants, rng) : '';
    const ending = pick(vowelEndings, rng);
    const coined = `${stem}${bridge}${ending}`.replace(/([a-z])\1\1+/g, '$1$1');
    if (coined.length < 4 || coined.length > 8) return null;
    rawName = capitalize(coined);
    etymology = `Coined from "${primaryKw}" root ("${stem}-")`;
  }

  // Optional crisp numeric suffix when user opts into numbers
  if (includeNumbers && pattern === 'Affix' && rng() > 0.78 && !/\d/.test(rawName)) {
    rawName = `${rawName}3D`;
    etymology = `${etymology} + "3D"`;
  }

  return {
    name: rawName,
    etymology,
    keywordsUsed: used.length > 0 ? used : [primaryKw],
  };
}

export function generateNameBatch(config: GeneratorConfig, seed: number): NameIdea[] {
  const rng = createRng(seed);
  const cleanedKeywords = Array.from(
    new Set(config.keywords.map(cleanKeyword).filter((w) => w.length >= 2))
  );

  const activeStyles: Exclude<NameStyle, 'All'>[] =
    config.style === 'All'
      ? ['Modern', 'Technical', 'Editorial', 'Playful', 'Short']
      : [config.style];

  const activePatterns: NamingPattern[] =
    config.patterns.length > 0
      ? config.patterns
      : ['Blend', 'Compound', 'Affix', 'Coined'];

  const results: NameIdea[] = [];
  const seenSlugs = new Set<string>();
  const now = Date.now();

  let attempts = 0;
  const maxAttempts = config.batchSize * 35;

  while (results.length < config.batchSize && attempts < maxAttempts) {
    attempts += 1;
    const style = pick(activeStyles, rng);
    const pattern = pick(activePatterns, rng);

    const candidate = evaluatePattern(
      pattern,
      style,
      cleanedKeywords,
      config.includeNumbers,
      rng
    );
    if (!candidate) continue;

    const compactLength = candidate.name.replace(/\s+/g, '').length;
    if (compactLength > config.maxLength || compactLength < 4) continue;
    if (style === 'Short' && compactLength > 7 && attempts < maxAttempts * 0.6) continue;

    const slug = createSlug(candidate.name);
    if (seenSlugs.has(slug) || slug.length < 4) continue;
    seenSlugs.add(slug);

    const syllables = estimateSyllables(candidate.name);
    const { primary, alternatives } = buildTaglines(style, candidate.keywordsUsed, rng);

    // Relevance rank favors direct keyword match + crisp length
    const matchesKeywordCount = cleanedKeywords.filter((kw) =>
      slug.includes(kw.slice(0, Math.min(3, kw.length)))
    ).length;
    const lengthBonus = compactLength <= 9 ? 15 : 6;
    const styleBonus = config.style === 'All' ? 5 : 10;
    const relevanceRank = matchesKeywordCount * 30 + lengthBonus + styleBonus + Math.floor(rng() * 12);

    const hash = hashString(slug);
    const domains = [
      `${slug}.io`,
      `${slug}.app`,
      `${slug}.com`,
      `${slug}.studio`,
    ];

    results.push({
      id: `${slug}-${seed}-${results.length}`,
      name: candidate.name,
      slug,
      style,
      pattern,
      length: compactLength,
      syllables,
      etymology: candidate.etymology,
      keywordsUsed: candidate.keywordsUsed,
      tagline: primary,
      altTaglines: alternatives,
      domains,
      handle: `@${slug}app`,
      pronunciation: describePronunciation(candidate.name, syllables),
      relevanceRank,
      accentHue: ACCENT_HUES[hash % ACCENT_HUES.length],
      iconVariant: hash % 5,
      createdAt: now,
    });
  }

  return results.sort((a, b) => b.relevanceRank - a.relevanceRank);
}

export function exportNamesToCSV(items: Array<NameIdea | SavedNameItem>): string {
  const headers = [
    'Name',
    'Style',
    'Pattern',
    'Characters',
    'Syllables',
    'Etymology',
    'Primary Domain',
    'Handle',
    'Tagline',
    'Notes',
  ];

  const escapeCsv = (val: string | number): string => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = items.map((item) => {
    const note = 'note' in item ? item.note : '';
    const tagline = 'customTagline' in item && item.customTagline ? item.customTagline : item.tagline;
    return [
      item.name,
      item.style,
      item.pattern,
      item.length,
      item.syllables,
      item.etymology,
      item.domains[0] ?? '',
      item.handle,
      tagline,
      note,
    ]
      .map(escapeCsv)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

export function exportNamesToMarkdown(items: Array<NameIdea | SavedNameItem>): string {
  const lines = [
    '# 2D-to-3D App Name Shortlist',
    '',
    '| Name | Style | Pattern | Chars | Syllables | Domain | Tagline |',
    '| :--- | :--- | :--- | ---: | ---: | :--- | :--- |',
  ];

  for (const item of items) {
    const tagline = 'customTagline' in item && item.customTagline ? item.customTagline : item.tagline;
    lines.push(
      `| **${item.name}** | ${item.style} | ${item.pattern} | ${item.length} | ${item.syllables} | \`${item.domains[0]}\` | ${tagline} |`
    );
  }

  return lines.join('\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
