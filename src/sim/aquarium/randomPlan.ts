import { type Modules, sizesOf } from '../furniture/index.ts';
import { Layout, type Placement, type Room } from './layout.ts';
import { CELL_WIDTH, CELLS, FLOORS, MODULE_CELLS } from './map.ts';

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
export function arrangements(count: number): Shafts[] {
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

/** O aquário tem só um quarto de cada tamanho. O resto são salas vazias. */
const BEDROOMS: Modules[] = [1, 2, 3];
/** Em que canto do andar algo é construído. */
interface Corner { right: boolean; bottom: boolean }
const CORNERS: Corner[] = [false, true].flatMap((bottom) => [false, true].map((right) => ({ right, bottom })));

const CHOICES = { few: arrangements(FEW), many: arrangements(MANY) };

/** Parte das salas vazias que fica trancada. */
const LOCKED = 0.5;

/** Não sobram casas vazias, e há sempre caminho entre quaisquer duas salas abertas. */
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
    addRooms(plan, floor, shafts!);
  }
  // Por último, para não mudar quais quartos e salas trancadas cada semente dá.
  return addWorkRooms(lockRooms(furnish(plan), random), random, 'generate');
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
 * Preenche o espaço entre os elevadores com módulos vazios. Vizinhos iguais se fundem, então
 * o tamanho das salas vem da distância entre os elevadores.
 */
function addRooms(plan: Placement[], floor: number, shafts: Shafts): void {
  let cell = 0;
  for (const end of [...shafts, CELLS]) {
    for (; cell < end; cell += MODULE_CELLS) plan.push({ kind: 'idle', floor, cell });
    cell = end + 1;
  }
}

/** Módulos de um quarto, e a quantos andares do canto ele ficou. */
interface Bedroom { pieces: Placement[]; away: number }

/**
 * Monta os três quartos, um de cada tamanho e cada um em um canto diferente do aquário; o quarto canto
 * continua vazio. O quarto toma os módulos junto à parede de fora, e os que sobram ao lado se fundem
 * de novo. Se um elevador passar perto demais do canto, o quarto fica no andar mais próximo em que caiba.
 */
function furnish(plan: Placement[]): Placement[] {
  const fit = (modules: Modules, { right, bottom }: Corner): Bedroom | null => {
    for (let away = 0; away < FLOORS; away++) {
      const floor = bottom ? FLOORS - 1 - away : away;
      const pieces = plan.filter((piece) => piece.floor === floor)
        .sort((a, b) => (right ? b.cell - a.cell : a.cell - b.cell)).slice(0, modules);
      if (pieces.every(({ kind }) => kind !== 'elevator')) return { pieces, away };
    }
    return null;
  };
  // São só 24 jeitos de distribuir: testa todos e fica com o que deixa os quartos mais nos cantos.
  let best: Bedroom[] = [];
  const total = (bedrooms: Bedroom[]) => bedrooms.reduce((sum, { away }) => sum + away, 0);
  const distribute = (chosen: Bedroom[], corners: Corner[]): void => {
    const modules = BEDROOMS[chosen.length];
    if (!modules) {
      if (!best.length || total(chosen) < total(best)) best = chosen;
      return;
    }
    for (const corner of corners) {
      const bedroom = fit(modules, corner);
      if (bedroom) distribute([...chosen, bedroom], corners.filter((other) => other !== corner));
    }
  };
  distribute([], CORNERS);
  const taken = new Set(best.flatMap(({ pieces }) => pieces));
  return plan.map((piece) => (taken.has(piece) ? { ...piece, kind: 'bedroom' } : piece));
}

/**
 * Tranca parte das salas vazias, sorteadas uma a uma. Uma sala trancada também deixa de ser passagem;
 * por isso, a que isolaria um quarto, ou qualquer outra sala aberta, continua aberta.
 */
function lockRooms(plan: Placement[], random: () => number): Placement[] {
  const waiting = new Layout(plan).rooms.filter(({ activity }) => activity === 'idle');
  const target = Math.floor(waiting.length * LOCKED);
  let current = plan;
  let locked = 0;
  // Uma sala recusada pode ser aceita mais tarde: se tudo o que dependia dela já foi trancado, ela
  // não faz mais falta. Por isso ela volta para a lista, até uma volta inteira sem nenhum avanço.
  for (let refused = 0; locked < target && refused < waiting.length;) {
    const [room] = waiting.splice(refused + Math.floor(random() * (waiting.length - refused)), 1);
    const next = current.map((piece) => (isPartOf(piece, room!) ? { ...piece, locked: true } : piece));
    if (allConnected(new Layout(next))) {
      current = next;
      locked++;
      refused = 0;
    } else {
      // As já recusadas nesta volta ficam no começo da lista, fora do sorteio.
      waiting.unshift(room!);
      refused++;
    }
  }
  return current;
}

/**
 * Troca salas vazias e abertas por salas de trabalho, ou pela de localização, uma de cada tamanho em que o ambiente existe. Cada uma em um
 * andar: vizinhas, elas se fundiriam. Se não houver sala vazia do tamanho exato, usa um pedaço de uma maior.
 */
export function addWorkRooms(
  plan: Placement[], random: () => number, kind: 'generate' | 'water' | 'cook' | 'storage' | 'clinic' | 'lab' | 'radar' | 'factory' | 'atelier' | 'gym' | 'range' | 'cardio' | 'circuit', sizes = [...sizesOf(kind)].reverse(),
): Placement[] {
  let current = plan;
  const floors = new Set<number>();
  // Da maior para a menor, que é a mais fácil de encaixar
  for (const modules of sizes) {
    const open = new Layout(current).rooms.filter((room) =>
      room.activity === 'idle' && !room.locked && room.modules >= modules && !floors.has(room.floor));
    const exact = open.filter((room) => room.modules === modules);
    const options = exact.length ? exact : open;
    const room = options[Math.floor(random() * options.length)];
    if (!room) continue;
    floors.add(room.floor);
    const pieces = current.filter((piece) => isPartOf(piece, room)).sort((a, b) => a.cell - b.cell).slice(0, modules);
    current = current.map((piece) => (pieces.includes(piece) ? { ...piece, kind } : piece));
  }
  return current;
}

const isPartOf = ({ floor, cell }: Placement, room: Room): boolean =>
  floor === room.floor && cell * CELL_WIDTH >= room.left && cell * CELL_WIDTH < room.left + room.width;

/** Dá para ir de qualquer sala aberta a qualquer outra? */
export function allConnected(layout: Layout): boolean {
  const [first, ...others] = layout.rooms.filter(({ locked }) => !locked).map(({ left, floor }) => ({ x: left, floor }));
  return others.every((room) => layout.reachable(first!, room));
}
