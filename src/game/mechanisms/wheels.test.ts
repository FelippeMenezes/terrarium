import { someone } from '../../sim/world/testHelpers.ts';
import { describe, expect, it } from 'vitest';
import { Layout } from '../../sim/aquarium/layout.ts';
import { readPlan } from '../../sim/aquarium/readPlan.ts';
import { GEARS, WHEEL, WHEEL_DEPTH } from '../../sim/furniture/index.ts';
import { RUN_SPEED } from '../../sim/world/settings.ts';
import { Machinery, type Operator } from './Machinery.ts';
import { gearOutline, pinionAngle, type Wheel, wheelSide, wheelStep } from './wheels.ts';

const machinery = () => new Machinery(new Layout(readPlan(['i|g'])), { open: 0, previousOpen: 0 });
const runnerIn = ({ x, floor }: Wheel, id: number): Operator =>
  ({ id, spot: 'wheel', romance: null, look: someone.look, state: 'doing', targetX: x, moduleAt: 0, targetFloor: floor, remaining: 30, elapsed: 0, energy: 100 });
const spin = (machines: Machinery, seconds: number, runners: Operator[]) => {
  for (let i = 0; i < seconds * 60; i++) machines.update(1000 / 60, runners, (i * 1000) / 60, 0);
};

describe('rodas de hamster', () => {
  it('a roda acompanha os pés de quem corre, para o lado certo', () => {
    for (const id of [1, 2]) {
      const machines = machinery();
      const [used, empty] = machines.wheels;
      spin(machines, 3, [runnerIn(used!, id)]);
      // Embaixo do eixo, a velocidade do arame é giro x raio, e vai para trás de quem corre.
      expect(used!.speed * WHEEL.radius).toBeCloseTo(-wheelSide({ id }) * RUN_SPEED, 0);
      expect(empty!.angle).toBe(0);
    }
  });

  it('com um exausto, gira 20% mais devagar', () => {
    const machines = machinery();
    const [used] = machines.wheels;
    spin(machines, 3, [{ ...runnerIn(used!, 1), energy: 10 }]);
    expect(Math.abs(used!.speed) * WHEEL.radius).toBeCloseTo(RUN_SPEED * 0.8, 0);
  });

  it('quem ainda está a caminho não a faz girar', () => {
    const machines = machinery();
    spin(machines, 1, [{ ...runnerIn(machines.wheels[0]!, 1), state: 'moving' }]);
    expect(machines.moving).toBe(false);
  });

  it('vazia, gira cada vez mais devagar até parar de vez', () => {
    const machines = machinery();
    spin(machines, 3, [runnerIn(machines.wheels[0]!, 1)]);
    spin(machines, 1, []);
    expect(machines.moving).toBe(true);
    spin(machines, 8, []);
    machines.update(16, [], 0, 0);
    expect(machines.moving).toBe(false);
  });

  it('os dentes das engrenagens se encaixam sem se atravessar, em qualquer giro', () => {
    expect(GEARS.gear.teeth % GEARS.pinion.teeth).toBe(0);
    const { gear, pinion } = GEARS;
    /** Raio da engrenagem em uma direção. */
    const reach = (shape: { radius: number; teeth: number }, angle: number) => {
      const step = (Math.PI * 2) / shape.teeth;
      const off = Math.abs(((angle % step) + step * 1.5) % step - step / 2);
      const radii = gearOutline(shape).map(([, radius]) => radius);
      return off < step * 0.13 ? Math.max(...radii) : off > step * 0.27 ? Math.min(...radii) : shape.radius;
    };
    for (let angle = 0; angle < 1; angle += 0.003) {
      // Na linha entre os dois eixos: para cima da creme, para baixo do pinhão
      const together = reach(gear, Math.PI / 2 - angle) + reach(pinion, -Math.PI / 2 - pinionAngle({ angle }));
      expect(together).toBeLessThanOrEqual(gear.radius + pinion.radius + 0.01);
    }
  });

  it('só quem está dentro da roda fica no alto do degrau', () => {
    expect(wheelStep(100)).toBe(0);
    expect(wheelStep(WHEEL_DEPTH)).toBe(WHEEL.step);
  });
});
