import type Phaser from 'phaser';
import type { Room } from '../../sim/aquarium/layout.ts';
import { CLINIC } from '../../sim/furniture/index.ts';
import type { Project } from '../residents/ResidentMotion.ts';
import { type Corner, cutShapes } from './deskPhotos.ts';

// A maca e os soros do ambiente clínico, na frente de quem olha as cartelas atrás deles. São as mesmas formas de `clinic`, em
// rooms.glsl: mudou lá, mude aqui.

const { gurney, drip } = CLINIC;
/** Um palito, um arame ou uma bolsinha: de um ponto a outro, com esta grossura. */
const rod = (from: Corner, to: Corner, radius: number): Corner[] => [from, to].flatMap(([x, y, depth]) =>
  Array.from({ length: 8 }, (_, i): Corner => {
    const angle = (i / 8) * Math.PI * 2;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, depth];
  }));

/** A maca, a partir do meio dela. `side`: 1 = lado do vidro, -1 = lado do fundo. */
const gurneyShapes = (): Corner[][] => {
  const { x, depth, halfLength, halfDepth, deck, mattress, wheel } = gurney;
  const at = (dx: number, y: number, dz: number): Corner => [x + dx, y, depth - dz];
  const [low, foot, inner] = [wheel + 1, 36, halfDepth - 3];
  const bed = halfLength - 13;
  const pad = [-bed, bed].flatMap((dx) => [deck, deck + 2 + mattress].flatMap((y) => [4 - halfDepth, halfDepth - 4].map((dz) => at(dx, y, dz))));
  return [pad, ...[1, -1].flatMap((side) => [
    rod(at(-foot, low, side * inner), at(foot - 6, deck - 2.5, side * inner), 1.9),
    rod(at(foot, low, side * (inner - 3.8)), at(6 - foot, deck - 2.5, side * (inner - 3.8)), 1.9),
    rod(at(2 - halfLength, deck, side * (halfDepth - 2)), at(halfLength - 2, deck, side * (halfDepth - 2)), 2),
    rod(at(-34, deck + 12, side * (halfDepth - 1)), at(34, deck + 12, side * (halfDepth - 1)), 1.5),
    ...[-30, 0, 30].map((dx) => rod(at(dx, deck, side * (halfDepth - 1)), at(dx, deck + 12, side * (halfDepth - 1)), 1.4)),
    ...[-foot, foot].map((dx) => rod(at(dx, wheel, side * (halfDepth - 1.2)), at(dx, wheel, side * (halfDepth + 2.2)), wheel)),
  ])];
};

/** Os soros: a tampa, o cotonete, os arames, as bolsinhas e os tubos até a maca. */
const dripShapes = (): Corner[][] => {
  const { x, depth, height, arm, foot } = drip;
  const at = (dx: number, y: number, dz: number): Corner => [x + dx, y, depth - dz];
  const hang = height - 17;
  const ring = (y: number): Corner[] => Array.from({ length: 16 }, (_, i) => at(Math.cos(i * Math.PI / 8) * foot, y, Math.sin(i * Math.PI / 8) * foot));
  return [
    [...ring(0), ...ring(11)],
    rod(at(0, 8, 0), at(0, height, 0), 1.5), rod(at(0, height - 11, 0), at(0, height - 1, 0), 3.2),
    ...[-1, 1].flatMap((side) => [
      rod(at(0, hang, 2), at(side * arm, hang + 2.5, 2), 1),
      rod(at(side * arm, hang + 2.5, 2), at(side * arm, hang - 3, 2), 1),
      rod(at(side * arm, hang - 7.5, 2), at(side * arm, hang - 20, 2), 4.3),
      rod(at(side * arm, hang - 20, 2), at(side * arm, hang - 28, 2), 2),
      rod(at(side * arm, hang - 28, 2), at(side * arm, 29, -3), 1.4),
      rod(at(side * arm, 29, -3), at(side * 2 - 31, gurney.deck + gurney.mattress + 3, -13), 1.4),
    ]),
  ];
};

export const cutGurneys = (scene: Phaser.Scene, room: Room, project: Project): string =>
  cutShapes(scene, room, project, 'gurneys', [...gurneyShapes(), ...dripShapes()]);
