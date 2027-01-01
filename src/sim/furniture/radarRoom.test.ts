import { describe, expect, it } from 'vitest';
import { DOOR_HALF, innerHalf, ROOM_INNER } from '../../game/scenery/rooms.ts';
import { BACK_WALL, DOOR_DEPTH, FREE_DEPTH } from '../aquarium/map.ts';
import { isUnique, obstaclesOf, RADAR, sizesOf, WATER, workSpotsOf } from './index.ts';

describe('Sala de localização', () => {
  const { screen, desk, dominoes, dice, antenna, compass, trackers, globe, phone, chart } = RADAR;
  const half = innerHalf(2);
  /** O que fica no chão: meia largura e meia fundura. */
  const things = [
    { name: 'mesa de comando', ...desk, wide: desk.halfWidth, deep: desk.halfLong },
    { name: 'antena', x: antenna.x, depth: antenna.depth, wide: antenna.dish.radius, deep: antenna.dish.radius },
    { name: 'mapa de papel', ...chart, wide: chart.halfWidth, deep: chart.fold },
    { name: 'globo', ...globe, wide: globe.radius + 6, deep: globe.radius },
  ];

  it('só existe no tamanho médio, é única e não tem trabalho nem obstáculo', () => {
    expect(sizesOf('radar')).toEqual([2]);
    expect(isUnique('radar')).toBe(true);
    expect(workSpotsOf('radar', 2)).toEqual([]);
    expect(obstaclesOf('radar', 2)).toEqual([]);
  });

  it('tudo o que está no chão cabe na sala, atrás de onde se caminha', () => {
    for (const { name, x, depth, wide, deep } of things) {
      expect(Math.abs(x) + wide, name).toBeLessThan(half);
      expect(depth + deep, name).toBeLessThanOrEqual(BACK_WALL);
      // 15: metade do corpo de um Red
      expect(depth - deep, name).toBeGreaterThanOrEqual(FREE_DEPTH.radar! + 15);
    }
  });

  it('nenhum objeto do chão encosta em outro', () => {
    things.forEach((a, i) => things.slice(i + 1).forEach((b) => {
      const apart = Math.max(Math.abs(a.x - b.x) - a.wide - b.wide, Math.abs(a.depth - b.depth) - a.deep - b.deep);
      expect(apart, `${a.name} e ${b.name}`).toBeGreaterThan(0);
    }));
  });

  it('o que está na parede fica abaixo do cano de água, sem se encostar', () => {
    const pipe = ROOM_INNER.height - WATER.drop - WATER.joint;
    const onWall = [
      { ...phone, wide: phone.halfWidth, top: phone.y + phone.halfTall },
      { ...screen, wide: screen.halfWidth, top: screen.y + screen.halfTall },
    ].sort((a, b) => a.x - b.x);
    for (const { top } of onWall) expect(top).toBeLessThan(pipe);
    onWall.slice(1).forEach((one, i) => expect(one.x - one.wide).toBeGreaterThan(onWall[i]!.x + onWall[i]!.wide));
  });

  it('nas paredes laterais, a bússola fica no meio, entre a porta e o fundo, e os rastreadores, mais perto da porta', () => {
    // 4: o batente
    const door = DOOR_DEPTH + DOOR_HALF + 4;
    const [high, low] = trackers.y as [number, number];
    expect(compass.depth).toBe((door + BACK_WALL) / 2);
    expect(trackers.depth).toBeLessThan(compass.depth);
    expect(trackers.depth - trackers.radius).toBeGreaterThan(door + 20);
    expect(compass.y).toBe(ROOM_INNER.height / 2);
    expect((high + low) / 2).toBe(ROOM_INNER.height / 2);
    expect(high - low).toBeGreaterThan(trackers.radius * 2);
  });

  it('o smartphone fica pendurado na linha do tablet, fora do chão, no meio do espaço entre a antena e a tela', () => {
    expect(Math.abs(phone.y + phone.halfTall - screen.y - screen.halfTall)).toBeLessThan(1);
    // 7: os percevejos embaixo dele
    expect(phone.y - phone.halfTall - 7).toBeGreaterThan(0);
    const [from, to] = [antenna.x + antenna.dish.radius, screen.x - screen.halfWidth];
    expect(Math.abs(phone.x - (from + to) / 2)).toBeLessThan(1);
    // 16: o fio ao lado dele
    expect(phone.x + phone.halfWidth + 16).toBeLessThan(to);
  });

  it('os dados enchem o vão entre os dominós e não atravessam o controle', () => {
    const wide = ((dice.columns - 1) / 2) * dice.pitch + dice.half;
    const gap = dominoes.apart - dominoes.halfWidth;
    expect(dice.pitch).toBeGreaterThan(dice.half * 2);
    expect(wide).toBeLessThan(gap);
    expect(gap - wide).toBeLessThan(dice.half);
    // Cada dado é do tamanho de meia pedra
    expect(dice.half).toBe(dominoes.halfWidth);
    expect(dice.rows * dice.half * 2).toBe(dominoes.height);
    // O lado de baixo do controle, na linha da frente das pedras e dos dados, onde ele é mais baixo. 5: metade da grossura dele
    const under = desk.height - 5 / Math.cos(desk.tilt) - Math.tan(desk.tilt) * dominoes.halfDepth;
    expect(dice.rows * dice.half * 2).toBeLessThan(under);
  });

  it('o mapa de papel se apoia na parede, à direita da tela, sem atravessá-la', () => {
    // 1,5: o papel
    const top = chart.depth + Math.sin(chart.lean) * chart.height + Math.cos(chart.lean) * chart.fold + 1.5;
    expect(top).toBeLessThanOrEqual(BACK_WALL);
    expect(BACK_WALL - top).toBeLessThan(2);
    // 21: os fios que fazem a curva ao lado da tela
    expect(chart.x - chart.halfWidth).toBeGreaterThan(screen.x + screen.halfWidth + 21);
    expect(chart.height).toBeLessThan(ROOM_INNER.height - WATER.drop - WATER.joint);
  });

  it('a mesa de comando fica embaixo da tela, apoiada nas pedras de dominó', () => {
    expect(desk.x).toBe(screen.x);
    expect(desk.height + Math.sin(desk.tilt) * desk.halfLong).toBeLessThan(screen.y - screen.halfTall);
    expect(dominoes.apart + dominoes.halfWidth).toBeLessThan(desk.halfWidth);
    expect(Math.abs(desk.height - dominoes.height)).toBeLessThan(8);
  });
});
