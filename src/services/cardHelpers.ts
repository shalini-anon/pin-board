import type { VideoCard } from '../types';
import { RANDOM_THUMBNAIL_POOL } from './socialIcons';

const DECOY_TITLES = [
  'Distributed Cache Architecture Notes',
  'Linear Algebra — Eigenvalue Lecture 04',
  'TypeScript Type Narrowing Patterns',
  'CSS Grid Subgrid Layout Reference',
  'Database Indexing & B-Tree Study',
  'System Design — Event Sourcing Intro',
  'Typography Scale & Optical Sizing',
  'Signal Processing & Fourier Basics',
  'Networking Fundamentals — QUIC Notes',
  'Compiler Lexer & AST Walkthrough',
  'Clean Code Refactoring Checklist',
  'Frontend Performance Profiling Lab',
];

const DECOY_CATEGORY_SETS = [
  ['Study', 'Notes'],
  ['Work', 'Reference'],
  ['Engineering', 'Docs'],
  ['Archive', 'Reading'],
];

export function generateNextTempoTitle(existingCards: Pick<VideoCard, 'title'>[]): string {
  const usedNumbers = new Set<number>();
  for (const card of existingCards) {
    const match = card.title.trim().match(/^Tempo\s+(\d+)$/i);
    if (match?.[1]) {
      const num = Number.parseInt(match[1], 10);
      if (Number.isFinite(num) && num > 0) {
        usedNumbers.add(num);
      }
    }
  }

  let candidate = 1;
  while (usedNumbers.has(candidate)) {
    candidate += 1;
  }
  return `Tempo ${String(candidate).padStart(2, '0')}`;
}

export function getCardWeight(rating: number): number {
  const clamped = Math.min(10, Math.max(1, Math.round(rating || 5)));
  return clamped * 0.5;
}

export function pickWeightedRandomCard(cards: VideoCard[]): VideoCard | null {
  if (cards.length === 0) return null;
  if (cards.length === 1) return cards[0];

  const weights = cards.map((card) => getCardWeight(card.rating ?? 5));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  let threshold = Math.random() * totalWeight;

  for (let i = 0; i < cards.length; i += 1) {
    threshold -= weights[i];
    if (threshold <= 0) {
      return cards[i];
    }
  }
  return cards[cards.length - 1];
}

export function shuffleCardsInFilter(
  allCards: VideoCard[],
  filteredIds: Set<string>,
): VideoCard[] {
  const filteredSlice = allCards.filter((c) => filteredIds.has(c.id));
  if (filteredSlice.length <= 1) return allCards;

  // Fisher-Yates shuffle on the filtered subset
  const shuffled = [...filteredSlice];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  let cursor = 0;
  return allCards.map((card) => (filteredIds.has(card.id) ? shuffled[cursor++] : card));
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getDisguisedCard(card: VideoCard, salt: number): VideoCard {
  const seed = hashString(`${card.id}:${salt}`);
  const decoyThumb = RANDOM_THUMBNAIL_POOL[seed % RANDOM_THUMBNAIL_POOL.length];
  const decoyTitle = DECOY_TITLES[(seed >> 3) % DECOY_TITLES.length];
  const decoyCats = DECOY_CATEGORY_SETS[(seed >> 5) % DECOY_CATEGORY_SETS.length];

  return {
    ...card,
    title: decoyTitle,
    description:
      'Privacy Blur is enabled — toggle Blur off in the top navbar to reveal your saved notes and links.',
    url: '',
    thumbnailUrl: decoyThumb,
    thumbnailFileId: undefined,
    photos: undefined,
    coverPhotoId: undefined,
    categories: decoyCats,
    duration: undefined,
    platform: 'Private',
    socialHandle: undefined,
  };
}
