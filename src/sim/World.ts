import { chooseActivity } from './chooseActivity';
import { ladderSide, type Spot, spotsOf } from './furniture';
import { FLOOR_COST, Layout, type Room } from './layout';
import { DOOR_DEPTH } from './map';
import { createRandom } from './random';
import { randomPlan } from './randomPlan';
import type { Activity, Needs, NewResident, Resident } from './types';
import { isWearable } from './wardrobe';

export const MAX_RESIDENTS = 200;
/** A simulação anda em passos fixos de 0,1 s, seja qual for o FPS da tela. */
export const STEP_SECONDS = 0.1;

/** Distância mínima da borda da sala onde alguém para. */
const WALL_MARGIN = 75;
const WALK_SPEED = 60; // unidades por segundo
const RUN_SPEED = 145;
/** Chance de quem acorda sair correndo. */
const RUN_CHANCE = 0.5;
const ELEVATOR_SPEED = 0.9; // andares por segundo

/** Sem cama livre, dorme-se nos tapetes, em frente a elas. */
const RUG = { from: 34, to: 38 };
/** A travessia das salas acontece até esta profundidade, antes dos móveis. */
const LANES = { from: 14, to: 80 };

/** Segundos entre estar de pé, junto à cama, e deitado. */
const LIE_SECONDS = 3;
/** Segundos para subir ou descer a escada do beliche. */
const LADDER_SECONDS = 4;

/** Necessidade que cada atividade recupera. */
export const NEED_OF: Record<Activity, keyof Needs> = {
  sleep: 'energy',
  party: 'fun',
  eat: 'food',
};

/** O Red escolhe entre as salas mais próximas, para não lotar sempre a mesma. */
const NEARBY_ROOMS = 4;

const DECAY_PER_SECOND: Needs = { food: 0.45, energy: 0.3, fun: 0.4 };
const RECOVERY_PER_SECOND = 9;

const clamp = (value: number) => Math.min(100, Math.max(0, value));

/** Aproxima `from` de `to` sem passar do ponto. */
function approach(from: number, to: number, maxDelta: number): number {
  const distance = to - from;
  return Math.abs(distance) <= maxDelta ? to : from + Math.sign(distance) * maxDelta;
}

const within = (depth: number, [nearest, deepest]: [number, number]) =>
  Math.min(deepest, Math.max(nearest, depth));

export class World {
  readonly residents: Resident[] = [];
  private readonly random: () => number;
  private nextId = 1;

  /** Sem `layout`, sorteia um aquário a partir da mesma semente. */
  constructor(seed: number, readonly layout = new Layout(randomPlan(createRandom(seed)))) {
    this.random = createRandom(seed);
  }

  /** Devolve null quando o aquário está cheio. */
  add(data: NewResident): Resident | null {
    if (this.residents.length >= MAX_RESIDENTS) return null;
    // O painel só oferece o que serve. Chegar aqui é erro de programação, não escolha do jogador.
    if (!isWearable(data.look.outfit, data.look.gender)) throw new Error(`A roupa de ${data.name} não serve`);

    const { rooms } = this.layout;
    const room = rooms[Math.floor(this.random() * rooms.length)]!;
    const x = this.randomX(room);
    const { floor } = room;
    const [depth] = this.layout.depthRange(x, floor);
    const resident: Resident = {
      ...data,
      id: this.nextId++,
      needs: { food: this.randomNeed(), energy: this.randomNeed(), fun: this.randomNeed() },
      x,
      floor,
      previousX: x,
      previousFloor: floor,
      depth,
      previousDepth: depth,
      running: false,
      walked: 0,
      previousWalked: 0,
      spot: null,
      leavingBed: false,
      bedSide: 1,
      onSide: false,
      climbed: 0,
      previousClimbed: 0,
      inBed: 0,
      previousInBed: 0,
      activity: 'party',
      targetX: x,
      targetFloor: floor,
      targetDepth: 0,
      lane: 0,
      onLane: true,
      route: [],
      state: 'moving',
      remaining: 0,
    };
    this.residents.push(resident);
    this.startNextActivity(resident);
    return resident;
  }

  find(id: number): Resident | undefined {
    return this.residents.find((resident) => resident.id === id);
  }

  /** Avança a simulação em um passo de STEP_SECONDS. */
  step(): void {
    for (const resident of this.residents) {
      resident.previousX = resident.x;
      resident.previousFloor = resident.floor;
      resident.previousDepth = resident.depth;
      resident.previousWalked = resident.walked;
      resident.previousClimbed = resident.climbed;
      resident.previousInBed = resident.inBed;
      this.updateNeeds(resident);
      if (resident.state === 'moving') this.move(resident);
      else this.perform(resident);
    }
  }

  private updateNeeds(resident: Resident): void {
    const { needs } = resident;
    needs.food = clamp(needs.food - DECAY_PER_SECOND.food * STEP_SECONDS);
    needs.energy = clamp(needs.energy - DECAY_PER_SECOND.energy * STEP_SECONDS);
    needs.fun = clamp(needs.fun - DECAY_PER_SECOND.fun * STEP_SECONDS);
  }

  private move(resident: Resident): void {
    const lie = STEP_SECONDS / LIE_SECONDS;
    const climb = STEP_SECONDS / LADDER_SECONDS;
    if (resident.leavingBed) {
      // Primeiro senta e fica de pé; depois, se dormiu em cima, desce a escada.
      if (resident.inBed > 0) resident.inBed = approach(resident.inBed, 0, lie);
      else resident.climbed = approach(resident.climbed, 0, climb);
      resident.leavingBed = resident.inBed > 0 || resident.climbed > 0;
      return;
    }
    const { route } = resident;
    if (route[0]?.floor === resident.floor) route.shift();
    const stop = route[0];
    if (stop) {
      if (resident.x !== stop.x) this.walk(resident, stop.x, DOOR_DEPTH);
      else resident.floor = approach(resident.floor, stop.floor, ELEVATOR_SPEED * STEP_SECONDS);
      return;
    }

    this.walk(resident, resident.targetX, resident.targetDepth);
    if (resident.x === resident.targetX && resident.depth === resident.targetDepth) {
      const { spot } = resident;
      const inBunk = spot === 'lower' || spot === 'upper';
      if (inBunk) resident.bedSide = this.sideAt(resident);
      if (spot === 'upper' && resident.climbed < 1) {
        resident.climbed = approach(resident.climbed, 1, climb);
        return;
      }
      // Quem dorme no tapete já aparece deitado, e também sorteia.
      if (resident.inBed === 0) resident.onSide = this.random() < 0.5;
      if (inBunk && resident.inBed < 1) {
        resident.inBed = approach(resident.inBed, 1, lie);
        return;
      }
      resident.state = 'doing';
      if (this.isAsleep(resident)) resident.running = false;
      resident.remaining = 4 + this.random() * 5;
    }
  }

  /**
   * Trajeto em três partes: vai de frente (ou de costas) até a faixa de travessia,
   * cruza a sala de lado e, chegando ao ponto, entra até a profundidade final.
   */
  private walk(resident: Resident, x: number, finalDepth: number): void {
    const stride = (resident.running ? RUN_SPEED : WALK_SPEED) * STEP_SECONDS;
    const { x: fromX, depth: fromDepth, floor } = resident;
    const { layout } = this;

    if (!resident.onLane) {
      const lane = within(resident.lane, layout.depthRange(fromX, floor));
      resident.depth = approach(fromDepth, lane, stride);
      resident.onLane = resident.depth === lane;
    } else if (fromX !== x) {
      const next = within(resident.lane, layout.depthRange(approach(fromX, x, stride), floor));
      // Na diagonal, anda menos de lado, para não acelerar.
      const step = next === fromDepth ? stride : stride * Math.SQRT1_2;
      resident.x = approach(fromX, x, step);
      resident.depth = within(
        approach(fromDepth, resident.lane, step), layout.depthRange(resident.x, floor),
      );
    } else {
      resident.depth = approach(fromDepth, finalDepth, stride);
    }
    resident.walked += Math.hypot(resident.x - fromX, resident.depth - fromDepth);
  }

  private perform(resident: Resident): void {
    // No closet ninguém dorme: por enquanto, estar lá não recupera nada.
    if (resident.spot !== 'closet') {
      const need = NEED_OF[resident.activity];
      resident.needs[need] = clamp(resident.needs[need] + RECOVERY_PER_SECOND * STEP_SECONDS);
    }
    resident.remaining -= STEP_SECONDS;
    if (resident.remaining > 0) return;
    // Sorteia ao acordar, e vale até dormir de novo, mesmo que faça outras coisas no caminho.
    if (this.isAsleep(resident)) resident.running = this.random() < RUN_CHANCE;
    this.startNextActivity(resident);
  }

  /** No closet, a atividade da sala é dormir, mas ninguém dorme. */
  private isAsleep({ state, activity, spot }: Resident): boolean {
    return state === 'doing' && activity === 'sleep' && spot !== 'closet';
  }

  private startNextActivity(resident: Resident): void {
    const crowd: Record<Activity, number> = { eat: 0, sleep: 0, party: 0 };
    for (const other of this.residents) {
      if (other !== resident) crowd[other.activity]++;
    }
    resident.activity = chooseActivity(resident, { crowd, random: this.random });
    const room = this.pickRoom(resident);
    // Se a planta não tem a sala que ele queria, faz o que uma das mais próximas oferece.
    resident.activity = room.activity;
    resident.leavingBed = resident.inBed > 0;
    const spot = room.activity === 'sleep' ? this.freeSpot(room, resident) : null;
    resident.spot = spot && spot.kind;
    resident.targetX = spot ? spot.x : this.randomX(room);
    resident.targetFloor = room.floor;
    const [nearest, deepest] = this.layout.depthRange(resident.targetX, room.floor);
    const [from, to] = room.activity === 'sleep'
      ? [RUG.from, RUG.to] : [Math.max(LANES.from, nearest), deepest];
    resident.targetDepth = spot === null ? from + this.random() * (to - from) : deepest;
    resident.lane = LANES.from + this.random() * (LANES.to - LANES.from);
    resident.onLane = false;
    resident.route = this.layout.route(resident, { x: resident.targetX, floor: room.floor }) ?? [];
    resident.state = 'moving';
  }

  private pickRoom({ x, floor, activity }: Resident): Room {
    const distance = (room: Room) =>
      Math.abs(room.left + room.width / 2 - x) + Math.abs(room.floor - floor) * FLOOR_COST;
    const { layout } = this;
    const reachable = layout.rooms
      .filter((room) => layout.reachable({ x, floor }, { x: room.left, floor: room.floor }))
      .sort((a, b) => distance(a) - distance(b));
    const wanted = reachable.filter((room) => room.activity === activity);
    const nearby = (wanted.length ? wanted : reachable).slice(0, NEARBY_ROOMS);
    return nearby[Math.floor(this.random() * nearby.length)]!;
  }

  /** Um lugar que ninguém ocupa nem reservou, ou null se não houver. O `x` já é o do mapa. */
  private freeSpot(room: Room, resident: Resident): Spot | null {
    const middle = room.left + room.width / 2;
    const free = spotsOf(room.modules).map(({ kind, x }) => ({ kind, x: middle + x })).filter(({ x }) =>
      !this.residents.some((other) => other !== resident && other.spot
        && other.targetFloor === room.floor && other.targetX === x));
    return free[Math.floor(this.random() * free.length)] ?? null;
  }

  private sideAt({ x, floor }: Resident): 1 | -1 {
    const { left, width } = this.layout.roomAt(x, floor)!;
    return ladderSide(x - left - width / 2);
  }

  private randomX(room: Room): number {
    return room.left + WALL_MARGIN + this.random() * (room.width - WALL_MARGIN * 2);
  }

  private randomNeed(): number {
    return 40 + this.random() * 60;
  }
}
