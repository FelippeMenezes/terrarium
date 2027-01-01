import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { FACTORY, FACTORY_POSTS } from '../../sim/furniture/index.ts';
import { approach, smooth } from '../../sim/math.ts';
import type { Resident } from '../../sim/types.ts';

// O que se mexe na fábrica de armas: o robô, que se esquiva do soco, e o drone, que voa. Aqui ficam só as contas. As poses do Red
// (poses/factoryWork.ts) e os dois modos de desenho leem as mesmas curvas: é o que faz o soco passar no vazio e o olhar seguir o drone.
//
// `t`: ponto da tarefa, de 0 a 1.

/** O soco: 0 = mão na guarda; 1 = braço esticado, onde estava a cabeça do robô. */
export const punchAt = (t: number) => smooth(t, 0.43, 0.5) * (1 - smooth(t, 0.57, 0.68));
/** O robô: de 0 a 1, ergue a guarda; de 1 a 2, abaixa e tira a cabeça do caminho, como um boxeador. Volta antes do fim. */
export const dodgeAt = (t: number) => smooth(t, 0.08, 0.2) * (1 - smooth(t, 0.84, 0.96))
  + smooth(t, 0.36, 0.45) * (1 - smooth(t, 0.64, 0.76));

/** Quanto o drone sobe: acima da cabeça dos Reds, e longe do teto, porque só tem 5 segundos para ir e voltar. */
export const FLIGHT_TOP = 128;
/** A altura do drone acima do chão. No alto, balança um pouco, como um de verdade. */
export const flightAt = (t: number) => {
  const up = smooth(t, 0.1, 0.42) * (1 - smooth(t, 0.55, 0.88));
  return FLIGHT_TOP * up - 3 * smooth(up, 0.8, 1) * (1 - Math.cos((t - 0.5) * 44)) / 2;
};
/** A força das hélices, de 0 a 1: ligam antes de subir e param depois de pousar. */
export const spinAt = (t: number) => (t > 0.04 && t < 0.92 ? 1 : 0);

/** O robô e o drone de uma fábrica. `dodge`: ver dodgeAt; `height`: a do drone; `spin`: a força das hélices; `blades`: o giro delas. */
export interface FactoryUnit { room: Room; x: number; floor: number; dodge: number; height: number; spin: number; blades: number }
type Visitor = Pick<Resident, 'spot' | 'state' | 'targetX' | 'targetFloor' | 'elapsed'>;

/** Em quantos milissegundos o robô acompanha a luta. */
const FOLLOW = 45;
/** Por segundo: o robô que baixa a guarda sozinho, o drone que pousa sozinho, e as hélices que ligam ou param. */
const [RELAX, LANDING, SPIN_UP] = [2.2, 190, 3.5];
/** Radianos por segundo das hélices. */
const BLADE_SPEED = 38;

export const factoryUnitsOf = (layout: Layout): FactoryUnit[] => layout.rooms
  .filter(({ activity }) => activity === 'factory')
  .map((room) => ({ room, x: room.left + room.width / 2, floor: room.floor, dodge: 0, height: 0, spin: 0, blades: 0 }));

/**
 * Move o robô e o drone. `turn`: quantos segundos dura um turno; quem fica mais que isso repete o gesto. `late`: segundos que ainda faltam para
 * o próximo passo da simulação, para andar junto com o Red, que também é suavizado. Devolve se algum se mexeu.
 */
export function moveFactory(units: readonly FactoryUnit[], residents: readonly Visitor[], delta: number, turn: number, late = 0): boolean {
  let moving = false;
  const seconds = delta / 1000;
  for (const unit of units) {
    const timeOf = (task: 'spar' | 'fly'): number | null => {
      const visitor = residents.find(({ spot, state, targetX, targetFloor }) => spot === task && state === 'doing'
        && targetFloor === unit.floor && Math.abs(targetX - unit.x - FACTORY_POSTS[task].x) < 1);
      return visitor ? (Math.max(0, visitor.elapsed - late) / turn) % 1 : null;
    };
    const { dodge, height, spin } = unit;
    const [fight, flight] = [timeOf('spar'), timeOf('fly')];
    // Quem é chamado no meio vai embora: o robô baixa a guarda, e o drone pousa, sozinhos
    unit.dodge = fight === null ? approach(dodge, 0, RELAX * seconds) : dodge + (dodgeAt(fight) - dodge) * (1 - Math.exp(-delta / FOLLOW));
    unit.height = approach(height, flight === null ? 0 : flightAt(flight), LANDING * seconds);
    unit.spin = approach(spin, unit.height > 0 || (flight !== null && spinAt(flight)) ? 1 : 0, SPIN_UP * seconds);
    if (unit.spin > 0) unit.blades = (unit.blades + unit.spin * BLADE_SPEED * seconds) % (Math.PI * 2);
    if (Math.abs(unit.dodge) < 0.001) unit.dodge = 0;
    moving ||= unit.dodge !== dodge || unit.height !== height || unit.spin > 0;
  }
  return moving;
}

/** Onde estava a frente da cabeça do robô: é ali que o soco passa. */
export const ROBOT_FACE = { x: FACTORY.robot.x + 3, y: 78, depth: FACTORY.robot.depth };
