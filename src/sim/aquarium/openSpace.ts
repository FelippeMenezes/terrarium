import { Layout, type Placement, type Room } from './layout.ts';
import { CELL_WIDTH } from './map.ts';
import { allConnected } from './randomPlan.ts';

// O espaço livre do aquário (pedido do dono): em vez de salas trancadas e apagadas, e de elevadores que não fazem falta, vãos só de
// vidro, sem divisórias. Ninguém entra neles (ver `Layout`).

/** Deixa só uma sala trancada de cada tamanho, a primeira de cima para baixo, cada uma em um andar. As outras viram vidro. */
export function clearLockedRooms(plan: Placement[]): Placement[] {
  const kept: Room[] = [];
  const cleared = new Layout(plan).rooms.filter((room) => {
    if (!room.locked || room.activity !== 'idle') return false;
    if (kept.some(({ modules, floor }) => modules === room.modules || floor === room.floor)) return true;
    kept.push(room);
    return false;
  });
  const isCleared = ({ floor, cell }: Placement) => cleared.some(({ floor: at, left, width }) =>
    at === floor && cell * CELL_WIDTH >= left && cell * CELL_WIDTH < left + width);
  return plan.map((piece): Placement => (isCleared(piece) ? { kind: 'glass', floor: piece.floor, cell: piece.cell } : piece));
}

/**
 * Troca por vidro os elevadores que não fazem falta: aqueles sem os quais ainda se chega a todas as salas abertas. Primeiro os
 * poços inteiros, do mais curto para o mais comprido; depois, as pontas dos que ficaram.
 */
export function removeIdleElevators(plan: Placement[]): Placement[] {
  let current = plan;
  /** Tira estes trechos, se ninguém ficar sem caminho. */
  const remove = (pieces: readonly Placement[]): boolean => {
    const next = current.map((piece): Placement => (
      pieces.includes(piece) ? { kind: 'glass', floor: piece.floor, cell: piece.cell, narrow: true } : piece));
    if (!allConnected(new Layout(next))) return false;
    current = next;
    return true;
  };
  const left = shaftsOf(plan).sort((a, b) => a.length - b.length).filter((shaft) => !remove(shaft));
  for (const shaft of left) {
    // Um elevador de um andar só não levaria a lugar nenhum
    while (shaft.length > 2 && remove([shaft[0]!])) shaft.shift();
    while (shaft.length > 2 && remove([shaft.at(-1)!])) shaft.pop();
  }
  return current;
}

/** Os trechos de cada poço, de cima para baixo. */
function shaftsOf(plan: Placement[]): Placement[][] {
  const shafts: Placement[][] = [];
  for (const piece of plan.filter(({ kind }) => kind === 'elevator').sort((a, b) => a.floor - b.floor)) {
    const above = shafts.find((shaft) => shaft.at(-1)!.cell === piece.cell && shaft.at(-1)!.floor === piece.floor - 1);
    if (above) above.push(piece);
    else shafts.push([piece]);
  }
  return shafts;
}
