import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { BACK_WALL } from '../../sim/aquarium/map.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { FACTORY, FACTORY_POSTS } from '../../sim/furniture/index.ts';
import { innerHalf, ROOM_INNER } from '../scenery/rooms.ts';
import { dodgeAt, FLIGHT_TOP, flightAt, factoryUnitsOf, moveFactory, spinAt } from './factoryMachines.ts';
import { FactoryShapes, MOTORS, poseWeights, robotHead } from './factoryShapes.ts';

const INNER = innerHalf(3);
const unitOf = () => factoryUnitsOf(new Layout(readPlan(['i|fff'])))[0]!;
const visitor = (unit: ReturnType<typeof unitOf>, spot: 'spar' | 'fly', elapsed: number) => (
  { spot, state: 'doing' as const, targetX: unit.x + FACTORY_POSTS[spot].x, targetFloor: unit.floor, elapsed });

describe('o robô e o drone da fábrica de armas', () => {
  it('nenhum dos dois atravessa parede, piso ou teto, em pose ou altura nenhuma', () => {
    const { numbers, robot, drone, indices } = new FactoryShapes();
    const corners = ({ first, count }: typeof robot) => [...new Set(indices.slice(first, first + count))];
    for (const vertex of corners(robot)) for (const pose of [0, 1, 2]) {
      const [x, y, depth] = numbers.slice(vertex * 9 + pose * 3, vertex * 9 + pose * 3 + 3) as [number, number, number];
      expect(FACTORY.robot.x + x).toBeGreaterThan(-INNER);
      expect(y).toBeGreaterThan(-0.1);
      expect(y).toBeLessThan(FACTORY.robot.height + 2);
      expect(FACTORY.robot.depth + depth).toBeLessThan(BACK_WALL);
    }
    for (const vertex of corners(drone)) expect(numbers[vertex * 9 + 1]).toBeGreaterThan(-0.1);
    expect(FLIGHT_TOP + MOTORS[0]![1]).toBeLessThan(ROOM_INNER.height - 10);
    // Passa bem acima da cabeça de um Red
    expect(FLIGHT_TOP).toBeGreaterThan(FACTORY.robot.height * 1.4);
  });

  it('o robô, de frente para o vidro, abaixa a cabeça para longe de quem dá o soco e volta; os pesos das poses somam sempre 1', () => {
    const [up, down] = [robotHead(1), robotHead(2)];
    expect(up.y - down.y).toBeGreaterThan(15);
    expect(up.depth).toBeLessThan(FACTORY.robot.depth);
    expect(FACTORY_POSTS.spar.x).toBeGreaterThan(FACTORY.robot.x);
    expect(down.x).toBeLessThan(up.x - 8);
    for (let t = 0; t <= 1; t += 0.02) expect(poseWeights(dodgeAt(t)).reduce((sum, one) => sum + one)).toBeCloseTo(1, 6);
    expect([dodgeAt(0), dodgeAt(1)]).toEqual([0, 0]);
  });

  it('o drone só sai do chão com as hélices ligadas, e termina pousado', () => {
    for (let t = 0; t <= 1; t += 0.01) if (flightAt(t) > 0) expect(spinAt(t)).toBe(1);
    expect([flightAt(0), flightAt(1), spinAt(1)]).toEqual([0, 0, 0]);
    expect(Math.max(...Array.from({ length: 100 }, (_, i) => flightAt(i / 100)))).toBeCloseTo(FLIGHT_TOP, -1);
  });

  it('segue o relógio de quem o usa; e, se ele vai embora no meio, o drone pousa e o robô baixa a guarda sozinhos', () => {
    const unit = unitOf();
    const [frame, turn] = [1000 / 60, 5];
    let highest = 0;
    // Passa dos 5 segundos: com a sala cheia, ele repete o gesto até a hora da troca
    for (let now = 0; now < 7.5; now += 1 / 60) {
      moveFactory([unit], [visitor(unit, 'fly', now)], frame, turn);
      expect(Math.abs(unit.height - flightAt((now / turn) % 1))).toBeLessThan(6);
      highest = Math.max(highest, unit.height);
    }
    expect(highest).toBeGreaterThan(FLIGHT_TOP - 6);
    expect(unit.height).toBeGreaterThan(FLIGHT_TOP / 2);
    for (let now = 0; now < 2.7; now += 1 / 60) moveFactory([unit], [visitor(unit, 'spar', now)], frame, turn);
    expect(unit.dodge).toBeGreaterThan(1.5);
    for (let i = 0; i < 180; i++) moveFactory([unit], [], frame, turn);
    expect(unit).toMatchObject({ dodge: 0, height: 0, spin: 0 });
    expect(moveFactory([unit], [], frame, turn)).toBe(false);
  });
});
