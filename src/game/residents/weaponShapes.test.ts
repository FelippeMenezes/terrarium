import { describe, expect, it } from 'vitest';
import { CM } from '../../sim/aquarium/map.ts';
import { ARROW_LENGTH, GRIP_LIMIT, WEAPON_IDS, WEAPONS } from '../../sim/residents/weapons.ts';
import { CHARACTER_SCALE } from './characters.ts';
import { ARM, FIGURE_IDS, FIGURES, shoulderOf, SPINE, type Vec3 } from './poses/index.ts';
import { boundsOf, WEAPON_SHAPES } from './weaponShapes.ts';

/** 1 cm, na régua do corpo. */
const REAL = CM / CHARACTER_SCALE;

describe('as armas servem a um Red', () => {
  it.each(WEAPON_IDS)('%s: a forma tem o tamanho do catálogo, menor que um Red', (id) => {
    const { length, muzzle } = WEAPONS[id];
    const { min, max } = boundsOf(WEAPON_SHAPES[id]);
    const axis = id === 'bow' ? 1 : 0;
    expect(Math.abs(max[axis] - min[axis] - length)).toBeLessThan(0.12);
    expect(length).toBeLessThan(8);
    if (id !== 'bow') expect(Math.abs(max[0] - muzzle[0])).toBeLessThan(0.1);
  });

  it('a flecha cabe no arco esticado, e a ponta passa dele', () => {
    const { min, max } = boundsOf(WEAPON_SHAPES.arrow);
    expect(Math.abs(max[0] - min[0] - ARROW_LENGTH)).toBeLessThan(0.1);
    expect(ARROW_LENGTH).toBeGreaterThan(-WEAPONS.bow.support![0] + 2);
  });

  it.each(WEAPON_IDS)('%s: a mão fecha onde ela se segura', (id) => {
    // A peça em que está a origem, ou a mais perto dela
    const held = WEAPON_SHAPES[id].filter((piece) => {
      const { min, max } = boundsOf([piece]);
      return [0, 1, 2].every((i) => min[i]! <= 0.05 && max[i]! >= -0.05) && piece.kind !== 'disc';
    });
    expect(held.length).toBeGreaterThan(0);
    for (const piece of held) expect(piece.kind === 'box' ? piece.half[2] * 2 : piece.kind === 'rod' ? piece.radius * 2 : 0).toBeLessThanOrEqual(GRIP_LIMIT);
  });

  it('as duas mãos chegam aos seus lugares, em todos os corpos, com a arma apontada para a frente', () => {
    for (const figure of FIGURE_IDS) for (const id of WEAPON_IDS) {
      const { support } = WEAPONS[id];
      if (!support) continue;
      const body = FIGURES[figure];
      const [x, y, z] = shoulderOf(body);
      const shoulder = (side: number): Vec3 => [side * x, body.hipY + SPINE + y, z];
      // Uma mão junto ao corpo, com a coronha embaixo do braço, e a outra à frente. No arco, a de trás é a que puxa a corda
      const near: Vec3 = [-x * 0.5, body.hipY + SPINE, 3];
      const gap = Math.hypot(...support) * REAL * (id === 'bow' ? 1.6 : 1);
      const ahead: Vec3 = [near[0] + gap * 0.3, near[1], near[2] + gap * 0.95];
      const reach = (from: Vec3, to: Vec3) => Math.hypot(...from.map((v, i) => v - to[i]!));
      expect(reach(shoulder(-1), near), `${figure} ${id}`).toBeLessThan(ARM * 2);
      expect(reach(shoulder(1), ahead), `${figure} ${id}`).toBeLessThan(ARM * 2);
    }
  });
});
