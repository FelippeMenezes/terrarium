import type { Activity, HairStyle, Personality } from './sim/types';

export const PERSONALITY_LABELS: Record<Personality, string> = {
  glutton: 'Guloso',
  lazy: 'Preguiçoso',
  social: 'Sociável',
  grumpy: 'Ranzinza',
};

export const HAIR_STYLE_LABELS: Record<HairStyle, string> = {
  short: 'Curto',
  long: 'Comprido',
  curly: 'Cacheado',
  bun: 'Coque',
};

export const ACTIVITY_LABELS: Record<Activity, string> = {
  eat: 'comer',
  sleep: 'dormir',
  party: 'festejar',
};
