import { CHANGE, changingDepth } from './changing';
import { chooseActivity } from './chooseActivity';
import { FOOD_IDS } from './food';
import {
  BUNK, CLOSET, closetsOf, drinkSpotsOf, hasCloset, hasDiner, isStool, ladderSide, nearestTo, pathLength, pointAlong, type Spot, type SpotKind, spotsOf,
  STOOL_PATHS, type StoolKind, STOOLS, toiletSpotsOf, workSpotsOf,
} from './furniture';
import { FLOOR_COST, Layout, type Room } from './layout';
import { DOOR_DEPTH, FLOORS, FREE_DEPTH, WORLD_WIDTH } from './map';
import { createRandom } from './random';
import { randomPlan } from './randomPlan';
import { toiletDepth, VISIT } from './toiletVisit';
import type { Activity, Needs, NewResident, Resident, Stop } from './types';
import { isWearable, type Outfit, PAJAMAS, pickOutfit } from './wardrobe';

export const MAX_RESIDENTS = 400;
/** A simulação anda em passos fixos de 0,1 s, seja qual for o FPS da tela. */
export const STEP_SECONDS = 0.1;

/** Distância mínima da borda da sala onde alguém para. */
const WALL_MARGIN = 75;
const WALK_SPEED = 60; // unidades por segundo
export const RUN_SPEED = 145;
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

/** Onde se espera o armário: dos dois lados dele, sem ficar no caminho de quem sai. */
const QUEUE = { from: 28, to: 58, near: 30, deep: 74 };

/** Segundos de cada turno na roda, no filtro ou no registro: longo, porque o caminho até lá também costuma ser. */
const WORK_SECONDS = { least: 45, extra: 45 };
/** Chance de quem está sem ter o que fazer ir trabalhar em uma roda, na água ou na cozinha, em vez de uma sala vazia. */
const WORK_CHANCE = 0.25;

/** Segundos para pegar algo na geladeira. É fixo: a porta e a mão seguem este relógio (Kitchen.ts). */
export const FRIDGE_SECONDS = 3.6;
/** Quem cozinha gasta uma parte pondo a comida na frigideira e outra tirando: ver PAN_SECONDS, em Kitchen.ts. */
const COOK_SECONDS = { least: 8, extra: 6 };
/** Segundos para pôr a comida no buffet. Também é fixo: a pose tem começo e fim. */
export const SERVE_SECONDS = 2.8;
/** Por módulo de cozinha: um na geladeira, um na chapa e um no buffet. */
const KITCHEN_GUESTS = 3;
/** Segundos à mesa, comendo. */
const EAT_SECONDS = { least: 12, extra: 6 };
/** Segundos para se sentar ou se levantar da cadeira. */
const SIT_SECONDS = 1.2;

/** Segundos no bebedouro. É fixo: a pose e o jato seguem este relógio (Fountain.ts). */
export const DRINK_SECONDS = 7;
/** Chance de quem vai escolher o que fazer passar antes no bebedouro, se houver um livre. */
const DRINK_CHANCE = 0.15;
/** O mesmo, para o banheiro. Quem mais o limita é a fila: há um só, na sala de água maior. */
const TOILET_CHANCE = 0.15;

/** Necessidade que cada atividade recupera. Ficar à toa, beber água, ir ao banheiro ou trabalhar não recupera nenhuma. */
export const NEED_OF: Partial<Record<Activity, keyof Needs>> = {
  sleep: 'energy',
  party: 'fun',
  eat: 'food',
};

/** O Red escolhe entre as salas mais próximas, para não lotar sempre a mesma. */
const NEARBY_ROOMS = 4;

const DECAY_PER_SECOND: Needs = { food: 0.45, energy: 0.3, fun: 0.4 };
const RECOVERY_PER_SECOND = 9;

const bedsOf = (room: Room): Spot[] => spotsOf(room.modules).filter(({ kind }) => kind !== 'closet');

/** Onde se faz isto por conta própria. Comer é na cozinha, à mesa. */
const offers = (room: Room, activity: Activity) => (
  activity === 'eat' ? hasDiner(room.activity) : room.activity === activity
);

/** Quantos Reds uma sala recebe por conta própria. O jogador pode mandar mais. Quem come não conta como quem cozinha. */
const capacityOf = (room: Room, eating: boolean): number => (
  eating ? room.modules * STOOLS.length :
  room.activity === 'sleep' ? bedsOf(room).length : room.activity === 'cook' ? room.modules * KITCHEN_GUESTS : workSpotsOf(room.activity, room.modules).length || Infinity
);

const clamp = (value: number) => Math.min(100, Math.max(0, value));

/** Meio do módulo da mesa, a partir do ponto em que se deixa o caminho comum da sala para ir a uma cadeira dela. */
const tableOf = (kind: SpotKind, x: number) => (isStool(kind) ? x - STOOL_PATHS[kind][0]!.x : x);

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

    const rooms = this.layout.rooms.filter(({ locked }) => !locked);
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
      meal: null,
      cooked: false,
      changing: null,
      waited: 0,
      dayOutfit: data.look.outfit,
      leavingBed: false,
      stool: null,
      tableAt: 0,
      tucked: 0,
      seated: 0,
      previousSeated: 0,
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
      sentTo: null,
      route: [],
      state: 'moving',
      remaining: 0,
      elapsed: 0,
    };
    this.residents.push(resident);
    this.startNextActivity(resident);
    return resident;
  }

  find(id: number): Resident | undefined {
    return this.residents.find((resident) => resident.id === id);
  }

  /** Sala neste ponto do mapa em que este Red pode entrar, ou null: trancada, sem caminho ou fora das salas. */
  openRoomAt(id: number, x: number, floor: number): Room | null {
    const resident = this.find(id);
    const { layout } = this;
    if (!resident || x < 0 || x >= WORLD_WIDTH || floor < 0 || floor >= FLOORS) return null;
    const room = layout.roomAt(x, floor);
    if (!room || room.locked) return null;
    return layout.reachable({ x: resident.x, floor: Math.round(resident.floor) }, { x, floor }) ? room : null;
  }

  /**
   * O jogador manda um Red para a sala deste ponto. Ele larga o que está fazendo e vai a pé, fazer o que a
   * sala oferece. Devolve false, sem mudar nada, se ele não puder entrar lá.
   */
  send(id: number, x: number, floor: number): boolean {
    const room = this.openRoomAt(id, x, floor);
    const resident = this.find(id);
    if (!room || !resident) return false;
    const { layout } = this;
    const leaving = resident.changing === 'daywear';
    // No banheiro, primeiro termina: levanta-se, abre a porta e sai.
    if (resident.spot === 'toilet' && resident.state === 'doing' && resident.elapsed >= VISIT.enter.from) {
      resident.sentTo = { x: room.left + room.width / 2, floor: room.floor };
      return true;
    }
    // Já está lá, ou a caminho: não recomeça. Quem só foi beber água ou ao banheiro obedece, e vai trabalhar.
    if (!leaving && resident.activity !== 'drink' && resident.activity !== 'toilet' && layout.roomAt(resident.targetX, resident.targetFloor) === room) return true;

    if (resident.look.outfit !== PAJAMAS) {
      resident.changing = null;
      this.startNextActivity(resident, room);
      return true;
    }
    // De pijama ninguém sai do quarto: antes, o armário.
    const here = layout.roomAt(resident.x, resident.floor)!;
    resident.sentTo = here === room ? null : { x: room.left + room.width / 2, floor: room.floor };
    if (here === room) this.goToBed(resident, room);
    else if (!leaving) this.wakeUp(resident, here);
    return true;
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
      resident.previousSeated = resident.seated;
      this.updateNeeds(resident);
      if (resident.changing && resident.spot !== 'closet') this.takeCloset(resident);
      if (resident.state === 'moving') this.move(resident);
      else if (resident.state === 'waiting') resident.waited += STEP_SECONDS;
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
    if (resident.stool) {
      if (resident.stool === resident.spot) this.takeSeat(resident, resident.stool);
      else this.leaveTable(resident, resident.stool);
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
      if (isStool(spot)) {
        resident.stool = spot;
        resident.tableAt = tableOf(spot, resident.targetX);
        return;
      }
      if (resident.changing) {
        resident.state = spot === 'closet' ? 'doing' : 'waiting';
        resident.remaining = CHANGE.seconds;
        resident.elapsed = 0;
        return;
      }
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
      if (spot === 'fridge') resident.meal = FOOD_IDS[Math.floor(this.random() * FOOD_IDS.length)]!;
      if (spot === 'buffet' && resident.activity === 'eat') {
        resident.meal = FOOD_IDS[Math.floor(this.random() * FOOD_IDS.length)]!;
        resident.cooked = true;
      }
      resident.remaining = this.secondsAt(spot);
      resident.elapsed = 0;
    }
  }

  /** Contorna a mesa, até ficar entre ela e a cadeira, e se senta. */
  private takeSeat(resident: Resident, stool: StoolKind): void {
    const length = pathLength(STOOL_PATHS[stool]);
    if (resident.tucked < length) {
      this.followPath(resident, stool, length);
      return;
    }
    resident.seated = approach(resident.seated, 1, STEP_SECONDS / SIT_SECONDS);
    if (resident.seated < 1) return;
    resident.state = 'doing';
    resident.remaining = EAT_SECONDS.least + this.random() * EAT_SECONDS.extra;
    resident.elapsed = 0;
  }

  /** Levanta e refaz o caminho de volta, para não atravessar a mesa. Só depois segue viagem. */
  private leaveTable(resident: Resident, stool: StoolKind): void {
    if (resident.seated > 0) {
      resident.seated = approach(resident.seated, 0, STEP_SECONDS / SIT_SECONDS);
      return;
    }
    this.followPath(resident, stool, 0);
    if (resident.tucked === 0) resident.stool = null;
  }

  private followPath(resident: Resident, stool: StoolKind, to: number): void {
    const { x, depth } = resident;
    resident.tucked = approach(resident.tucked, to, WALK_SPEED * STEP_SECONDS);
    const point = pointAlong(STOOL_PATHS[stool], resident.tucked);
    resident.x = resident.tableAt + point.x;
    resident.depth = point.depth;
    resident.walked += Math.hypot(resident.x - x, resident.depth - depth);
  }

  private secondsAt(spot: SpotKind | null): number {
    if (spot === 'fridge') return FRIDGE_SECONDS;
    if (spot === 'buffet') return SERVE_SECONDS;
    if (spot === 'fountain') return DRINK_SECONDS;
    if (spot === 'toilet') return VISIT.seconds;
    if (!spot || spot === 'lower' || spot === 'upper') return this.between(4, 9);
    const { least, extra } = spot === 'stove' ? COOK_SECONDS : WORK_SECONDS;
    return least + this.random() * extra;
  }

  /**
   * Trajeto em três partes: vai de frente (ou de costas) até a faixa de travessia,
   * cruza a sala de lado e, chegando ao ponto, entra até a profundidade final.
   */
  private walk(resident: Resident, x: number, finalDepth: number): void {
    // Ninguém corre com a comida na mão.
    const stride = (resident.running && !resident.meal ? RUN_SPEED : WALK_SPEED) * STEP_SECONDS;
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
    // Na roda, corre sem sair do lugar: a distância move as pernas, como em qualquer corrida.
    if (resident.spot === 'wheel') resident.walked += RUN_SPEED * STEP_SECONDS;
    // Diante do armário só se troca de roupa: estar lá não recupera nada.
    // E comer é só à mesa: pegar a comida ou esperar por ela, não
    if (!resident.changing && (resident.activity !== 'eat' || resident.stool)) {
      const need = NEED_OF[resident.activity];
      if (need) resident.needs[need] = clamp(resident.needs[need] + RECOVERY_PER_SECOND * STEP_SECONDS);
    }
    resident.remaining -= STEP_SECONDS;
    resident.elapsed += STEP_SECONDS;
    // Na metade do tempo na chapa, a comida fica pronta
    if (resident.spot === 'stove' && resident.elapsed >= resident.remaining) resident.cooked = true;
    if (resident.changing) this.change(resident);
    if (resident.spot === 'toilet') this.visitToilet(resident);
    if (resident.remaining > 0) return;
    const room = this.layout.roomAt(resident.x, resident.floor)!;
    if (resident.changing === 'nightwear') {
      this.goToBed(resident, room);
    } else if (this.isAsleep(resident)) {
      this.wakeUp(resident, room);
    } else if (resident.activity === 'cook' && !resident.changing && resident.spot !== 'buffet') {
      this.goToKitchen(resident, room);
    } else if (resident.activity === 'eat' && !resident.stool) {
      if (resident.meal) this.goToTable(resident, room);
      else this.goToBuffet(resident, room);
    } else {
      resident.changing = null;
      this.startNextActivity(resident);
    }
  }

  /** Entra, senta-se, toma banho e sai, no relógio da visita. Se o jogador o chamou, levanta-se logo e pula o banho. */
  private visitToilet(resident: Resident): void {
    const { sentTo, elapsed } = resident;
    if (sentTo && elapsed >= VISIT.sit.to && elapsed < VISIT.rise.from) resident.elapsed = VISIT.rise.from;
    else if (sentTo && elapsed >= VISIT.rise.to && elapsed < VISIT.bathe.to) resident.elapsed = VISIT.bathe.to;
    if (resident.elapsed !== elapsed) resident.remaining = VISIT.seconds - resident.elapsed;
    const { depth } = resident;
    resident.depth = toiletDepth(resident.elapsed);
    resident.walked += Math.abs(resident.depth - depth);
  }

  /** Recua para as portas abrirem e, no alto do salto, já está com a outra roupa. */
  private change(resident: Resident): void {
    resident.depth = changingDepth(resident.elapsed);
    const outfit = resident.changing === 'nightwear' ? PAJAMAS : resident.dayOutfit;
    // A folga é da soma dos passos de 0,1 s, que não dá um número redondo
    if (resident.elapsed > CHANGE.dress - 0.01 && resident.look.outfit !== outfit) this.dress(resident, outfit);
  }

  private wakeUp(resident: Resident, room: Room): void {
    // Sorteia ao acordar, e vale até dormir de novo, mesmo que faça outras coisas no caminho.
    resident.running = this.random() < RUN_CHANCE;
    // Já escolhe a roupa: o modo de imagens precisa de tempo para fotografá-la antes da troca.
    resident.dayOutfit = pickOutfit(resident.look.gender, resident.dayOutfit, this.random);
    this.goToCloset(resident, room, 'daywear');
  }

  /** Diante do armário, a atividade da sala é dormir, mas ninguém dorme. */
  private isAsleep({ state, activity, spot }: Resident): boolean {
    return state === 'doing' && activity === 'sleep' && spot !== 'closet';
  }

  /** `ordered`: a sala que o jogador escolheu. Sem ela, quem escolhe é o próprio Red. */
  private startNextActivity(resident: Resident, ordered: Room | null = null): void {
    const { sentTo } = resident;
    resident.sentTo = null;
    resident.meal = null;
    resident.cooked = false;
    const told = ordered ?? (sentTo && this.layout.roomAt(sentTo.x, sentTo.floor)) ?? null;
    if (!told && (this.goToToilet(resident) || this.goToDrink(resident))) return;
    const room = told ?? this.chooseRoom(resident);
    // Só come quem decidiu comer: quem o jogador manda para a cozinha vai cozinhar.
    if (!told && resident.activity === 'eat') {
      this.goToBuffet(resident, room);
      return;
    }
    // Se não há lugar para o que ele queria, faz o que a sala escolhida oferece.
    resident.activity = room.activity === 'glass' ? 'idle' : room.activity;
    // Ninguém se deita com a roupa do dia: antes da cama, o armário do mesmo quarto.
    if (hasCloset(room.activity)) {
      this.goToCloset(resident, room, 'nightwear');
      return;
    }
    if (room.activity === 'cook') {
      this.goToKitchen(resident, room);
      return;
    }
    const work = this.layout.workSpots(room);
    if (work.length) {
      const free = this.freeSpot(room, resident, work);
      if (free) {
        this.travel(resident, room, free.x, work.find(({ kind }) => kind === free.kind)!.depth, free.kind);
        return;
      }
      // O jogador o mandou para cá com todos os lugares ocupados: fica por perto, em pé.
      resident.activity = 'idle';
    }
    this.standIn(resident, room);
  }

  /**
   * De vez em quando, por conta própria, vai ao bebedouro livre mais perto. Quem acabou de tratar a água não bebe em
   * seguida (regra do dono), nem quem acabou de beber. Devolve se foi.
   */
  private goToDrink(resident: Resident): boolean {
    const { activity } = resident;
    if (activity === 'water' || activity === 'drink') return false;
    return this.stopBy(resident, 'drink', drinkSpotsOf, DRINK_CHANCE);
  }

  /** O mesmo, no banheiro. Vai quem acabou qualquer atividade, menos quem acabou de sair dele. */
  private goToToilet(resident: Resident): boolean {
    return resident.activity !== 'toilet' && this.stopBy(resident, 'toilet', toiletSpotsOf, TOILET_CHANCE);
  }

  /** Sorteia uma parada no lugar livre mais perto, entre os que `spotsIn` dá. */
  private stopBy(resident: Resident, activity: Activity, spotsIn: typeof drinkSpotsOf, chance: number): boolean {
    const { x, floor } = resident;
    const { layout } = this;
    const [nearest] = layout.rooms.filter(({ locked }) => !locked)
      .flatMap((room) => spotsIn(room.activity, room.modules).map((spot) => ({ ...spot, room, x: room.left + room.width / 2 + spot.x })))
      .filter((spot) => !this.isTaken(spot.room, resident, spot.x) && layout.reachable({ x, floor }, { x: spot.x, floor: spot.room.floor }))
      .sort((a, b) => this.distanceTo(a.room, resident) - this.distanceTo(b.room, resident));
    // O sorteio fica por último: sem lugar livre, nem acontece
    if (!nearest || this.random() >= chance) return false;
    resident.activity = activity;
    this.travel(resident, nearest.room, nearest.x, nearest.depth, nearest.kind);
    return true;
  }

  private distanceTo(room: Room, { x, floor }: Resident): number {
    return Math.abs(room.left + room.width / 2 - x) + Math.abs(room.floor - floor) * FLOOR_COST;
  }

  /** Vai para um ponto qualquer da sala, sem reservar lugar nenhum. */
  private standIn(resident: Resident, room: Room): void {
    const x = this.randomX(room);
    const [nearest, deepest] = this.layout.depthRange(x, room.floor);
    this.travel(resident, room, x, this.between(
      Math.max(LANES.from, nearest), Math.min(deepest, FREE_DEPTH[room.activity] ?? deepest),
    ));
  }

  /**
   * O próximo passo de quem cozinha: geladeira, chapa e buffet, nesta ordem. Com o lugar ocupado, espera: de mãos
   * vazias, por perto; com a comida, onde está, e tenta de novo no próximo passo. Não trava, porque o buffet sempre desocupa.
   */
  private goToKitchen(resident: Resident, room: Room): void {
    const { meal, cooked } = resident;
    const next: SpotKind = !meal ? 'fridge' : cooked ? 'buffet' : 'stove';
    const free = this.nearestFree(room, resident, ({ kind }) => kind === next);
    if (free) this.travel(resident, room, free.x, free.depth, next);
    else if (meal) resident.remaining = 0;
    else this.standIn(resident, room);
  }

  /** Quem veio comer: primeiro, o buffet. Com todos ocupados, espera por perto. */
  private goToBuffet(resident: Resident, room: Room): void {
    const free = this.nearestFree(room, resident, ({ kind }) => kind === 'buffet');
    if (free) this.travel(resident, room, free.x, free.depth, free.kind);
    else this.standIn(resident, room);
  }

  /** Com a comida na mão, uma cadeira. Se quem comia ali ainda está saindo, espera um passo, diante do buffet. */
  private goToTable(resident: Resident, room: Room): void {
    const free = this.nearestFree(room, resident, ({ kind, x }) => isStool(kind) && !this.residents.some((other) => (
      other !== resident && other.stool === kind && other.floor === room.floor && Math.abs(other.tableAt - tableOf(kind, x)) < 1)));
    if (free) this.travel(resident, room, free.x, free.depth, free.kind);
    else resident.remaining = 0;
  }

  /** O lugar livre mais perto: em uma sala grande, ninguém atravessa tudo com a comida na mão à toa. O `x` já é o do mapa. */
  private nearestFree(room: Room, resident: Resident, wanted: (spot: Spot) => boolean): (Spot & { depth: number }) | undefined {
    const middle = room.left + room.width / 2;
    const away = ({ x }: Spot) => Math.abs(x - resident.x);
    return this.layout.workSpots(room).map((spot) => ({ ...spot, x: middle + spot.x })).filter(wanted)
      .sort((a, b) => away(a) - away(b))
      .find(({ x }) => !this.isTaken(room, resident, x));
  }

  private chooseRoom(resident: Resident): Room {
    const crowd: Record<Activity, number> = { eat: 0, sleep: 0, party: 0, idle: 0, generate: 0, glass: 0, water: 0, cook: 0, drink: 0, toilet: 0 };
    for (const other of this.residents) {
      if (other !== resident) crowd[other.activity]++;
    }
    const before = resident.activity;
    resident.activity = chooseActivity(resident, { crowd, random: this.random });
    // Quem acabou de cozinhar não come em seguida, e quem acabou de comer faz outra coisa (regras do dono): os dois ficam
    // como quem não achou lugar.
    return this.pickRoom(resident, resident.activity === 'eat' && (before === 'cook' || before === 'eat'));
  }

  /** Vai para perto do armário com menos gente e, no empate, do mais próximo. Quem o usa, e quando, é com `takeCloset`. */
  private goToCloset(resident: Resident, room: Room, changing: 'nightwear' | 'daywear'): void {
    const middle = room.left + room.width / 2;
    const closets = closetsOf(room.modules).map((at) => {
      const x = middle + at;
      const queue = this.residents.filter((other) => other !== resident && other.changing && this.isAtCloset(room, x, other.targetX, other.targetFloor));
      return { x, queue: queue.length, away: Math.abs(x - resident.x) };
    }).sort((a, b) => a.queue - b.queue || a.away - b.away);
    const side = this.random() < 0.5 ? -1 : 1;
    const x = closets[0]!.x + side * this.between(QUEUE.from, QUEUE.to);
    resident.changing = changing;
    resident.waited = 0;
    this.travel(resident, room, x, this.between(QUEUE.near, QUEUE.deep));
  }

  /** A cama só é escolhida aqui, já de pijama: quem ainda está a caminho não segura lugar. */
  private goToBed(resident: Resident, room: Room): void {
    const bed = this.freeSpot(room, resident, bedsOf(room));
    const x = bed ? bed.x : this.randomX(room);
    const [, deepest] = this.layout.depthRange(x, room.floor);
    resident.changing = null;
    this.travel(resident, room, x, bed ? deepest : this.between(RUG.from, RUG.to), bed?.kind);
  }

  /** Este ponto fica no pedaço do quarto que é deste armário? `closet`: o x dele no mapa. */
  private isAtCloset(room: Room, closet: number, x: number, floor: number): boolean {
    const middle = room.left + room.width / 2;
    return this.layout.roomAt(x, floor) === room && middle + nearestTo(x - middle, closetsOf(room.modules)) === closet;
  }

  /** Se já está no quarto, o armário em que espera está livre e é a vez dele, reserva e vai até as portas. */
  private takeCloset(resident: Resident): void {
    const { x, floor, targetX, targetFloor, leavingBed, route } = resident;
    if (leavingBed || route.length > 0 || floor !== targetFloor) return;
    const room = this.layout.roomAt(targetX, targetFloor)!;
    if (this.layout.roomAt(x, floor) !== room) return;
    // Cada armário tem a sua fila: a dos vizinhos não conta.
    const middle = room.left + room.width / 2;
    const closet = middle + nearestTo(targetX - middle, closetsOf(room.modules));
    const here = (other: Resident) => this.isAtCloset(room, closet, other.targetX, other.targetFloor);
    for (const other of this.residents) {
      if (other === resident || other.floor !== floor) continue;
      // Quem acabou de se trocar ainda está saindo: entre os beliches e o armário não cabem dois.
      const inside = other.depth > BUNK.standing && this.isAtCloset(room, closet, other.x, floor);
      if (inside || (other.changing && here(other) && (other.spot === 'closet' || other.waited > resident.waited))) return;
    }
    resident.spot = 'closet';
    resident.targetX = closet;
    resident.targetDepth = CLOSET.reach;
    if (resident.state === 'waiting') {
      // Sai de onde está parado, sem voltar antes para a faixa de travessia.
      resident.state = 'moving';
      resident.lane = resident.depth;
      resident.onLane = true;
    }
  }

  /** Um visual novo, em vez de mexer no atual: é assim que o desenho percebe a troca. */
  private dress(resident: Resident, outfit: Outfit): void {
    resident.look = { ...resident.look, outfit };
  }

  private travel(resident: Resident, room: Room, x: number, depth: number, bed: SpotKind | null = null): void {
    // Quem é chamado no meio da escada do beliche também precisa descer antes.
    resident.leavingBed = resident.inBed > 0 || resident.climbed > 0;
    resident.spot = bed;
    resident.targetX = x;
    resident.targetFloor = room.floor;
    resident.targetDepth = depth;
    resident.lane = LANES.from + this.random() * (LANES.to - LANES.from);
    resident.onLane = false;
    resident.route = this.routeTo(resident, { x, floor: room.floor });
    resident.state = 'moving';
  }

  /** Quem está entre dois andares segue até um deles, a não ser que continue no mesmo elevador. */
  private routeTo({ x, floor }: Resident, to: Stop): Stop[] {
    const near = { x, floor: Math.round(floor) };
    const route = this.layout.route(near, to) ?? [];
    return floor === near.floor || route[0]?.x === x ? route : [near, ...route];
  }

  /** Se não houver lugar para o que ele queria, a atividade passa a ser a da sala escolhida. */
  private pickRoom(resident: Resident, refused: boolean): Room {
    const { x, floor, activity } = resident;
    const { layout } = this;
    const reachable = layout.rooms
      .filter((room) => layout.reachable({ x, floor }, { x: room.left, floor: room.floor }))
      .sort((a, b) => this.distanceTo(a, resident) - this.distanceTo(b, resident));
    const eaters = this.guestsByRoom(true);
    const crowd = this.guestsByRoom(false);
    const withSpace = (...wanted: Activity[]) => reachable.filter((room) => wanted.some((one) => {
      const eating = one === 'eat';
      return offers(room, one) && ((eating ? eaters : crowd).get(room) ?? 0) < capacityOf(room, eating);
    }));
    // Sem lugar para o que queria, trabalha onde houver vaga ou fica à toa em uma sala vazia, de vidro ou não. Se não houver
    // nada disso, vai a qualquer sala.
    const wanted = refused ? [] : withSpace(activity);
    const jobs = wanted.length ? [] : withSpace('generate', 'water', 'cook');
    const works = jobs.length > 0 && this.random() < WORK_CHANCE;
    const offered = [wanted, works ? jobs : [], withSpace('idle', 'glass'), reachable].find((rooms) => rooms.length)!;
    // Vai a outra sala, se houver: senão, quem acabou de acordar poderia se deitar ali mesmo de novo.
    const here = layout.roomAt(x, floor);
    const elsewhere = offered.filter((room) => room !== here);
    const nearby = (elsewhere.length ? elsewhere : offered).slice(0, NEARBY_ROOMS);
    const room = nearby[Math.floor(this.random() * nearby.length)]!;
    if (!wanted.length) resident.activity = room.activity;
    return room;
  }

  /**
   * Quantos Reds estão em cada sala, ou a caminho. Um quarto só recebe gente até o número de camas, e as
   * de trabalho, até o de lugares: senão, com poucos quartos, o aquário inteiro acabaria na fila do armário.
   */
  private guestsByRoom(eating: boolean): Map<Room, number> {
    const count = new Map<Room, number>();
    for (const { targetX, targetFloor, activity } of this.residents) {
      // Quem só foi beber água ou ao banheiro não ocupa vaga de quem trabalha
      if ((activity === 'eat') !== eating || activity === 'drink' || activity === 'toilet') continue;
      const room = this.layout.roomAt(targetX, targetFloor);
      if (room) count.set(room, (count.get(room) ?? 0) + 1);
    }
    return count;
  }

  /** Um destes lugares (camas, rodas...) que ninguém ocupa nem reservou, ou null se não houver. O `x` já é o do mapa. */
  private freeSpot(room: Room, resident: Resident, spots: Spot[]): Spot | null {
    const middle = room.left + room.width / 2;
    const free = spots.map(({ kind, x }) => ({ kind, x: middle + x })).filter(({ x }) => !this.isTaken(room, resident, x));
    return free[Math.floor(this.random() * free.length)] ?? null;
  }

  /** Alguém já ocupa ou reservou o lugar que fica neste ponto? */
  private isTaken(room: Room, resident: Resident, x: number): boolean {
    return this.residents.some((other) => other !== resident && other.spot
      && other.targetFloor === room.floor && other.targetX === x);
  }

  private sideAt({ x, floor }: Resident): 1 | -1 {
    const { left, width, modules } = this.layout.roomAt(x, floor)!;
    return ladderSide(x - left - width / 2, modules);
  }

  private randomX(room: Room): number {
    return room.left + WALL_MARGIN + this.random() * (room.width - WALL_MARGIN * 2);
  }

  private between(from: number, to: number): number {
    return from + this.random() * (to - from);
  }

  private randomNeed(): number {
    return 40 + this.random() * 60;
  }
}
