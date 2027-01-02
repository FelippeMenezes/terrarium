import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { CARDIO, CARDIO_POSTS, type CardioTask } from '../../sim/furniture/index.ts';
import type { Resident } from '../../sim/types.ts';
import { paceOf, wheelSpeed } from '../../sim/world/pace.ts';
import { CARDIO_SECONDS } from '../../sim/world/settings.ts';
import { curve, loop, TAU } from '../residents/poses/curves.ts';

// O que se mexe na sala de cardio: a tira da esteira, os pedais e a roda da bicicleta. Aqui ficam só as contas. O lugar e a pose do Red
// (ResidentMotion.ts e poses/cardioWork.ts) e os dois modos de desenho leem as mesmas: é o que mantém os pés nos pedais e na tira.

const { treadmill, bike } = CARDIO;

/** O alto da tira, onde se pisa, e a altura da sola no pedal mais baixo. */
export const BELT_TOP = treadmill.radius * 2;
/** Meia grossura de um pedal. */
export const PEDAL_HALF = 1;
const PEDAL_LOW = bike.axle - bike.arm + PEDAL_HALF;

/**
 * Onde o Red fica em cima de cada aparelho, a partir do posto dele. `hop`: a altura do pulinho para subir. `aloft`: quanto dessa altura não tem chão
 * embaixo (a sombra continua no piso).
 */
export const PERCH: Record<CardioTask, { depth: number; height: number; hop: number; aloft: number }> = {
  treadmill: { depth: treadmill.depth - CARDIO_POSTS.treadmill.depth, height: BELT_TOP, hop: 5, aloft: 0 },
  bike: { depth: bike.depth - CARDIO_POSTS.bike.depth, height: PEDAL_LOW, hop: 15, aloft: PEDAL_LOW },
};
/** Milissegundos para subir ou descer. */
export const MOUNT = 320;

type Trainee = Pick<Resident, 'spot' | 'state'>;
type Runner = Pick<Resident, 'energy' | 'look'>;
/** Em que aparelho ele está, se estiver em um. */
export const machineOf = ({ spot, state }: Trainee): CardioTask | null =>
  (state === 'doing' && (spot === 'treadmill' || spot === 'bike') ? spot : null);
/** Está correndo na esteira (ou andando, se for grávida)? */
export const isOnTreadmill = (resident: Trainee): boolean => machineOf(resident) === 'treadmill';

/** Quem corre perde terreno para a esteira, quase cai dela, e dá um pique para voltar. Em unidades, a partir do meio; negativo = para trás. */
const DRIFT: readonly (readonly [number, number])[] = [[0.24, 0], [0.54, -17], [0.6, -17], [0.78, 4], [0.92, 0]];
/** A grávida anda, e fica sempre no mesmo lugar. */
export const driftAt = (seconds: number, { look }: Pick<Resident, 'look'>): number =>
  (look.pregnant ? 0 : curve(DRIFT, loop(seconds / CARDIO_SECONDS)));

/** Voltas do pedal por segundo, em média, e quanto isso varia: começa devagar, dispara no meio e volta a ficar devagar. */
const [CADENCE, SURGE] = [1.5, 0.5];
/** Quantas voltas os pedais já deram. O exausto pedala 20% mais devagar, como em tudo. */
export function crankAt(seconds: number, resident: Pick<Resident, 'energy'>): number {
  const surge = (SURGE * CARDIO_SECONDS * Math.sin((seconds / CARDIO_SECONDS) * TAU)) / TAU;
  return CADENCE * paceOf(resident) * (seconds - surge);
}

/** Os dois aparelhos de uma sala. `belt`: quanto a tira já andou; `speed`: por segundo; `crank`: voltas dos pedais, com 0 = pé esquerdo no alto. */
export interface CardioUnit { room: Room; x: number; floor: number; belt: number; speed: number; drift: number; crank: number; riding: boolean }
type Visitor = Trainee & Runner & Pick<Resident, 'targetX' | 'targetFloor' | 'elapsed'>;

export const cardioUnitsOf = (layout: Layout): CardioUnit[] => layout.rooms
  .filter(({ activity }) => activity === 'cardio')
  .flatMap((room) => layout.modulesOf(room).map((x) => ({ room, x, floor: room.floor, belt: 0, speed: 0, drift: 0, crank: 0, riding: false })));

/** Milissegundos para a tira pegar velocidade e para parar, e para os pedais soltos pararem. */
const [PUSHED, LOOSE, COAST] = [160, 420, 380];
/** Abaixo disto, parou: unidades por segundo e voltas. */
const [STOPPED, ARRIVED] = [1, 0.004];
/** Quanto a tira anda até voltar ao mesmo lugar. */
export const LOOP = 4 * treadmill.half + TAU * treadmill.radius;

/**
 * Move tudo. `late`: segundos que ainda faltam para o próximo passo da simulação, para andar junto com o Red, que também é suavizado. Quando ele
 * desce, a tira freia, e os pedais param no fim da volta, prontos para o próximo. Devolve se algo se mexeu.
 */
export function moveCardio(units: readonly CardioUnit[], residents: readonly Visitor[], delta: number, late = 0): boolean {
  let moving = false;
  for (const unit of units) {
    const userOf = (task: CardioTask) => residents.find((one) => machineOf(one) === task
      && one.targetFloor === unit.floor && Math.abs(one.targetX - unit.x - CARDIO_POSTS[task].x) < 1);
    const before = { belt: unit.belt, crank: unit.crank };

    const runner = userOf('treadmill');
    const goal = runner ? wheelSpeed(runner) : 0;
    unit.speed += (goal - unit.speed) * (1 - Math.exp(-delta / (runner ? PUSHED : LOOSE)));
    if (!runner && unit.speed < STOPPED) unit.speed = 0;
    const drift = runner ? driftAt(Math.max(0, runner.elapsed - late), runner) : 0;
    // O pé no chão anda com a tira. Se o corpo recua, é porque ela é mais rápida que as pernas
    const slip = runner ? drift - unit.drift : 0;
    unit.drift = drift;
    unit.belt = (unit.belt + Math.max(0, (unit.speed * delta) / 1000 - slip)) % LOOP;

    const rider = userOf('bike');
    unit.riding = !!rider;
    if (rider) unit.crank = crankAt(Math.max(0, rider.elapsed - late), rider);
    else if (unit.crank % 1) {
      const end = Math.ceil(unit.crank);
      unit.crank += (end - unit.crank) * (1 - Math.exp(-delta / COAST));
      if (end - unit.crank < ARRIVED) unit.crank = end;
    }
    moving ||= unit.belt !== before.belt || unit.crank !== before.crank;
  }
  return moving;
}

/** Um pedal, a partir do eixo: x para a frente e y para cima. `turns`: voltas, com 0 = no alto. */
export const pedalAt = (turns: number): { x: number; y: number } => (
  { x: Math.sin(turns * TAU) * bike.arm, y: Math.cos(turns * TAU) * bike.arm });
/** Quanto a ponta do pé e o pedal se erguem: caem quando o pé está atrás e sobem quando está na frente. */
export const pedalPitch = (turns: number): number => 0.22 * Math.sin(turns * TAU) - 0.1;

/**
 * Um ponto da tira, a partir do meio da esteira. `s`: quanto ele já andou: pelo alto, da frente para trás; em volta do rolo de trás; por baixo; e em
 * volta do da frente. `turn`: o giro da tira ali. null: embaixo, onde não se vê.
 */
export function beltAt(s: number): { x: number; y: number; turn: number } | null {
  const { half, radius } = treadmill;
  const at = ((s % LOOP) + LOOP) % LOOP;
  if (at <= half * 2) return { x: half - at, y: radius * 2, turn: 0 };
  const back = (at - half * 2) / radius;
  if (back < Math.PI) return { x: -half - Math.sin(back) * radius, y: radius + Math.cos(back) * radius, turn: back };
  const front = (LOOP - at) / radius;
  if (front < Math.PI) return { x: half + Math.sin(front) * radius, y: radius + Math.cos(front) * radius, turn: -front };
  return null;
}
