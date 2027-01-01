import type { Build, Gender } from '../../../sim/residents/wardrobe.ts';
import type { Mood } from '../../../sim/residents/mood.ts';
import type { HairStyle } from '../../../sim/types.ts';
import type { Vec3 } from './vectors.ts';

// As medidas do corpo e do rosto dos Reds, em unidades do Red (ver CHARACTER_SCALE, em characters.ts). Valem tanto na pose
// quanto no modelo em descanso: um número solto em um só dos lados descolaria a malha do osso.

/** Medidas do corpo. Larguras são metade da largura total. */
export interface Figure {
  hipY: number; chest: number; waist: number; hip: number;
  belly: number; bust: number; arm: number; leg: number; neck: number;
  /** Quanto o queixo e as bochechas são cheios. */
  jaw: number;
  /** Quanto os músculos aparecem no relevo, de 0 a 1. */
  tone: number;
}
/** O que o jeito (`Mood`) muda no rosto. */
export interface Face {
  browY: number; browTilt: number; smile: number; eye: number;
}

/** Um dos 6 corpos, como "female-slim". */
export type FigureId = `${Gender}-${Build}`;
/** O corpo de um visual. */
export const figureOf = ({ gender, build }: { gender: Gender; build: Build }): FigureId => `${gender}-${build}`;

/**
 * Os corpos: umas 5 cabeças de altura, pernas compridas, mãos e pés grandes, como um boneco de
 * brinquedo. As skins usam um molde comum aos 6; mudar uma medida pede "npm run bake:models".
 */
export const FIGURES: Record<FigureId, Figure> = {
  'male-athletic': {
    hipY: 28.5,
    chest: 6.2,
    waist: 4.7,
    hip: 4.9,
    belly: 0,
    bust: 0,
    arm: 1.85,
    leg: 2.65,
    neck: 2,
    jaw: 0.3,
    tone: 1,
  },
  'male-slim': {
    hipY: 28.5,
    chest: 4.9,
    waist: 4.3,
    hip: 4.5,
    belly: 0,
    bust: 0,
    arm: 1.45,
    leg: 2.2,
    neck: 1.65,
    jaw: -0.3,
    tone: 0.55,
  },
  'male-heavy': {
    hipY: 28,
    chest: 6.5,
    waist: 7,
    hip: 6.7,
    belly: 2.6,
    bust: 0,
    arm: 2.2,
    leg: 3.2,
    neck: 2.2,
    jaw: 0.9,
    tone: 0.25,
  },
  'female-athletic': {
    hipY: 28.5,
    chest: 5,
    waist: 4,
    hip: 5.4,
    belly: 0,
    bust: 0.8,
    arm: 1.5,
    leg: 2.55,
    neck: 1.55,
    jaw: 0.3,
    tone: 0.75,
  },
  'female-slim': {
    hipY: 28.5,
    chest: 4.3,
    waist: 3.5,
    hip: 4.7,
    belly: 0,
    bust: 0.5,
    arm: 1.25,
    leg: 2.1,
    neck: 1.45,
    jaw: -0.3,
    tone: 0.4,
  },
  'female-heavy': {
    hipY: 28,
    chest: 5.9,
    waist: 6.2,
    hip: 7,
    belly: 1.8,
    bust: 1.1,
    arm: 2,
    leg: 3.2,
    neck: 1.9,
    jaw: 0.9,
    tone: 0.2,
  },
};
/** É um dos corpos robustos? Eles somam um jeito próprio ao da energia: ver HEAVY, em walking.ts e running.ts. */
export const isHeavy = ({ belly }: Pick<Figure, 'belly'>): boolean => belly > 0;
/** Os nomes dos 6 corpos. */
export const FIGURE_IDS = Object.keys(FIGURES) as FigureId[];

/** O rosto de cada jeito. O formato da cabeça é do corpo, e não muda com o humor. */
export const FACES: Record<Mood, Face> = {
  healthy: { browY: 4.2, browTilt: -0.15, smile: 1.2, eye: 1 },
  tired: { browY: 3.6, browTilt: -0.8, smile: 0.25, eye: 0.6 },
  exhausted: { browY: 3.5, browTilt: -1.25, smile: -0.45, eye: 0.42 },
  dissatisfied: { browY: 3.1, browTilt: 1, smile: -0.9, eye: 0.85 },
};

/** Número de cada corte de cabelo, para a ferramenta que os modela. */
export const HAIRS: Record<HairStyle, number> = { short: 0, long: 1, curly: 2, bun: 3, wavy: 4 };

/** Do quadril ao peito, do peito ao pescoço e do pescoço ao meio da cabeça. */
export const SPINE = 12.5;
export const NECK = 5.6;
export const HEAD = 6.1;
/** O rosto é modelado em uma régua própria, com uns 10 de raio. */
export const HEAD_SCALE = 0.54;
/** Braço e antebraço têm este comprimento, cada um. */
export const ARM = 8;
/** Altura do tornozelo, com o pé no chão. */
export const ANKLE = 3.6;
/** Do ombro ao meio do corpo, e do peito para cima. */
export const shoulderOf = (b: Figure): Vec3 => [b.chest * 0.92, 1.9, 0];
/** Onde a clavícula nasce, do meio do corpo e do peito para cima: é em volta daqui que o ombro sobe. */
export const collarOf = (b: Figure): Vec3 => [b.chest * 0.14, 2.6, 0.6];
/** Onde os dedos do pé dobram, a partir do tornozelo, na régua do pé. */
export const TOE_JOINT: Vec3 = [0, 0.8 - ANKLE, 3.8];
/** Tamanho do pé e do calçado, na régua em que são modelados. */
export const footSize = (b: Figure) => 0.72 + b.leg * 0.1;
/** Alturas em que a coluna dobra, em partes da distância do quadril ao peito. */
export const SPINE_BENDS = [0.3, 0.6] as const;
/** Onde a perna nasce, a partir do quadril. */
export const thighOf = (b: Figure): Vec3 => [b.hip * 0.5, -1, 0];
/** Da coxa ao tornozelo, com a perna esticada. */
export const legOf = (b: Figure) => b.hipY - 1 - ANKLE + 0.25;
