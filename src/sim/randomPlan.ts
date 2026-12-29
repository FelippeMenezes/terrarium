import { ROOMS } from './furniture.ts';
import type { Placement } from './layout.ts';
import { CELLS, FLOORS, MODULE_CELLS } from './map.ts';
import type { Activity } from './types.ts';

// Sorteia um aquário inteiro, enquanto não existem as regras de construção.

/** Quantos elevadores cabem em um andar sem sobrar casa onde não entra um módulo. */
const FEW = 2;
const MANY = 5;
/** Chance de um trecho ter MANY elevadores. */
const CROWDED = 0.2;
/** Por quantos andares seguidos os elevadores ficam nos mesmos lugares. */
const STRETCH = { min: 2, max: 5 };

/** Casas dos elevadores de um andar, da esquerda para a direita. */
type Shafts = number[];

/**
 * Todos os jeitos de pôr `count` elevadores em um andar, com pelo menos um módulo entre eles e
 * nas pontas. São poucos, então listar tudo é mais simples que sortear e conferir.
 */
function arrangements(count: number): Shafts[] {
  const modules = (CELLS - count) / MODULE_CELLS;
  const extend = (shafts: Shafts, before: number): Shafts[] => {
    if (shafts.length === count) return [shafts];
    const found: Shafts[] = [];
    for (let after = before + 1; after < modules; after++) {
      found.push(...extend([...shafts, after * MODULE_CELLS + shafts.length], after));
    }
    return found;
  };
  return extend([], 0);
}

const CHOICES = { few: arrangements(FEW), many: arrangements(MANY) };

/** Não sobram casas vazias, e há sempre caminho entre quaisquer duas salas. */
export function randomPlan(random: () => number): Placement[] {
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)]!;
  const plan: Placement[] = [];
  let shafts: Shafts | null = null;
  let changeAt = 0;
  for (let floor = 0; floor < FLOORS; floor++) {
    // Perto do fundo não muda mais: um elevador de um andar só não levaria a lugar nenhum.
    if (floor === changeAt && FLOORS - floor >= STRETCH.min) {
      shafts = nextShafts(shafts, random() < CROWDED, pick);
      changeAt = floor + STRETCH.min + Math.floor(random() * (STRETCH.max - STRETCH.min + 1));
    }
    plan.push(...shafts!.map((cell): Placement => ({ kind: 'elevator', floor, cell })));
    addRooms(plan, floor, shafts!, pick);
  }
  return plan;
}

/** Outro arranjo, que mantém pelo menos um elevador: é ele que liga os dois trechos. */
function nextShafts(current: Shafts | null, crowded: boolean, pick: (list: Shafts[]) => Shafts): Shafts {
  if (!current) return pick(crowded ? CHOICES.many : CHOICES.few);
  const linked = (choices: Shafts[]) => choices.filter((shafts) => {
    const kept = shafts.filter((cell) => current.includes(cell)).length;
    return kept > 0 && kept < shafts.length;
  });
  // De alguns lugares não se chega a um andar com muitos elevadores; a um com poucos, sempre.
  const many = crowded ? linked(CHOICES.many) : [];
  return pick(many.length ? many : linked(CHOICES.few));
}

/**
 * Preenche o espaço entre os elevadores com módulos sorteados. Vizinhos iguais se fundem, então
 * o tamanho das salas vem da distância entre os elevadores.
 */
function addRooms(plan: Placement[], floor: number, shafts: Shafts, pick: (list: Activity[]) => Activity): void {
  let cell = 0;
  for (const end of [...shafts, CELLS]) {
    for (; cell < end; cell += MODULE_CELLS) plan.push({ kind: pick(ROOMS), floor, cell });
    cell = end + 1;
  }
}
