import type { Layout } from '../../sim/aquarium/layout.ts';
import type { SpotKind } from '../../sim/furniture/index.ts';
import type { Resident } from '../../sim/types.ts';
import type { Tires } from '../../sim/world/tires.ts';
import type { Hatch } from '../../sim/world/WorldState.ts';
import { FRIDGE_SECONDS, SEARCH_SECONDS, SHIFT_SECONDS, STEP_SECONDS } from '../../sim/world/settings.ts';
import { type AtelierUnit, atelierUnitsOf, moveAtelier } from './atelierMachines.ts';
import { type CardioUnit, cardioUnitsOf, moveCardio } from './cardioMachines.ts';
import { type CircuitUnit, circuitUnitsOf, moveCircuit } from './circuitMachines.ts';
import { type Curtain, curtainsOf, drawCurtains } from './curtains.ts';
import { type FactoryUnit, factoryUnitsOf, moveFactory } from './factoryMachines.ts';
import { HatchLid } from './hatch.ts';
import { type Fountain, fountainsOf, runFountains } from './fountains.ts';
import { type FridgeDoor, fridgesOf, swingFridges } from './fridgeDoor.ts';
import { type GymUnit, gymUnitsOf, moveGym } from './gymMachines.ts';
import { fireRays, type GrowthRay, growthRaysOf } from './growthRay.ts';
import { moveRange, type RangeUnit, rangeUnitsOf } from './rangeMachines.ts';
import { moveStorage, type StorageUnit, storageUnitsOf } from './storageDoors.ts';
import { slideToilets, type Toilet, toiletsOf } from './toilets.ts';
import { turnValves, type Valve, valvesOf } from './valves.ts';
import { spinWheels, type Wheel, wheelsIn } from './wheels.ts';

/** O que estas máquinas precisam saber de cada Red. */
export type Operator = Pick<Resident, 'id' | 'spot' | 'state' | 'targetX' | 'targetFloor' | 'moduleAt' | 'remaining' | 'elapsed' | 'energy' | 'romance' | 'look'>;

/** Lugares em que há uma peça que se mexe. */
const MOVED_BY: ReadonlySet<SpotKind> = new Set<SpotKind>(['wheel', 'valve', 'fridge', 'fountain', 'toilet', 'bedside', 'drawer', 'tin', 'pills', 'ray', 'spar', 'fly', 'cut', 'sew', 'wire', 'lift', 'pull', 'rifle', 'bow', 'treadmill', 'bike', 'ropes', 'flip']);
/** Depois de uma travada longa, em milissegundos, não tenta recuperar tudo. */
const LONGEST_FRAME = 250;

/**
 * Tudo o que se mexe nas salas de trabalho: rodas, volantes, geladeiras, bebedouros e banheiros, os
 * móveis do depósito, as cortinas do quarto, o raio do laboratório, o robô e o drone da fábrica, a tesoura, a máquina de costura e as luzes do ateliê, os aparelhos da academia, os alvos do estande de tiro, a esteira e a bicicleta da sala de cardio, a corda e o pneu da de circuito e a tampa da entrada. É só visual, como as portas: a simulação decide quem usa o quê, e aqui se calcula o que o jogador vê. Os dois modos de desenho leem daqui.
 */
export class Machinery {
  readonly wheels: Wheel[];
  readonly valves: Valve[];
  readonly fridges: FridgeDoor[];
  readonly fountains: Fountain[];
  readonly toilets: Toilet[];
  readonly curtains: Curtain[];
  readonly storage: StorageUnit[];
  readonly rays: GrowthRay[];
  readonly factories: FactoryUnit[];
  readonly ateliers: AtelierUnit[];
  readonly gyms: GymUnit[];
  readonly ranges: RangeUnit[];
  readonly cardios: CardioUnit[];
  readonly circuits: CircuitUnit[];
  readonly lid: HatchLid;
  /** Algo se mexeu neste quadro. Se nada se mexe em lugar nenhum, o desenho nem é refeito. */
  moving = false;
  /** Quem está usando alguma máquina agora. A lista é reaproveitada, para não criar outra a cada quadro. */
  private readonly operators: Operator[] = [];

  /** `tires`: de que lado a simulação diz que está cada pneu da sala de circuito. */
  constructor(layout: Layout, hatch: Hatch, private readonly tires: Tires = new Map()) {
    this.wheels = wheelsIn(layout);
    this.valves = valvesOf(layout);
    this.fridges = fridgesOf(layout);
    this.fountains = fountainsOf(layout);
    this.toilets = toiletsOf(layout);
    this.curtains = curtainsOf(layout);
    this.storage = storageUnitsOf(layout);
    this.rays = growthRaysOf(layout);
    this.factories = factoryUnitsOf(layout);
    this.ateliers = atelierUnitsOf(layout);
    this.gyms = gymUnitsOf(layout);
    this.ranges = rangeUnitsOf(layout);
    this.cardios = cardioUnitsOf(layout);
    this.circuits = circuitUnitsOf(layout);
    this.lid = new HatchLid(layout, hatch);
  }

  /**
   * `delta`: milissegundos desde o quadro anterior. `now`: relógio do jogo, também em milissegundos. `progress`: de 0 a 1,
   * quanto do próximo passo da simulação já passou.
   */
  update(delta: number, residents: readonly Operator[], now: number, progress: number): void {
    const { operators } = this;
    // Uma passada só por todos os Reds: depois, cada máquina procura entre os poucos que estão trabalhando.
    operators.length = 0;
    for (const resident of residents) {
      if (resident.state === 'doing' && resident.spot && MOVED_BY.has(resident.spot)) operators.push(resident);
    }

    const time = Math.min(delta, LONGEST_FRAME);
    const changes = [
      spinWheels(this.wheels, operators, time),
      turnValves(this.valves, operators, now),
      swingFridges(this.fridges, operators, time, FRIDGE_SECONDS),
      runFountains(this.fountains, operators),
      slideToilets(this.toilets, operators, time),
      drawCurtains(this.curtains, operators, time),
      moveStorage(this.storage, operators, time, SEARCH_SECONDS),
      fireRays(this.rays, operators, time, now),
      moveFactory(this.factories, operators, time, SHIFT_SECONDS, (1 - progress) * STEP_SECONDS),
      moveAtelier(this.ateliers, operators, time, SHIFT_SECONDS, (1 - progress) * STEP_SECONDS),
      moveGym(this.gyms, operators, time, SHIFT_SECONDS, (1 - progress) * STEP_SECONDS),
      moveRange(this.ranges, operators, time, (1 - progress) * STEP_SECONDS),
      moveCardio(this.cardios, operators, time, (1 - progress) * STEP_SECONDS),
      moveCircuit(this.circuits, operators, this.tires, time, SHIFT_SECONDS, (1 - progress) * STEP_SECONDS),
    ];
    this.lid.update(progress);
    this.moving = this.lid.moving || changes.includes(true);
  }
}
