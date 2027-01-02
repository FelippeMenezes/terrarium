import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { STATION, WATER_POSTS } from '../../sim/furniture/index.ts';
import { CHARACTER_SCALE, VALVE_RELEASE, valvePull, VALVE_SWEEP } from '../residents/characters.ts';
import { FIGURE_IDS, solve } from '../residents/poses/index.ts';
import { workYaw } from '../residents/work.ts';
import { turnValves, valvesOf, valveTurn, type Worker } from './valves.ts';

const layout = new Layout(readPlan(['i|ww']));
const room = layout.rooms.find(({ activity }) => activity === 'water')!;
const workerAt = (id: number, index: number): Worker => {
  const spot = layout.workSpots(room).filter(({ kind }) => kind === 'valve')[index]!;
  return { id, spot: 'valve', state: 'doing', targetX: room.left + room.width / 2 + spot.x, targetFloor: 0 };
};

describe('registros de água', () => {
  it('há um por módulo, e cada um só gira com quem está nele', () => {
    const valves = valvesOf(layout);
    expect(valves).toHaveLength(2);
    expect(turnValves(valves, [], 0)).toBe(false);
    for (let now = 0; now < 1000; now += 16) expect(turnValves(valves, [workerAt(1, 1)], now)).toBe(true);
    expect(valves[0]!.angle).toBe(0);
    expect(valves[1]!.angle).not.toBe(0);
  });

  it('abre e depois fecha tudo de novo, sem nenhum salto', () => {
    let last = valveTurn(3, 0);
    let highest = 0;
    for (let now = 0; now < 24000; now += 16) {
      const turn = valveTurn(3, now);
      expect(Math.abs(turn.angle - last.angle)).toBeLessThan(0.05);
      highest = Math.max(highest, Math.abs(turn.angle));
      last = turn;
    }
    expect(highest).toBeCloseTo(VALVE_SWEEP * 4, 1);
    expect(valveTurn(3, 24000).angle).toBeCloseTo(valveTurn(3, 0).angle, 5);
  });

  it('gira pelo lado direito: a mão desce, e o volante vai no sentido do relógio', () => {
    expect(WATER_POSTS.valve.x).toBeGreaterThan(0);
    expect(workYaw({ spot: 'valve', state: 'doing', stool: null, romance: null, seated: 0, targetX: 0, moduleAt: 0, elapsed: 0 })).toBeLessThan(0);
    expect(valveTurn(0, 300).angle).toBeLessThan(valveTurn(0, 0).angle);
  });

  it('quem chega continua de onde o outro parou', () => {
    const valves = valvesOf(layout);
    for (let now = 0; now < 2000; now += 16) turnValves(valves, [workerAt(1, 0)], now);
    const { angle } = valves[0]!;
    turnValves(valves, [], 2016);
    turnValves(valves, [workerAt(2, 0)], 2032);
    expect(valves[0]!.angle).toBeCloseTo(angle, 5);
  });

  it('enquanto puxa, a mão gira junto com o aro, sem escorregar', () => {
    const ahead = Math.abs(WATER_POSTS.valve.x) / CHARACTER_SCALE;
    const height = STATION.valve.height / CHARACTER_SCALE;
    for (const figure of FIGURE_IDS) {
      const at = (t: number) => {
        const { joints } = solve('valve', t, 'healthy', figure, 0);
        const [, y, z] = joints[5]!;
        return { angle: Math.atan2(y - height, ahead - z), radius: Math.hypot(y - height, ahead - z) };
      };
      const start = at(0);
      for (let t = 0; t < VALVE_RELEASE; t += 0.05) {
        const hand = at(t);
        expect(start.angle - hand.angle, `${figure} ${t}`).toBeCloseTo(VALVE_SWEEP * valvePull(t), 1);
        expect(hand.radius, `${figure} ${t}`).toBeCloseTo(start.radius, 0);
      }
    }
  });
});
