import { CLOSET } from '../sim/furniture';
import { type Color, hex } from './ColorMesh';

// O pano da cortina do closet. O desenho 3D e o de imagens usam as mesmas dobras e cores.

/** Metade da cortina: sobra um pouco para cobrir o batente. */
export const HALF_CLOTH = CLOSET.halfWidth + 5;
export const CLOTH_TOP = CLOSET.height + 9;
/** Quanto do pano se recolhe quando ela abre. */
export const GATHER = 0.8;
/** Colunas por metade. */
export const COLUMNS = 28;
const PLEATS = 5;

/** A luz fria do quarto. */
export const CLOTH_TINT: Color = [0.72, 0.76, 0.98];
const WINE = hex('#a83a4a');
const CREAM = hex('#e8d3a8');

/** Faixas do pano, de baixo para cima: altura em que começam, em que acabam, e cor. */
export const BANDS: [from: number, to: number, color: Color][] = [
  [2, 9, WINE], [9, 14, CREAM], [14, CLOTH_TOP, WINE],
];

/** `column`: de 0, no meio, a COLUMNS, na beirada. -1 a 1: dobra para trás ou para a frente. */
export const foldAt = (column: number) => Math.cos((column / COLUMNS) * PLEATS * Math.PI * 2);

/** Claridade do pano: as dobras fundas ficam na sombra, e o alto, longe das velas. */
export const clothLight = (column: number, height: number) =>
  (0.56 + 0.24 * foldAt(column)) * (1 - 0.3 * (height / CLOTH_TOP));
