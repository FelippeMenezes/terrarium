import { describe, expect, it } from 'vitest';
import { CM } from '../../../sim/aquarium/map.ts';
import { RANGE_TASKS, type RangeTask } from '../../../sim/furniture/index.ts';
import { ARROW_LENGTH, WEAPONS } from '../../../sim/residents/weapons.ts';
import { BULL_AT, KICK_OF, kickAt, LANE_WEAPON, muzzleOf, raisedAt, SHOTS } from '../../mechanisms/rangeMachines.ts';
import { CHARACTER_SCALE, CLIPS, frameAt, FRAME_WIDTH, frameTime } from '../characters.ts';
import { ARM } from './body.ts';
import { FIGURE_IDS, WEAPON_IN } from './index.ts';
import { drawAt } from './rangeWork.ts';
import { solve } from './solve.ts';
import { add, apply, type Vec3 } from './vectors.ts';

const TIMES = Array.from({ length: 101 }, (_, i) => i / 100);
const [LEFT, RIGHT] = [5, 8];
const REAL = CM / CHARACTER_SCALE;
/** A boca do cano, no espaço do corpo. */
const muzzleAt = (task: RangeTask, t: number, figure: (typeof FIGURE_IDS)[number], yaw = 0): Vec3 => {
  const { weapon, body } = solve(task, t, 'healthy', figure, yaw);
  const [out, up] = WEAPONS[LANE_WEAPON[task]].muzzle;
  return apply(body, add(weapon!.at, apply(weapon!.turn, [0, up * REAL, out * REAL])));
};
const apart = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((v, i) => v - b[i]!));

describe.each(RANGE_TASKS)('atirar no estande: %s', (task) => {
  it('a rodada se fecha sem salto, porque se repete', () => {
    const [end, start] = [0.9999, 0].map((t) => solve(task, t, 'healthy', 'male-slim', 0).joints);
    end!.forEach((joint, i) => joint.forEach((v, k) => expect(v).toBeCloseTo(start![i]![k]!, 1)));
  });

  it('a mão não larga a arma, em nenhum corpo, e nada estica', () => {
    for (const figure of FIGURE_IDS) for (const t of TIMES) {
      const { joints, weapon, cord } = solve(task, t, 'healthy', figure, 0);
      expect(apart(joints[task === 'bow' ? LEFT : RIGHT]!, weapon!.at), `${figure} ${t}`).toBeLessThan(3.2);
      if (task === 'rifle') expect(apart(joints[LEFT]!, add(weapon!.at, apply(weapon!.turn, [0, 0, 1.3 * REAL]))), `esquerda ${figure} ${t}`).toBeLessThan(4);
      else if (drawAt(t).draw > 0.05) expect(apart(joints[RIGHT]!, cord!.at), `corda ${figure} ${t}`).toBeLessThan(3.2);
      for (const at of [LEFT, RIGHT]) expect(apart(joints[at]!, joints[at - 1]!)).toBeLessThan(ARM + 0.1);
      expect(Math.min(...joints.map(([, y]) => y!))).toBeGreaterThan(-0.3);
    }
  });

  it('no tiro, a arma está onde o desenho a espera, e aponta para a mosca', () => {
    for (const figure of FIGURE_IDS) for (const at of SHOTS[task]) {
      const muzzle = muzzleAt(task, at, figure);
      expect(apart(muzzle, muzzleOf(task)), figure).toBeLessThan(0.7);
      const way = apply(solve(task, at, 'healthy', figure, 0).weapon!.turn, [0, 0, 1]);
      const far = (BULL_AT[2] - muzzle[2]) / way[2];
      expect(apart(add(muzzle, way.map((v) => v * far) as Vec3), BULL_AT), figure).toBeLessThan(1);
    }
  });

  it('no coice, o clarão acompanha o cano', () => {
    const [first] = SHOTS[task];
    for (let t = first!; t < first! + 0.02; t += 0.002) {
      expect(apart(muzzleAt(task, t, 'male-slim'), muzzleOf(task, kickAt(task, t) * KICK_OF[task]))).toBeLessThan(0.8);
    }
  });

  it('no modo de imagens, há uma foto do coice de cada tiro, e a arma cabe na foto', () => {
    for (const at of SHOTS[task]) {
      const index = frameAt(task, at + 0.01);
      expect(kickAt(task, frameTime(task, index))).toBeGreaterThan(0.8);
      expect(kickAt(task, frameTime(task, index - 1))).toBe(0);
    }
    for (const figure of FIGURE_IDS) for (let i = 0; i < CLIPS[task].length; i++) {
      const { weapon, body, arrow } = solve(task, frameTime(task, i), 'healthy', figure);
      const tip = ({ at, turn }: NonNullable<typeof weapon>, long: number) => apply(body, add(at, apply(turn, [0, 0, long * REAL])))[0];
      expect(Math.abs(tip(weapon!, WEAPONS[LANE_WEAPON[task]].muzzle[0])), `${figure} ${i}`).toBeLessThan(FRAME_WIDTH / 2 - 0.5);
      if (arrow) expect(Math.abs(tip(arrow, ARROW_LENGTH)), `flecha ${figure} ${i}`).toBeLessThan(FRAME_WIDTH / 2 - 0.5);
    }
  });

  it('a arma é uma das do catálogo, e começa e termina baixa', () => {
    expect(Object.keys(WEAPONS)).toContain(WEAPON_IN[task]);
    expect([raisedAt(task, 0), raisedAt(task, 0.99)]).toEqual([0, 0]);
  });
});

describe('o arco', () => {
  it('a flecha é pega, encaixada, puxada e some no tiro, três vezes por rodada', () => {
    let shots = 0;
    let before = drawAt(0);
    for (let t = 0; t < 1; t += 0.002) {
      const now = drawAt(t);
      if (now.draw > 0.1) expect([now.arrow, now.nocked]).toEqual([true, 1]);
      if (before.arrow && !now.arrow) { shots++; expect(before.draw).toBe(1); }
      before = now;
    }
    expect(shots).toBe(3);
  });

  it('a mão não dá saltos, e a corda estica', () => {
    const at = (t: number) => solve('bow', t, 'healthy', 'male-slim', 0);
    for (let t = 0; t < 0.998; t += 0.002) expect(apart(at(t).joints[RIGHT]!, at(t + 0.002).joints[RIGHT]!), `${t}`).toBeLessThan(1.6);
    const bend = (t: number) => { const { high, low, at: middle } = at(t).cord!; return apart(high, middle) + apart(low, middle) - apart(high, low); };
    expect(bend(0)).toBeLessThan(0.01);
    expect(bend(SHOTS.bow[0]! - 0.005)).toBeGreaterThan(1);
  });
});
