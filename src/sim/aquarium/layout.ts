import { HATCH, isUnique, middlesOf, type Modules, type Obstacle, obstaclesOf, sizesOf, workSpotsOf } from '../furniture/index.ts';
import type { Activity, Stop } from '../types.ts';
import {
  CELL_WIDTH, CELLS, DOOR_DEPTH, FLOORS, FREE_DEPTH, MODULE_CELLS, SHAFT_WIDTH,
  UNFURNISHED_DEPTH, WALL_WIDTH,
} from './map.ts';

// A planta é só uma lista de peças, do jeito que o jogador vai construir: "um módulo de
// cozinha no andar 2, casa 9". Salas, portas e caminhos são sempre calculados a partir dela.

/**
 * Uma peça da planta. `cell`: a primeira casa que ela ocupa. `locked`: módulo de uma sala trancada. `narrow`: só no vidro, um
 * pedaço de uma casa, no lugar em que havia um elevador.
 */
export interface Placement { kind: Activity | 'elevator'; floor: number; cell: number; locked?: boolean; narrow?: boolean }

/** Quantas casas a peça ocupa. */
const cellsOf = ({ kind, narrow }: Placement): number => (kind === 'elevator' || narrow ? 1 : MODULE_CELLS);

/** Um ou mais módulos iguais e vizinhos, já fundidos. */
export interface Room {
  activity: Activity;
  /** O vão de vidro não tem tamanho máximo: nele, só `width` diz o tamanho, e aqui fica no máximo 3. */
  modules: Modules;
  floor: number;
  /** Borda esquerda. */
  left: number;
  width: number;
  /** Ninguém entra nem passa por ela: as portas não abrem e a luz fica apagada. */
  locked: boolean;
}

/** O trecho de um elevador em um andar. `doors`: a porta da esquerda e a da direita, em Layout.doors. */
export interface Elevator { x: number; floor: number; shaft: number; doors: [number | null, number | null] }

/** Porta na parede lateral de uma sala. */
export interface Door {
  room: Room;
  /** De que lado da sala: 0 = esquerda, 1 = direita. */
  side: 0 | 1;
  /** Meio da parede. */
  x: number;
  floor: number;
  /** O que há do outro lado, mesmo que não se possa passar. `outside`: não é porta, e sim a tampa da sala de entrada. */
  leadsTo: 'elevator' | 'room' | 'outside' | null;
  /** Não abre: não há nada do outro lado, ou uma das duas salas está trancada. */
  locked: boolean;
}

/** Um ponto do mapa: distância da borda esquerda e andar. */
interface Position { x: number; floor: number }
/** Casa ocupada. `corridor`: trecho do andar que se percorre a pé, sem elevador. Uma sala trancada o interrompe. */
interface Spot { room: Room | null; elevator: Elevator | null; corridor: number }

/** Tamanho máximo de uma sala, em módulos. */
const MAX_MODULES = 3;
/** Quanto um andar pesa na distância, comparado a andar na horizontal. */
export const FLOOR_COST = 160;
/**
 * A esta distância da borda da sala, no fim da parede, o Red já está alinhado com a porta. O vão tem folga dos dois lados,
 * e por isso ele pode começar a virar logo ao sair dela: a porta fica junto ao vidro, e a cama encostada na parede
 * precisa estar ao alcance (há um teste).
 */
const EDGE = WALL_WIDTH - 2;

/**
 * A planta já entendida: recebe a lista de peças e calcula salas fundidas, portas, elevadores e caminhos. Nada disso é
 * guardado em outro lugar: se a lista mudar, basta criar outro Layout.
 */
export class Layout {
  readonly rooms: Room[] = [];
  readonly elevators: Elevator[] = [];
  readonly doors: Door[] = [];
  private readonly doorsByFloor: Door[][] = Array.from({ length: FLOORS }, () => []);
  private readonly spots: (Spot | undefined)[] = [];
  private readonly obstacles = new Map<Room, Obstacle[]>();
  private readonly work = new Map<Room, ReturnType<typeof workSpotsOf>>();
  /** Para cada corredor, o grupo de corredores ligados a ele por elevador. */
  private readonly areas: number[] = [];

  constructor(plan: Placement[]) {
    this.checkPlan(plan);
    for (let floor = 0; floor < FLOORS; floor++) {
      this.arrange(plan.filter((piece) => piece.floor === floor).sort((a, b) => a.cell - b.cell));
    }
    this.checkRooms();
    this.connectElevators();
    this.addDoors();
  }

  /** A sala que ocupa este ponto, ou null se ali há um elevador, uma casa vazia ou a borda. */
  roomAt(x: number, floor: number): Room | null {
    return this.spotAt(x, floor)?.room ?? null;
  }

  /** `margin`: quanto além da borda do vão ainda conta. */
  elevatorAt(x: number, floor: number, margin = 0): Elevator | null {
    for (const at of [x, x - margin, x + margin]) {
      const elevator = this.spotAt(at, floor)?.elevator;
      if (elevator) return elevator;
    }
    return null;
  }

  /** A sala por onde os Reds chegam, se houver. */
  get entrance(): Room | null {
    return this.rooms.find(({ activity }) => activity === 'entrance') ?? null;
  }

  /** As portas de um andar, da esquerda para a direita. */
  doorsOf(floor: number): Door[] {
    return this.doorsByFloor[floor] ?? [];
  }

  /** Há caminho a pé e de elevador entre os dois pontos? */
  reachable(from: Position, to: Position): boolean {
    const [start, end] = [this.spotAt(from.x, from.floor), this.spotAt(to.x, to.floor)];
    return !!start && !!end && this.areas[start.corridor] === this.areas[end.corridor];
  }

  /**
   * Entre que profundidades se pode andar em um ponto do andar. Perto das paredes, o espaço se
   * afunila em 45 graus até a porta; perto dos móveis, recua do mesmo jeito. Assim o caminho
   * contorna tudo sem precisar de busca de rota dentro da sala.
   */
  depthRange(x: number, floor: number): [nearest: number, deepest: number] {
    const room = this.roomAt(x, floor);
    if (!room) return [DOOR_DEPTH, DOOR_DEPTH];
    const inside = x - room.left;
    const slack = Math.max(0, Math.min(inside, room.width - inside) - EDGE);
    // Na entrada, o lado esquerdo se afunila até a tampa, que fica mais para o fundo que as portas
    const gate = room.activity === 'entrance' && inside < room.width / 2 ? HATCH.depth : DOOR_DEPTH;
    let deepest = Math.min(FREE_DEPTH[room.activity] ?? UNFURNISHED_DEPTH, gate + slack);
    for (const { x: center, halfWidth, freeDepth } of this.obstacles.get(room)!) {
      const away = Math.max(0, Math.abs(inside - room.width / 2 - center) - halfWidth);
      deepest = Math.min(deepest, freeDepth + away);
    }
    // Na linha de um lugar de trabalho, o caminho segue até ele: a roda, o filtro ou o registro.
    const work = this.workSpots(room).find((spot) => Math.abs(inside - room.width / 2 - spot.x) < 1);
    if (work) deepest = work.depth;
    return [Math.max(0, gate - slack), deepest];
  }

  /**
   * Viagens de elevador do caminho mais curto; vazio se dá para ir a pé, null se não há como
   * chegar. É o algoritmo de Dijkstra: parte dos elevadores ao alcance e vai sempre
   * adiante a partir do mais barato, até o caminho todo ficar conhecido.
   */
  route(from: Position, to: Position): Stop[] | null {
    if (!this.reachable(from, to)) return null;
    const start = this.spotAt(from.x, from.floor)!.corridor;
    const end = this.spotAt(to.x, to.floor)!.corridor;
    if (start === end) return [];

    const nodes = this.elevators.map((elevator) => ({
      elevator,
      corridor: this.spotAt(elevator.x, elevator.floor)!.corridor,
      cost: Infinity,
      previous: null as Elevator | null,
      done: false,
    }));
    const byElevator = new Map(nodes.map((node) => [node.elevator, node]));
    for (const node of nodes) if (node.corridor === start) node.cost = Math.abs(node.elevator.x - from.x);
    for (;;) {
      const next = nodes.reduce<(typeof nodes)[number] | null>(
        (best, node) => (!node.done && node.cost < (best?.cost ?? Infinity) ? node : best), null,
      );
      if (!next) break;
      next.done = true;
      for (const node of nodes) {
        const walks = node.corridor === next.corridor;
        if (node.done || (!walks && node.elevator.shaft !== next.elevator.shaft)) continue;
        const step = walks
          ? Math.abs(node.elevator.x - next.elevator.x)
          : Math.abs(node.elevator.floor - next.elevator.floor) * FLOOR_COST;
        if (next.cost + step >= node.cost) continue;
        node.cost = next.cost + step;
        node.previous = next.elevator;
      }
    }

    const total = (node: (typeof nodes)[number]) => node.cost + Math.abs(node.elevator.x - to.x);
    const last = nodes.filter((node) => node.corridor === end)
      .reduce((best, node) => (total(node) < total(best) ? node : best));
    const stops: Stop[] = [];
    for (let { elevator, previous } = last; previous; { elevator, previous } = byElevator.get(previous)!) {
      // Andar por andar no mesmo elevador é uma viagem só, até a última parada.
      if (previous.shaft === elevator.shaft && stops[0]?.x !== elevator.x) {
        stops.unshift({ x: elevator.x, floor: elevator.floor });
      }
    }
    return stops;
  }

  /** O que ocupa este ponto: sala ou elevador. */
  private spotAt(x: number, floor: number): Spot | undefined {
    const cell = Math.min(CELLS - 1, Math.max(0, Math.floor(x / CELL_WIDTH)));
    return this.spots[floor * CELLS + cell];
  }

  /** Recusa uma planta impossível: peça fora do aquário ou uma em cima da outra. */
  private checkPlan(plan: Placement[]): void {
    const taken = new Set<number>();
    for (const piece of plan) {
      const { kind, floor, cell, narrow } = piece;
      if (narrow && kind !== 'glass') throw new Error(`Só o vidro cabe em uma casa: ${kind} no andar ${floor}, casa ${cell}`);
      const size = cellsOf(piece);
      if (floor < 0 || floor >= FLOORS || cell < 0 || cell + size > CELLS) {
        throw new Error(`Peça fora do aquário: ${kind} no andar ${floor}, casa ${cell}`);
      }
      for (let i = cell; i < cell + size; i++) {
        const at = floor * CELLS + i;
        if (taken.has(at)) throw new Error(`Duas peças no andar ${floor}, casa ${i}`);
        taken.add(at);
      }
    }
    const entrance = plan.filter(({ kind }) => kind === 'entrance');
    const fits = entrance.length === MAX_MODULES
      && entrance.every(({ floor, cell }) => floor === entrance[0]!.floor && cell < MAX_MODULES * MODULE_CELLS);
    if (entrance.length && !fits) throw new Error('A sala de entrada é uma só, grande e encostada na parede esquerda.');
  }

  /** Recusa uma sala em um tamanho que não existe, ou repetida, se só pode haver uma. Só se sabe o tamanho depois de fundir os módulos. */
  private checkRooms(): void {
    const seen = new Set<Activity>();
    for (const { activity, modules } of this.rooms) {
      if (activity !== 'glass' && !sizesOf(activity).includes(modules)) throw new Error(`A sala ${activity} não existe com ${modules} módulo(s).`);
      if (isUnique(activity) && seen.has(activity)) throw new Error(`Só pode haver uma sala ${activity} no aquário.`);
      seen.add(activity);
    }
  }

  /**
   * Um andar, da esquerda para a direita: funde módulos iguais e vizinhos, até MAX_MODULES. O vidro se funde sem limite, porque o
   * dono o quer sem divisórias, e está sempre trancado (regra dele): de vidro, os Reds só usam a entrada.
   */
  private arrange(pieces: Placement[]): void {
    let end = -1;
    let room = null as Room | null;
    for (const piece of pieces) {
      const { kind, floor, cell } = piece;
      const locked = kind === 'glass' || !!piece.locked;
      const size = cellsOf(piece);
      const touches = cell === end;
      const merges = touches && room?.activity === kind && room.locked === locked && (kind === 'glass' || room.modules < MAX_MODULES);
      // Sala trancada é um corredor à parte: o que vem depois dela já é outro.
      if (!touches || (!merges && (locked || room?.locked))) this.areas.push(this.areas.length);
      const corridor = this.areas.length - 1;
      const left = cell * CELL_WIDTH;
      let elevator: Elevator | null = null;
      if (kind === 'elevator') {
        room = null;
        elevator = { x: left + SHAFT_WIDTH / 2, floor, shaft: -1, doors: [null, null] };
        this.elevators.push(elevator);
      } else if (room && merges) {
        room.modules = Math.min(MAX_MODULES, room.modules + 1) as Modules;
        room.width += size * CELL_WIDTH;
      } else {
        room = { activity: kind, modules: 1, floor, left, width: size * CELL_WIDTH, locked };
        this.rooms.push(room);
      }
      end = cell + size;
      for (let i = cell; i < end; i++) this.spots[floor * CELLS + i] = { room, elevator, corridor };
    }
  }

  /** Trechos um em cima do outro formam o mesmo poço, e ligam os corredores que tocam. */
  private connectElevators(): void {
    let shafts = 0;
    for (const elevator of this.elevators) {
      const above = elevator.floor > 0 ? this.elevatorAt(elevator.x, elevator.floor - 1) : null;
      elevator.shaft = above ? above.shaft : shafts++;
      if (!above) continue;
      const [a, b] = [above, elevator].map(({ x, floor }) => this.areas[this.spotAt(x, floor)!.corridor]!);
      this.areas.forEach((area, i) => { if (area === b) this.areas[i] = a!; });
    }
  }

  /** O meio de cada módulo dela, no mapa, da esquerda para a direita. */
  modulesOf({ left, width, modules }: Room): number[] {
    return middlesOf(modules).map((x) => left + width / 2 + x);
  }

  /** Os lugares de trabalho dela, a partir do meio. */
  workSpots(room: Room): ReturnType<typeof workSpotsOf> {
    return this.work.get(room)!;
  }

  /** Põe uma porta em cada parede lateral de cada sala e descobre para onde ela dá. */
  private addDoors(): void {
    for (const room of this.rooms) {
      this.obstacles.set(room, obstaclesOf(room.activity, room.modules));
      this.work.set(room, workSpotsOf(room.activity, room.modules));
      for (const side of [0, 1] as const) {
        const edge = room.left + side * room.width;
        const beyond = edge + (side ? 1 : -1) * (CELL_WIDTH / 2);
        const neighbor = beyond < 0 || beyond > CELLS * CELL_WIDTH ? undefined : this.spotAt(beyond, room.floor);
        const leadsTo = !neighbor ? (room.activity === 'entrance' ? 'outside' : null) : neighbor.elevator ? 'elevator' : 'room';
        const door: Door = {
          room, side, x: edge - (side ? 1 : -1) * (WALL_WIDTH / 2), floor: room.floor, leadsTo,
          locked: !neighbor || room.locked || !!neighbor.room?.locked,
        };
        // A porta à direita da sala é a que fica à esquerda do elevador.
        if (neighbor?.elevator) neighbor.elevator.doors[side ? 0 : 1] = this.doors.length;
        this.doors.push(door);
        this.doorsByFloor[room.floor]!.push(door);
      }
    }
  }
}
