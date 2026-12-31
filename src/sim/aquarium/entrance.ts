import { allConnected, arrangements } from './randomPlan.ts';
import { Layout, type Placement } from './layout.ts';
import { FLOORS, MODULE_CELLS } from './map.ts';

// A sala por onde os Reds chegam: grande, no canto de baixo, à esquerda (pedido do dono).

/** Módulos dela. */
const MODULES = 3;
/** A primeira casa livre depois dela. */
const END = MODULES * MODULE_CELLS;

const shaftsOf = (plan: Placement[], floor: number): number[] =>
  plan.filter((piece) => piece.floor === floor && piece.kind === 'elevator').map(({ cell }) => cell).sort((a, b) => a - b);

/**
 * Põe a sala de entrada no lugar dos três primeiros módulos do andar de baixo. Se um elevador passar por ali, os
 * elevadores do trecho de baixo mudam de lugar, na mesma quantidade, e os módulos deslizam para o lado, na mesma ordem. O resto do aquário
 * não muda. Só apaga salas vazias.
 */
export function addEntrance(plan: Placement[]): Placement[] {
  const bottom = FLOORS - 1;
  const replaced = plan.filter(({ floor, kind }) => floor === bottom && kind !== 'elevator')
    .sort((a, b) => a.cell - b.cell).slice(0, MODULES);
  if (replaced.some(({ kind }) => kind !== 'idle')) throw new Error('No lugar da entrada há uma sala que não está vazia.');
  const current = shaftsOf(plan, bottom);
  if (current[0]! >= END) return build(plan, FLOORS, current);

  let top = bottom;
  while (top > 0 && shaftsOf(plan, top - 1).join() === current.join()) top--;
  const away = (shafts: number[]) => shafts.reduce((sum, cell, i) => sum + Math.abs(cell - (current[i] ?? 0)), 0);
  const options = arrangements(current.length).filter((shafts) => shafts[0]! >= END).sort((a, b) => away(a) - away(b));
  for (const shafts of options) {
    const next = build(plan, top, shafts);
    if (allConnected(new Layout(next))) return next;
  }
  throw new Error('Não há lugar para a sala de entrada nesta planta.');
}

/** A planta com os elevadores destas casas, do andar `top` para baixo, e a entrada no lugar. */
function build(plan: Placement[], top: number, shafts: number[]): Placement[] {
  const moved = plan.filter(({ floor }) => floor < top);
  for (let floor = top; floor < FLOORS; floor++) {
    moved.push(...shafts.map((cell): Placement => ({ kind: 'elevator', floor, cell })));
    const modules = plan.filter((piece) => piece.floor === floor && piece.kind !== 'elevator').sort((a, b) => a.cell - b.cell);
    let cell = 0;
    for (const piece of modules) {
      if (shafts.includes(cell)) cell++;
      moved.push({ ...piece, cell });
      cell += MODULE_CELLS;
    }
  }
  return moved.map((piece): Placement => (
    piece.floor === FLOORS - 1 && piece.cell < END ? { kind: 'entrance', floor: piece.floor, cell: piece.cell } : piece));
}
