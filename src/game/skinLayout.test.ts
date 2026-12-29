import { describe, expect, it } from 'vitest';
import { CHARTS, type Region, SKIN_WIDTH, skinPoint } from './skinLayout.ts';

const REGIONS = Object.keys(CHARTS) as Region[];

describe('molde das skins', () => {
  it('as partes não se sobrepõem na imagem e cabem nela', () => {
    const spans = REGIONS.map((region) => [CHARTS[region].x, CHARTS[region].x + CHARTS[region].width * 2] as const)
      .sort(([a], [b]) => a - b);
    spans.forEach(([from, to], i) => {
      expect(from).toBeGreaterThanOrEqual(spans[i - 1]?.[1] ?? 0);
      expect(to).toBeLessThanOrEqual(SKIN_WIDTH);
    });
  });

  it('nenhum ponto sai da sua parte, por mais longe que esteja no corpo', () => {
    for (const region of REGIONS) {
      const { x, width } = CHARTS[region];
      for (const back of [false, true]) {
        for (const around of [-9, -1, 0, 1, 9]) {
          const [u, v] = skinPoint(region, back, around, 99);
          expect(u * SKIN_WIDTH).toBeGreaterThan(x + (back ? width : 0));
          expect(u * SKIN_WIDTH).toBeLessThan(x + width * (back ? 2 : 1));
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});
