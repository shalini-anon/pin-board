import type { CardTint } from './types';

export interface TintTokens {
  label: string;
  rgb: string;
  hex: string;
  glassBg: string;
  border: string;
  borderHover: string;
  glow: string;
  glowHover: string;
  pillBg: string;
  pillText: string;
  barGradient: string;
}

export const CARD_TINTS: Record<CardTint, TintTokens> = {
  cyan: {
    label: 'Glacier Cyan',
    rgb: '56, 189, 248',
    hex: '#38bdf8',
    glassBg:
      'linear-gradient(155deg, rgba(56, 189, 248, 0.14) 0%, rgba(14, 24, 38, 0.55) 55%, rgba(8, 12, 22, 0.72) 100%)',
    border: 'rgba(125, 211, 252, 0.24)',
    borderHover: 'rgba(125, 211, 252, 0.54)',
    glow: '0 10px 36px -10px rgba(56, 189, 248, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.2)',
    glowHover:
      '0 18px 46px -8px rgba(56, 189, 248, 0.38), 0 0 24px -4px rgba(56, 189, 248, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.34)',
    pillBg: 'rgba(56, 189, 248, 0.16)',
    pillText: '#bae6fd',
    barGradient: 'linear-gradient(90deg, #38bdf8, #818cf8)',
  },
  violet: {
    label: 'Nebula Violet',
    rgb: '192, 132, 252',
    hex: '#c084fc',
    glassBg:
      'linear-gradient(155deg, rgba(192, 132, 252, 0.14) 0%, rgba(24, 15, 38, 0.55) 55%, rgba(10, 8, 20, 0.72) 100%)',
    border: 'rgba(216, 180, 254, 0.24)',
    borderHover: 'rgba(216, 180, 254, 0.54)',
    glow: '0 10px 36px -10px rgba(192, 132, 252, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.2)',
    glowHover:
      '0 18px 46px -8px rgba(192, 132, 252, 0.38), 0 0 24px -4px rgba(192, 132, 252, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.34)',
    pillBg: 'rgba(192, 132, 252, 0.16)',
    pillText: '#e9d5ff',
    barGradient: 'linear-gradient(90deg, #c084fc, #f472b6)',
  },
  amber: {
    label: 'Solar Amber',
    rgb: '251, 191, 36',
    hex: '#fbbf24',
    glassBg:
      'linear-gradient(155deg, rgba(251, 191, 36, 0.13) 0%, rgba(30, 21, 11, 0.55) 55%, rgba(12, 10, 8, 0.72) 100%)',
    border: 'rgba(253, 224, 71, 0.22)',
    borderHover: 'rgba(253, 224, 71, 0.5)',
    glow: '0 10px 36px -10px rgba(251, 191, 36, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.2)',
    glowHover:
      '0 18px 46px -8px rgba(251, 191, 36, 0.34), 0 0 24px -4px rgba(251, 191, 36, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.34)',
    pillBg: 'rgba(251, 191, 36, 0.16)',
    pillText: '#fef3c7',
    barGradient: 'linear-gradient(90deg, #fbbf24, #fb923c)',
  },
  rose: {
    label: 'Velvet Rose',
    rgb: '251, 113, 133',
    hex: '#fb7185',
    glassBg:
      'linear-gradient(155deg, rgba(251, 113, 133, 0.14) 0%, rgba(34, 14, 22, 0.55) 55%, rgba(13, 7, 11, 0.72) 100%)',
    border: 'rgba(253, 164, 175, 0.24)',
    borderHover: 'rgba(253, 164, 175, 0.52)',
    glow: '0 10px 36px -10px rgba(251, 113, 133, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.2)',
    glowHover:
      '0 18px 46px -8px rgba(251, 113, 133, 0.38), 0 0 24px -4px rgba(251, 113, 133, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.34)',
    pillBg: 'rgba(251, 113, 133, 0.16)',
    pillText: '#ffe4e6',
    barGradient: 'linear-gradient(90deg, #fb7185, #f97316)',
  },
  emerald: {
    label: 'Aurora Mint',
    rgb: '52, 211, 153',
    hex: '#34d399',
    glassBg:
      'linear-gradient(155deg, rgba(52, 211, 153, 0.13) 0%, rgba(11, 29, 24, 0.55) 55%, rgba(6, 13, 11, 0.72) 100%)',
    border: 'rgba(110, 231, 183, 0.23)',
    borderHover: 'rgba(110, 231, 183, 0.5)',
    glow: '0 10px 36px -10px rgba(52, 211, 153, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.2)',
    glowHover:
      '0 18px 46px -8px rgba(52, 211, 153, 0.35), 0 0 24px -4px rgba(52, 211, 153, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.34)',
    pillBg: 'rgba(52, 211, 153, 0.16)',
    pillText: '#d1fae5',
    barGradient: 'linear-gradient(90deg, #34d399, #22d3ee)',
  },
  indigo: {
    label: 'Deep Indigo',
    rgb: '129, 140, 248',
    hex: '#818cf8',
    glassBg:
      'linear-gradient(155deg, rgba(129, 140, 248, 0.15) 0%, rgba(16, 18, 42, 0.56) 55%, rgba(7, 8, 18, 0.74) 100%)',
    border: 'rgba(165, 180, 252, 0.24)',
    borderHover: 'rgba(165, 180, 252, 0.54)',
    glow: '0 10px 36px -10px rgba(129, 140, 248, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.2)',
    glowHover:
      '0 18px 46px -8px rgba(129, 140, 248, 0.38), 0 0 24px -4px rgba(129, 140, 248, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.34)',
    pillBg: 'rgba(129, 140, 248, 0.18)',
    pillText: '#e0e7ff',
    barGradient: 'linear-gradient(90deg, #818cf8, #c084fc)',
  },
  coral: {
    label: 'Sunset Coral',
    rgb: '251, 146, 60',
    hex: '#fb923c',
    glassBg:
      'linear-gradient(155deg, rgba(251, 146, 60, 0.14) 0%, rgba(33, 17, 11, 0.55) 55%, rgba(12, 7, 5, 0.72) 100%)',
    border: 'rgba(253, 186, 116, 0.23)',
    borderHover: 'rgba(253, 186, 116, 0.52)',
    glow: '0 10px 36px -10px rgba(251, 146, 60, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.2)',
    glowHover:
      '0 18px 46px -8px rgba(251, 146, 60, 0.36), 0 0 24px -4px rgba(251, 146, 60, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.34)',
    pillBg: 'rgba(251, 146, 60, 0.16)',
    pillText: '#ffedd5',
    barGradient: 'linear-gradient(90deg, #fb923c, #fb7185)',
  },
};

const CATEGORY_COLORS = [
  '#38bdf8',
  '#c084fc',
  '#34d399',
  '#fbbf24',
  '#fb7185',
  '#818cf8',
  '#fb923c',
  '#2dd4bf',
];

export function getCategoryColor(category: string): string {
  let hash = 0;
  for (let i = 0; i < category.length; i += 1) {
    hash = category.charCodeAt(i) + ((hash << 5) - hash);
  }
  return CATEGORY_COLORS[Math.abs(hash) % CATEGORY_COLORS.length];
}
