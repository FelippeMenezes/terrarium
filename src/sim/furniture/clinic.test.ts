import { describe, expect, it } from 'vitest';
import { DOOR_HALF, ROOM_INNER } from '../../game/scenery/rooms.ts';
import { BACK_WALL, DOOR_DEPTH, FREE_DEPTH, MODULE_WIDTH, WALL_WIDTH } from '../aquarium/map.ts';
import { BLISTERS, blisterReach, CLINIC, CLINIC_PATHS, CLINIC_SHORTCUTS, hasDesk, type Modules, obstaclesOf, pathLength, PILLS_ON_FLOOR, pointAlong, sizesOf, STORAGE, WATER, workSpotsOf } from './index.ts';

describe('Ambiente clínico', () => {
  const { gurney, jars, torch, drip, skeleton, watch } = CLINIC;
  const half = MODULE_WIDTH / 2 - WALL_WIDTH;
  /** O que fica no chão: meia largura e meia fundura. */
  const things = [
    { name: 'maca', ...gurney, wide: gurney.halfLength, deep: gurney.halfDepth + 3 },
    // A tampa que segura o cotonete dos soros
    { name: 'soros', ...drip, wide: drip.reach, deep: drip.foot },
    { name: 'esqueleto', ...skeleton, wide: skeleton.base.radius, deep: skeleton.base.radius },
    ...jars.map((jar, i) => ({ name: `frasco ${i}`, ...jar, wide: jar.radius, deep: jar.radius })),
  ];

  const allPaths = [...Object.values(CLINIC_PATHS), ...Object.values(CLINIC_SHORTCUTS)];

  it('existe nos três tamanhos', () => {
    expect(sizesOf('clinic')).toEqual([1, 2, 3]);
  });

  it('a maca fica junto do vidro, sem fechar a porta, e os Reds a contornam pela frente', () => {
    const front = gurney.depth - gurney.halfDepth - 3;
    expect(front).toBeGreaterThan(DOOR_DEPTH + DOOR_HALF);
    expect(front - DOOR_DEPTH - DOOR_HALF).toBeLessThan(3);
    expect([1, 2, 3].map((modules) => obstaclesOf('clinic', modules as Modules).length)).toEqual([2, 4, 6]);
    const [bed] = obstaclesOf('clinic', 1);
    expect(bed!.freeDepth).toBeGreaterThan(DOOR_DEPTH);
    expect(front - bed!.freeDepth).toBeGreaterThanOrEqual(15);
    // Os soros ficam na ponta direita, alinhados com a frente da maca, e também são contornados
    expect(drip.x - drip.reach).toBeGreaterThan(gurney.x + gurney.halfLength);
    expect(drip.depth - drip.foot).toBeCloseTo(front);
    expect(drip.x + drip.reach + 15).toBeLessThanOrEqual(bed!.x + bed!.halfWidth + 0.01);
  });

  it('as cápsulas ficam embaixo da maca, na beirada da frente e entre as rodas', () => {
    for (const { x, depth } of PILLS_ON_FLOOR) {
      expect(Math.abs(x - gurney.x)).toBeLessThan(36 - gurney.wheel - 9);
      expect(depth).toBeGreaterThan(gurney.depth - gurney.halfDepth);
      expect(depth).toBeLessThan(gurney.depth);
    }
    expect(PILLS_ON_FLOOR[1]!.x - PILLS_ON_FLOOR[0]!.x).toBeGreaterThan(18);
  });

  it('tudo cabe na sala, atrás de onde se caminha', () => {
    for (const { name, x, depth, wide, deep } of things) {
      expect(Math.abs(x) + wide, name).toBeLessThan(half);
      expect(depth + deep, name).toBeLessThan(BACK_WALL);
      if (name !== 'maca' && name !== 'soros') expect(depth - deep, name).toBeGreaterThan(FREE_DEPTH.clinic! + 15);
    }
  });

  it('nenhum objeto do chão encosta em outro', () => {
    things.forEach((a, i) => things.slice(i + 1).forEach((b) => {
      // Os frascos são redondos, e ficam na diagonal
      if (jars.some(({ x }) => x === a.x) && jars.some(({ x }) => x === b.x)) {
        expect(Math.hypot(a.x - b.x, a.depth - b.depth) - a.wide - b.wide).toBeGreaterThan(0.5);
        return;
      }
      const apart = Math.max(Math.abs(a.x - b.x) - a.wide - b.wide, Math.abs(a.depth - b.depth) - a.deep - b.deep);
      expect(apart, `${a.name} e ${b.name}`).toBeGreaterThan(0);
    }));
  });

  it('o relógio, na parede, fica abaixo do cano de água', () => {
    const pipe = ROOM_INNER.height - WATER.drop - WATER.joint;
    expect(watch.y + watch.strap).toBeLessThan(pipe);
  });

  it('a lanterna pende do teto, à esquerda, aponta para a direita e para a maca, e não encosta em quem passa', () => {
    const { head, tail, radius, links } = torch;
    expect(head.y).toBeLessThan(tail.y);
    expect(head.x).toBeGreaterThan(tail.x);
    expect(Math.abs(head.x - gurney.x)).toBeLessThan(gurney.halfLength);
    expect(Math.abs(head.depth - gurney.depth)).toBeLessThan(gurney.halfDepth);
    expect(head.y - radius).toBeGreaterThan(gurney.deck + gurney.mattress + 20);
    expect(head.depth - radius).toBeGreaterThan(obstaclesOf('clinic', 1)[0]!.freeDepth + 15);
    expect(tail.x - radius).toBeGreaterThan(-half);
    expect(links.at(-1)!.y).toBeCloseTo(ROOM_INNER.height, -0.5);
  });

  it('as cartelas ficam no chão, apoiadas na parede, sem encostar em nada, e cada uma tem comprimidos usados e inteiros', () => {
    expect(BLISTERS).toHaveLength(3);
    const placed = BLISTERS.map((one) => ({ x: one.x, ...blisterReach(one) }));
    placed.forEach((a, i) => {
      expect(Math.abs(a.x) + a.wide).toBeLessThan(half);
      for (const b of placed.slice(i + 1)) expect(Math.abs(a.x - b.x) - a.wide - b.wide).toBeGreaterThan(0);
      // 4: a espessura, com a embalagem. Ninguém pisa nelas
      expect(BACK_WALL - a.foot - 4 - Math.max(...allPaths.flat().map(({ depth }) => depth))).toBeGreaterThan(15);
      for (const thing of things) {
        const gap = Math.max(Math.abs(a.x - thing.x) - a.wide - thing.wide, BACK_WALL - a.foot - 4 - thing.depth - thing.deep);
        expect(gap, thing.name).toBeGreaterThan(0);
      }
      // Ou aparece por cima da maca, ou está fora de trás dela
      const above = 2 * a.tall - gurney.deck - gurney.mattress;
      expect(above > 25 || a.x - a.wide > gurney.x + gurney.halfLength).toBe(true);
    });
    for (const { halfWidth, halfTall, tablet, tablets } of BLISTERS) {
      expect(new Set(tablets.map(({ used }) => used)).size).toBe(2);
      for (const { x, y } of tablets) {
        expect(Math.abs(x) + tablet).toBeLessThan(halfWidth);
        expect(Math.abs(y) + tablet).toBeLessThan(halfTall);
      }
    }
  });

  it('em cada módulo há um lugar nas cartelas, um no relógio e um à mesa', () => {
    for (const modules of [1, 2, 3] as Modules[]) {
      expect(workSpotsOf('clinic', modules).map(({ kind }) => kind))
        .toEqual(Array.from({ length: modules }, () => ['blisters', 'watch', 'desk']).flat());
    }
  });

  it('o esqueleto não esconde o relógio, e cabe entre ele e o primeiro frasco', () => {
    expect(skeleton.x - 14).toBeGreaterThan(watch.x + watch.halfWidth);
    expect(skeleton.x + 14).toBeLessThan(jars[0]!.x - jars[0]!.radius);
  });

  it('a mesa e a cadeira do depósito cabem diante dos remédios, e nenhum caminho encosta em nada', () => {
    expect(hasDesk('clinic')).toBe(true);
    const { chair, desk } = STORAGE;
    // As quatro quinas da cadeira, giradas, contra os frascos redondos
    for (const side of [-15, 15]) for (const back of [-14, 14]) for (const jar of jars) {
      const [cos, sin] = [Math.cos(chair.turn), Math.sin(chair.turn)];
      const corner = { x: chair.x + side * cos + back * sin, depth: chair.depth - side * sin + back * cos };
      expect(Math.hypot(corner.x - jar.x, corner.depth - jar.depth)).toBeGreaterThan(jar.radius);
    }
    expect(desk.x - desk.halfWidth - drip.x - drip.reach).toBeGreaterThan(2 * 15);
    for (const path of allPaths) for (let at = 0; at <= pathLength(path); at += 2) {
      const { x, depth } = pointAlong(path, at);
      for (const thing of things) {
        const gap = Math.hypot(Math.max(0, Math.abs(thing.x - x) - thing.wide), Math.max(0, Math.abs(thing.depth - depth) - thing.deep));
        expect(gap, `${thing.name} em ${x.toFixed()}, ${depth.toFixed()}`).toBeGreaterThan(14);
      }
    }
  });
});
