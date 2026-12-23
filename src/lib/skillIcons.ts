/**
 * Automatic resolver mapping user-entered skill/tool names to official locally hosted
 * brand SVG icons stored in `/public/assets/skills/`.
 * Primary source: `glincker/thesvg` (https://github.com/glincker/thesvg.git).
 * Backup source: `tandpfun/skill-icons` (https://github.com/tandpfun/skill-icons.git) — currently used for `ableton.svg`.
 */

export interface SkillIconDefinition {
  /** Local asset path served from `/public/assets/skills/` */
  src: string;
  /** Whether the SVG is a full-bleed square badge (no inner padding) vs padded mark */
  fullBleed?: boolean;
  /** Optional circle background override for light/transparent marks */
  bg?: string;
  /** Keywords/aliases matched case-insensitively */
  aliases: string[];
}

export const SKILL_ICON_REGISTRY: SkillIconDefinition[] = [
  // Video & Motion
  {
    src: '/assets/skills/premiere-pro.svg?v=2',
    fullBleed: true,
    bg: '#00005B',
    aliases: ['premiere pro', 'premier pro', 'adobe premiere', 'premiere', 'pr pro'],
  },
  {
    src: '/assets/skills/after-effects.svg?v=2',
    fullBleed: true,
    bg: '#00005B',
    aliases: ['after effects', 'adobe after effects', 'ae', 'motion graphics'],
  },
  {
    src: '/assets/skills/davinci-resolve.svg?v=3',
    fullBleed: true,
    bg: '#18202C',
    aliases: ['davinci resolve', 'davinci', 'resolve', 'color grading', 'color grade'],
  },
  {
    src: '/assets/skills/frame-io.svg?v=2',
    fullBleed: true,
    bg: '#18122B',
    aliases: ['frame.io', 'frame io', 'frameio'],
  },
  {
    src: '/assets/skills/final-cut-pro.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['final cut pro', 'final cut', 'fcp', 'fcpx', 'apple motion'],
  },
  {
    src: '/assets/skills/audition.svg?v=2',
    fullBleed: true,
    bg: '#00005B',
    aliases: ['adobe audition', 'audition', 'sound design', 'audio mixing'],
  },
  {
    src: '/assets/skills/cinema4d.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['cinema 4d', 'cinema4d', 'c4d'],
  },
  {
    src: '/assets/skills/capcut.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['capcut', 'bytedance'],
  },
  {
    src: '/assets/skills/youtube.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['youtube', 'yt shorts', 'youtube studio'],
  },
  {
    src: '/assets/skills/vimeo.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['vimeo'],
  },

  // Design
  {
    src: '/assets/skills/figma.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['figma', 'figma variables', 'design systems', 'ui design'],
  },
  {
    src: '/assets/skills/photoshop.svg?v=2',
    fullBleed: true,
    bg: '#001E36',
    aliases: ['photoshop', 'adobe photoshop', 'ps'],
  },
  {
    src: '/assets/skills/illustrator.svg?v=2',
    fullBleed: true,
    bg: '#330000',
    aliases: ['illustrator', 'adobe illustrator', 'ai vector'],
  },
  {
    src: '/assets/skills/affinity.svg?v=2',
    fullBleed: true,
    bg: '#A7F175',
    aliases: ['affinity', 'affinity studio', 'serif affinity'],
  },
  {
    src: '/assets/skills/affinity-designer.svg?v=2',
    fullBleed: true,
    bg: '#134881',
    aliases: ['affinity designer', 'designer v2'],
  },
  {
    src: '/assets/skills/affinity-photo.svg?v=2',
    fullBleed: true,
    bg: '#4E3188',
    aliases: ['affinity photo', 'photo v2'],
  },
  {
    src: '/assets/skills/affinity-publisher.svg?v=2',
    fullBleed: true,
    bg: '#891B26',
    aliases: ['affinity publisher', 'publisher v2'],
  },
  {
    src: '/assets/skills/lightroom.svg?v=2',
    fullBleed: true,
    bg: '#001E36',
    aliases: ['lightroom', 'adobe lightroom', 'lr'],
  },
  {
    src: '/assets/skills/framer.svg?v=2',
    fullBleed: false,
    bg: '#111111',
    aliases: ['framer', 'motion prototypes'],
  },
  {
    src: '/assets/skills/webflow.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['webflow'],
  },
  {
    src: '/assets/skills/canva.svg?v=2',
    fullBleed: true,
    bg: '#7D2AE7',
    aliases: ['canva'],
  },

  // 3D & Audio
  {
    src: '/assets/skills/blender.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['blender', 'blender 3d', '3d'],
  },
  {
    src: '/assets/skills/unreal-engine.svg?v=2',
    fullBleed: false,
    bg: '#111111',
    aliases: ['unreal engine', 'unreal', 'ue5'],
  },
  {
    src: '/assets/skills/ableton.svg?v=2',
    fullBleed: true,
    bg: '#242938',
    aliases: ['ableton', 'ableton live', 'spatial audio'],
  },

  // Code & Cloud
  {
    src: '/assets/skills/react.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['react', 'react 19', 'react native'],
  },
  {
    src: '/assets/skills/typescript.svg?v=2',
    fullBleed: true,
    bg: '#3178C6',
    aliases: ['typescript', 'ts'],
  },
  {
    src: '/assets/skills/javascript.svg?v=2',
    fullBleed: true,
    bg: '#F0DB4F',
    aliases: ['javascript', 'js'],
  },
  {
    src: '/assets/skills/nextjs.svg?v=2',
    fullBleed: true,
    bg: '#000000',
    aliases: ['next.js', 'nextjs', 'next'],
  },
  {
    src: '/assets/skills/nodejs.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['node.js', 'nodejs', 'node / workers', 'node'],
  },
  {
    src: '/assets/skills/tailwindcss.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['tailwind', 'tailwindcss', 'tailwind v4'],
  },
  {
    src: '/assets/skills/cloudflare.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['cloudflare', 'cloudflare workers', 'workers'],
  },
  {
    src: '/assets/skills/postgresql.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['postgresql', 'postgres', 'sql'],
  },
  {
    src: '/assets/skills/threejs.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['three.js', 'threejs', 'webgl', 'interactive webgl'],
  },
  {
    src: '/assets/skills/gsap.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['gsap', 'greensock', 'gsap / motion'],
  },
  {
    src: '/assets/skills/python.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['python', 'py'],
  },
  {
    src: '/assets/skills/firebase.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['firebase', 'firestore'],
  },
  {
    src: '/assets/skills/github.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['github', 'git'],
  },
  {
    src: '/assets/skills/notion.svg?v=2',
    fullBleed: false,
    bg: '#111111',
    aliases: ['notion'],
  },
  {
    src: '/assets/skills/linear.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['linear'],
  },
  {
    src: '/assets/skills/stripe.svg?v=2',
    fullBleed: false,
    bg: '#FFFFFF',
    aliases: ['stripe'],
  },

  // Social & Links
  {
    src: '/assets/skills/instagram.svg?v=1',
    fullBleed: true,
    bg: '#18181B',
    aliases: ['instagram', 'ig', 'insta'],
  },
  {
    src: '/assets/skills/linkedin.svg?v=1',
    fullBleed: true,
    bg: '#0A66C2',
    aliases: ['linkedin', 'in'],
  },
  {
    src: '/assets/skills/x.svg?v=1',
    fullBleed: true,
    bg: '#000000',
    aliases: ['x', 'twitter', 'x.com'],
  },
];

/**
 * Automatically resolves a free-text skill/tool name to its official local icon asset.
 * Uses exact match first, then longest alias substring match.
 */
export function resolveSkillIcon(skillName: string): SkillIconDefinition | null {
  const normalized = skillName.trim().toLowerCase();
  if (!normalized) return null;

  for (const def of SKILL_ICON_REGISTRY) {
    if (def.aliases.includes(normalized)) {
      return def;
    }
  }

  let bestMatch: { def: SkillIconDefinition; len: number } | null = null;
  for (const def of SKILL_ICON_REGISTRY) {
    for (const alias of def.aliases) {
      if (alias.length >= 3 && normalized.includes(alias)) {
        if (!bestMatch || alias.length > bestMatch.len) {
          bestMatch = { def, len: alias.length };
        }
      }
    }
  }

  return bestMatch ? bestMatch.def : null;
}
