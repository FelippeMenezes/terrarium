import type { Placement } from './layout.ts';

/**
 * Desce o último andar para o penúltimo, no lugar do que havia lá, e deixa em cima outro todo de vidro, sem divisórias (pedido do
 * dono). Os elevadores continuam: quem tira os que não fazem falta é `removeIdleElevators`.
 */
export function addGlassFloor(plan: Placement[]): Placement[] {
  const top = plan.filter(({ floor }) => floor === 0);
  return [
    ...top.map((piece): Placement => (piece.kind === 'elevator' ? piece : { kind: 'glass', floor: 0, cell: piece.cell })),
    ...top.map((piece) => ({ ...piece, floor: 1 })),
    ...plan.filter(({ floor }) => floor > 1),
  ];
}
