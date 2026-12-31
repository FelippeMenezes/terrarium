import { Layout, type Placement } from './layout.ts';
import { CELL_WIDTH } from './map.ts';

/**
 * Desce o último andar para o penúltimo, no lugar do que havia lá, e deixa em cima outro com a mesma planta, só que de
 * salas de vidro (pedido do dono). As trancadas continuam trancadas.
 */
export function addGlassFloor(plan: Placement[]): Placement[] {
  const top = plan.filter(({ floor }) => floor === 0);
  const starts = new Set(new Layout(plan).rooms.filter(({ floor }) => floor === 0).map(({ left }) => left / CELL_WIDTH));
  return [
    // Agora são todas do mesmo tipo: sem `apart`, um quarto e a sala ao lado virariam uma sala só
    ...top.map((piece): Placement =>
      piece.kind === 'elevator' ? piece : { ...piece, kind: 'glass', apart: starts.has(piece.cell) },
    ),
    ...top.map((piece) => ({ ...piece, floor: 1 })),
    ...plan.filter(({ floor }) => floor > 1),
  ];
}
