import { describe, expect, it } from 'vitest';
import { innerHalf, ROOM_INNER } from '../../game/scenery/rooms.ts';
import { BACK_WALL, FREE_DEPTH } from '../aquarium/map.ts';
import { ATELIER, ATELIER_POSTS, ATELIER_TASKS, COSTUMES, obstaclesOf, onDrafting, sizesOf, WATER, workSpotsOf } from './index.ts';

describe('Ateliê', () => {
  const { tin, scissors, tomato, machine, wheel, drafting, drawing, anvil, pad, costumes, costume, spools, sketch, buttons, zipper } = ATELIER;
  /** 15: metade do corpo de um Red. */
  const BODY = 15;
  /** O que fica no chão: meia largura e meia fundura. */
  const things = [
    { name: 'lata', ...tin, wide: tin.radius, deep: tin.radius },
    { name: 'máquina', ...machine, wide: machine.halfWidth, deep: machine.halfDepth },
    { name: 'mesa de desenho', x: drafting.x, depth: drafting.feet.depth, wide: drafting.halfWidth, deep: drafting.feet.half },
    { name: 'bigorna', ...anvil, wide: anvil.radius, deep: anvil.radius },
    { name: 'placa', ...pad, wide: pad.radius, deep: 10 },
    ...COSTUMES.map((name) => ({ name, ...costumes[name], wide: costume.halfWidth, deep: costume.halfDepth })),
  ];

  it('só existe no tamanho grande, com seis postos diferentes e nenhum obstáculo', () => {
    expect(sizesOf('atelier')).toEqual([3]);
    expect(workSpotsOf('atelier', 3).map(({ kind }) => kind)).toEqual([...ATELIER_TASKS]);
    expect(new Set(ATELIER_TASKS).size).toBe(6);
    expect(obstaclesOf('atelier', 3)).toEqual([]);
  });

  it('tudo o que está no chão cabe na sala, atrás de onde se caminha', () => {
    for (const { name, x, depth, wide, deep } of things) {
      expect(Math.abs(x) + wide, name).toBeLessThan(innerHalf(3));
      expect(depth + deep, name).toBeLessThanOrEqual(BACK_WALL);
      expect(depth - deep, name).toBeGreaterThanOrEqual(FREE_DEPTH.atelier! + 10);
    }
  });

  it('nenhum objeto do chão encosta em outro', () => {
    things.forEach((a, i) => things.slice(i + 1).forEach((b) => {
      const apart = Math.max(Math.abs(a.x - b.x) - a.wide - b.wide, Math.abs(a.depth - b.depth) - a.deep - b.deep);
      expect(apart, `${a.name} e ${b.name}`).toBeGreaterThanOrEqual(0);
    }));
  });

  it('retalhos e linhas ficam fora do caminho, longe de quem trabalha e dos objetos', () => {
    const { scraps, threads } = ATELIER;
    const litter = [
      ...scraps.map(({ halfWidth, halfDepth, ...one }) => ({ ...one, along: halfWidth, aside: halfDepth })),
      ...threads.map(({ half, wave, ...one }) => ({ ...one, along: half, aside: wave + 1.5 })),
    ];
    litter.forEach(({ x, depth, turn, along, aside }, i) => {
      const [c, s] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
      const [wide, deep] = [along * c + aside * s, along * s + aside * c];
      expect(depth - deep, `${i}`).toBeGreaterThan(FREE_DEPTH.atelier!);
      expect(depth + deep, `${i}`).toBeLessThan(BACK_WALL);
      expect(Math.abs(x) + wide, `${i}`).toBeLessThan(innerHalf(3));
      const apart = (at: { x: number; depth: number }, w = 0, d = 0) => Math.max(Math.abs(x - at.x) - wide - w, Math.abs(depth - at.depth) - deep - d);
      for (const [task, post] of Object.entries(ATELIER_POSTS)) expect(apart(post), `${i} e ${task}`).toBeGreaterThan(BODY);
      for (const thing of things) expect(apart(thing, thing.wide, thing.deep), `${i} e ${thing.name}`).toBeGreaterThan(0);
    });
  });

  it('quem trabalha não atravessa objeto nenhum', () => {
    for (const [task, post] of Object.entries(ATELIER_POSTS)) for (const { name, x, depth, wide, deep } of things) {
      // A lata é redonda, e quem corta fica ao lado da curva dela
      const apart = name === 'lata' ? Math.hypot(post.x - x, post.depth - depth) - wide
        : Math.max(Math.abs(post.x - x) - wide, Math.abs(post.depth - depth) - deep);
      expect(apart, `${task} e ${name}`).toBeGreaterThanOrEqual(BODY);
    }
  });

  it('a tesoura e o tomate ficam em cima da lata, e o volante, encostado na máquina', () => {
    for (const [thing, room] of [[scissors, 0], [tomato, tomato.radius]] as const) {
      expect(Math.hypot(thing.x - tin.x, thing.depth - tin.depth) + room).toBeLessThanOrEqual(tin.radius);
    }
    // Aberta, a ponta de baixo não entra na lata
    expect(scissors.y - Math.sin(scissors.gape) * scissors.blade).toBeGreaterThan(tin.height);
    expect(wheel.x - wheel.halfThick).toBeGreaterThanOrEqual(machine.halfWidth - 1);
  });

  it('a folha da mesa de desenho fica entre os pés dela, e o desenho, dentro da folha', () => {
    for (const up of [-1, 1]) {
      const edge = onDrafting(0, up * drafting.halfLong);
      expect(Math.abs(edge.depth - drafting.feet.depth)).toBeLessThan(drafting.feet.half);
      expect(edge.y).toBeGreaterThan(20);
    }
    for (const [across, up] of drawing.outline) {
      expect(Math.abs(drawing.across + across)).toBeLessThan(drafting.halfWidth - 4);
      expect(Math.abs(drawing.up + up)).toBeLessThan(drafting.halfLong - 4);
    }
    expect(drawing.outline.at(-1)).toEqual(drawing.outline[0]);
  });

  it('o que está na parede fica abaixo do cano de água, sem se encostar', () => {
    const onWall = [
      { ...spools, wide: spools.gap * 2.5, top: Math.max(...spools.y) + spools.height / 2 },
      { ...sketch, wide: sketch.halfWidth, top: sketch.y + sketch.halfTall },
      { ...buttons, wide: buttons.gap * 1.5 + buttons.radius, top: buttons.y + buttons.radius },
      { ...zipper, wide: zipper.half, top: zipper.y + 22 },
    ];
    for (const { top } of onWall) expect(top).toBeLessThan(ROOM_INNER.height - WATER.drop - WATER.joint);
    onWall.slice(1).forEach((one, i) => expect(one.x - one.wide).toBeGreaterThan(onWall[i]!.x + onWall[i]!.wide));
  });
});
