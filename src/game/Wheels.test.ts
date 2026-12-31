import { describe, expect, it } from 'vitest';
import { GEARS, WHEEL, WHEEL_DEPTH } from '../sim/furniture';
import { Layout, readPlan } from '../sim/layout';
import { RUN_SPEED } from '../sim/World';
import { gearOutline, pinionAngle, wheelSide, wheelStep, Wheels } from './Wheels';

const wheels = () => new Wheels(new Layout(readPlan(['i|g'])));
const runnerIn = ({ x, floor }: Wheels['all'][number], id: number) =>
  ({ id, spot: 'wheel', state: 'doing', targetX: x, targetFloor: floor, remaining: 30, elapsed: 0 }) as const;
const spin = (all: Wheels, seconds: number, runners: ReturnType<typeof runnerIn>[]) => {
  for (let i = 0; i < seconds * 60; i++) all.update(1000 / 60, runners, (i * 1000) / 60);
};

describe('Wheels', () => {
  it('a roda acompanha os pés de quem corre, para o lado certo', () => {
    for (const id of [1, 2]) {
      const all = wheels();
      spin(all, 3, [runnerIn(all.all[0]!, id)]);
      // Embaixo do eixo, a velocidade do arame é giro x raio, e vai para trás de quem corre.
      expect(all.all[0]!.speed * WHEEL.radius).toBeCloseTo(-wheelSide({ id }) * RUN_SPEED, 0);
      expect(all.all[1]!.angle).toBe(0);
    }
  });

  it('vazia, gira cada vez mais devagar até parar de vez', () => {
    const all = wheels();
    spin(all, 3, [runnerIn(all.all[0]!, 1)]);
    spin(all, 1, []);
    expect(all.moving).toBe(true);
    spin(all, 8, []);
    all.update(16, [], 0);
    expect(all.moving).toBe(false);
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
