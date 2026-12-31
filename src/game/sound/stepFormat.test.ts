import { expect, it } from 'vitest';
import { SHOES, stepFile } from './stepFormat.ts';

it('todo calçado tem o som dele', () => {
  const files = Object.keys(import.meta.glob('/public/sounds/*.wav'));
  expect(SHOES.length).toBeGreaterThan(0);
  for (const shoe of SHOES) expect(files, shoe).toContain(`/public/${stepFile(shoe)}`);
});
