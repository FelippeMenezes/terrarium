import { describe, expect, it } from 'vitest';
import { innerHalf, ROOM_INNER } from '../../game/scenery/rooms.ts';
import { BACK_WALL, FREE_DEPTH } from '../aquarium/map.ts';
import { AIR, AIR_OUTLET, GYM, GYM_POSTS, GYM_TASKS, ledsOf, middlesOf, obstaclesOf, POWER, sizesOf, SPRINKLERS, WATER, workSpotsOf } from './index.ts';

describe('Academia', () => {
  const { bar, rack, tower, handle, weights, disc, poster, tub, bag, locks, dumbbells, marbles } = GYM;
  /** O que fica no chão: meia largura e meia fundura. */
  const things = [
    ...[-1, 1].map((side) => ({ name: `lápis ${side}`, x: rack.x + side * rack.apart, depth: rack.depth, wide: 11, deep: 11 })),
    { name: 'torre', x: tower.x, depth: tower.depth, wide: tower.apart + 5, deep: 13.5 },
    { name: 'pote', ...tub, wide: tub.radius, deep: tub.radius },
    ...locks.map((one, i) => ({ name: `cadeado ${i}`, ...one, wide: one.half, deep: one.half * 0.6 })),
    ...dumbbells.map((one, i) => ({ name: `halter ${i}`, ...one, wide: one.half + 2, deep: 10 })),
    ...marbles.map((one, i) => ({ name: `bolinha ${i}`, ...one, wide: one.radius, deep: one.radius })),
  ];

  it('existe nos três tamanhos, com os dois aparelhos da pequena repetidos em cada módulo e nenhum obstáculo', () => {
    expect(sizesOf('gym')).toEqual([1, 2, 3]);
    expect(GYM_TASKS).toHaveLength(2);
    for (const modules of [1, 2, 3] as const) {
      expect(workSpotsOf('gym', modules)).toEqual(middlesOf(modules).flatMap((middle) =>
        GYM_TASKS.map((kind) => ({ kind, x: middle + GYM_POSTS[kind].x, depth: GYM_POSTS[kind].depth }))));
      expect(obstaclesOf('gym', modules)).toEqual([]);
    }
  });

  it('o que é alto não encosta nos sprinklers, na saída de ar nem nas lâmpadas, em nenhum tamanho', () => {
    // O hashi deitado vai da torre até a roldana do pegador
    const [from, to] = [handle.x - 12, tower.x + tower.apart + 5];
    const tall = [
      { name: 'placa', x: rack.x, wide: rack.sign.halfWidth, depth: bar.depth, deep: 9, top: rack.height },
      { name: 'torre', x: (from + to) / 2, wide: (to - from) / 2, depth: tower.depth, deep: 13.5, top: tower.height },
    ];
    for (const modules of [1, 2, 3] as const) {
      const { at, depth } = SPRINKLERS[modules];
      const hanging = [
        ...at.map((x) => ({ x, depth, radius: WATER.sprinkler.ring, y: ROOM_INNER.height - WATER.sprinkler.height })),
        { x: AIR_OUTLET[modules], depth: AIR.middle, radius: AIR.main + 14, y: ROOM_INNER.height - 30 },
        ...ledsOf(modules).map((x) => ({ x, depth: POWER.led.depth, radius: POWER.led.radius, y: ROOM_INNER.height - POWER.led.height - 8 })),
      ];
      for (const middle of middlesOf(modules)) for (const one of tall) for (const other of hanging) {
        const apart = Math.max(Math.abs(middle + one.x - other.x) - one.wide - other.radius, Math.abs(one.depth - other.depth) - one.deep - other.radius, other.y - one.top);
        expect(apart, `${one.name}, ${modules} módulo(s), ${other.x}`).toBeGreaterThan(0);
      }
    }
  });

  it('tudo o que está no chão cabe na sala, atrás de onde se caminha', () => {
    for (const { name, x, depth, wide, deep } of things) {
      expect(Math.abs(x) + wide, name).toBeLessThan(innerHalf(1));
      expect(depth + deep, name).toBeLessThanOrEqual(BACK_WALL);
      expect(depth - deep, name).toBeGreaterThanOrEqual(FREE_DEPTH.gym! + 10);
    }
  });

  it('nenhum objeto do chão encosta em outro', () => {
    things.forEach((a, i) => things.slice(i + 1).forEach((b) => {
      const apart = Math.max(Math.abs(a.x - b.x) - a.wide - b.wide, Math.abs(a.depth - b.depth) - a.deep - b.deep);
      expect(apart, `${a.name} e ${b.name}`).toBeGreaterThanOrEqual(0);
    }));
  });

  it('quem treina não atravessa objeto nenhum, e as tampinhas não batem na rolha nem em quem está no puxador', () => {
    for (const [task, post] of Object.entries(GYM_POSTS)) for (const { name, x, depth, wide, deep } of things) {
      expect(Math.max(Math.abs(post.x - x) - wide, Math.abs(post.depth - depth) - deep), `${task} e ${name}`).toBeGreaterThanOrEqual(15);
    }
    expect(bar.x + bar.half).toBeLessThan(GYM_POSTS.pull.x - 30);
    expect(bar.x - bar.half).toBeGreaterThan(-innerHalf(1));
    expect(bag.depth - bag.radius).toBeGreaterThan(bar.depth + bar.cap.radius);
  });

  it('a barra passa diante dos lápis, com as tampinhas do lado de fora', () => {
    expect(rack.depth - bar.depth).toBeGreaterThanOrEqual(rack.radius + bar.radius);
    expect(Math.min(...bar.cap.at) - bar.cap.thick / 2).toBeGreaterThan(rack.apart + rack.radius);
    // Mesmo embaixo, as tampinhas não chegam ao chão
    expect(bar.low - bar.cap.radius).toBeGreaterThan(0);
  });

  it('os pesos erguidos não chegam à roldana, e o pegador pende dela', () => {
    const highest = weights.floor + weights.count * weights.height + handle.top - handle.low;
    expect(highest).toBeLessThan(tower.pulley - tower.reel);
    expect(handle.top).toBeLessThan(tower.pulley - tower.reel);
    expect(handle.x).toBeLessThan(tower.x - tower.apart - handle.half);
  });

  it('o que está na parede ou pendurado fica abaixo do cano de água', () => {
    const pipe = ROOM_INNER.height - WATER.drop - WATER.joint;
    for (const top of [disc.y + disc.radius, poster.y + poster.halfTall, bag.y + bag.height / 2]) expect(top).toBeLessThan(pipe);
    expect(poster.x - poster.halfWidth).toBeGreaterThan(disc.x + disc.radius);
  });
});
