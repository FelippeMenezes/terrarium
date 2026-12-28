import { chooseActivity } from './chooseActivity';
import { BEDS, bestElevator, depthRange, DOOR_DEPTH, ROOM_WIDTH, ROOMS, type Room } from './map';
import { createRandom } from './random';
import type { Activity, Needs, NewResident, Resident } from './types';

export const MAX_RESIDENTS = 200;
/** A simulação anda em passos fixos de 0,1 s, seja qual for o FPS da tela. */
export const STEP_SECONDS = 0.1;

/** Longe da parede o bastante para caber qualquer profundidade de tapete. */
const WALL_MARGIN = 145;
const WALK_SPEED = 60; // unidades por segundo
const ELEVATOR_SPEED = 0.9; // andares por segundo

/** Sem cama livre, dorme-se nos tapetes, em frente a elas. */
const RUG = { from: 96, to: 112 };
/** A travessia das salas acontece até esta profundidade, antes dos móveis. */
const LANES = { from: 14, to: 80 };

/** Segundos entre estar de pé no chão e deitado na cama. */
const CLIMB_SECONDS = 3;

/** Necessidade que cada atividade recupera. */
export const NEED_OF: Record<Activity, keyof Needs> = {
  sleep: 'energy',
  party: 'fun',
  eat: 'food',
};

/** O Red escolhe entre as salas mais próximas, para não lotar sempre a mesma. */
const NEARBY_ROOMS = 4;
/** Quanto um andar pesa na distância, comparado a andar na horizontal. */
const FLOOR_COST = 160;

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

  constructor(seed: number) {
    this.random = createRandom(seed);
  }

  /** Devolve null quando o aquário está cheio. */
  add(data: NewResident): Resident | null {
    if (this.residents.length >= MAX_RESIDENTS) return null;

    const room = ROOMS[Math.floor(this.random() * ROOMS.length)]!;
    const x = this.randomX(room);
    const { floor } = room;
    const resident: Resident = {
      ...data,
      id: this.nextId++,
      needs: { food: this.randomNeed(), energy: this.randomNeed(), fun: this.randomNeed() },
      x,
      floor,
      previousX: x,
      previousFloor: floor,
      depth: 0,
      previousDepth: 0,
      walked: 0,
      previousWalked: 0,
      hasBed: false,
      leavingBed: false,
      inBed: 0,
      previousInBed: 0,
      activity: 'party',
      targetX: x,
      targetFloor: floor,
      targetDepth: 0,
      lane: 0,
      onLane: true,
      elevatorX: x,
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
    const climb = STEP_SECONDS / CLIMB_SECONDS;
    if (resident.leavingBed) {
      resident.inBed = approach(resident.inBed, 0, climb);
      resident.leavingBed = resident.inBed > 0;
      return;
    }
    if (resident.floor !== resident.targetFloor) {
      if (resident.x !== resident.elevatorX) {
        this.walk(resident, resident.elevatorX, DOOR_DEPTH);
      } else {
        const rise = ELEVATOR_SPEED * STEP_SECONDS;
        resident.floor = approach(resident.floor, resident.targetFloor, rise);
      }
      return;
    }

    this.walk(resident, resident.targetX, resident.targetDepth);
    if (resident.x === resident.targetX && resident.depth === resident.targetDepth) {
      if (resident.hasBed && resident.inBed < 1) {
        resident.inBed = approach(resident.inBed, 1, climb);
        return;
      }
      resident.state = 'doing';
      resident.remaining = 4 + this.random() * 5;
    }
  }

  /**
   * Trajeto em três partes: vai de frente (ou de costas) até a faixa de travessia,
   * cruza a sala de lado e, chegando ao ponto, entra até a profundidade final.
   */
  private walk(resident: Resident, x: number, finalDepth: number): void {
    const stride = WALK_SPEED * STEP_SECONDS;
    const { x: fromX, depth: fromDepth, floor } = resident;

    if (!resident.onLane) {
      const lane = within(resident.lane, depthRange(fromX, floor));
      resident.depth = approach(fromDepth, lane, stride);
      resident.onLane = resident.depth === lane;
    } else if (fromX !== x) {
      const next = within(resident.lane, depthRange(approach(fromX, x, stride), floor));
      // Na diagonal, anda menos de lado, para não acelerar.
      const step = next === fromDepth ? stride : stride * Math.SQRT1_2;
      resident.x = approach(fromX, x, step);
      resident.depth = within(
        approach(fromDepth, resident.lane, step), depthRange(resident.x, floor),
      );
    } else {
      resident.depth = approach(fromDepth, finalDepth, stride);
    }
    resident.walked += Math.hypot(resident.x - fromX, resident.depth - fromDepth);
  }

  private perform(resident: Resident): void {
    const need = NEED_OF[resident.activity];
    resident.needs[need] = clamp(resident.needs[need] + RECOVERY_PER_SECOND * STEP_SECONDS);
    resident.remaining -= STEP_SECONDS;
    if (resident.remaining <= 0) this.startNextActivity(resident);
  }

  private startNextActivity(resident: Resident): void {
    const crowd: Record<Activity, number> = { eat: 0, sleep: 0, party: 0 };
    for (const other of this.residents) {
      if (other !== resident) crowd[other.activity]++;
    }
    resident.activity = chooseActivity(resident, { crowd, random: this.random });
    const room = this.pickRoom(resident);
    resident.leavingBed = resident.inBed > 0;
    const bed = room.activity === 'sleep' ? this.freeBed(room, resident) : null;
    resident.hasBed = bed !== null;
    resident.targetX = bed ?? this.randomX(room);
    resident.targetFloor = room.floor;
    const [, deepest] = depthRange(resident.targetX, room.floor);
    const [from, to] = room.activity === 'sleep' ? [RUG.from, RUG.to] : [LANES.from, deepest];
    resident.targetDepth = bed === null ? from + this.random() * (to - from) : deepest;
    resident.lane = LANES.from + this.random() * (LANES.to - LANES.from);
    resident.onLane = false;
    resident.elevatorX = bestElevator(resident.x, resident.targetX);
    resident.state = 'moving';
  }

  private pickRoom({ x, floor, activity }: Resident): Room {
    const distance = (room: Room) =>
      Math.abs(room.left + ROOM_WIDTH / 2 - x) + Math.abs(room.floor - floor) * FLOOR_COST;
    const nearby = ROOMS.filter((room) => room.activity === activity)
      .sort((a, b) => distance(a) - distance(b))
      .slice(0, NEARBY_ROOMS);
    return nearby[Math.floor(this.random() * nearby.length)]!;
  }

  /** Posição de uma cama que ninguém ocupa nem reservou, ou null se não houver. */
  private freeBed(room: Room, sleeper: Resident): number | null {
    const free = BEDS.x.map((x) => room.left + ROOM_WIDTH / 2 + x).filter((x) =>
      !this.residents.some((other) => other !== sleeper && other.hasBed
        && other.targetFloor === room.floor && other.targetX === x));
    return free[Math.floor(this.random() * free.length)] ?? null;
  }

  private randomX(room: Room): number {
    return room.left + WALL_MARGIN + this.random() * (ROOM_WIDTH - WALL_MARGIN * 2);
  }

  private randomNeed(): number {
    return 40 + this.random() * 60;
  }
}
