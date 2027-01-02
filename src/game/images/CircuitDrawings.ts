import type Phaser from 'phaser';
import { MODULE_WIDTH } from '../../sim/aquarium/map.ts';
import { CIRCUIT } from '../../sim/furniture/index.ts';
import { type CircuitUnit, tireAt } from '../mechanisms/circuitMachines.ts';
import { CircuitShapes } from '../mechanisms/circuitShapes.ts';
import { onPlace, type Placed } from '../mechanisms/SolidBuilder.ts';
import { CLIPS, frameAt, frameTime } from '../residents/characters.ts';
import type { Project } from '../residents/ResidentMotion.ts';
import { addMeshPhoto, facesOf, layerAt, type Shot, show } from './meshPhoto.ts';

// A corda e o pneu da sala de circuito, no modo de imagens: as mesmas malhas do 3D, fotografadas (meshPhoto.ts) na primeira vez que cada posição aparece.

/** Quantas posições do pneu têm foto, de um lado ao outro, e quantas da corda, entre o chão e as mãos. */
const [TIRES, HOLDS] = [36, 3];

export class CircuitDrawings {
  private readonly shapes = new CircuitShapes();
  private readonly shots = new Map<string, Shot>();
  private readonly drawings: { unit: CircuitUnit; ropes: Phaser.GameObjects.Image; tire: Phaser.GameObjects.Image }[];

  constructor(private readonly scene: Phaser.Scene, units: readonly CircuitUnit[], private readonly project: Project) {
    const add = (depth: number) => scene.add.image(0, 0, '__DEFAULT').setOrigin(0).setDepth(layerAt(depth)).setVisible(false);
    this.drawings = units.map((unit) => ({ unit, ropes: add(CIRCUIT.anchor.depth), tire: add(CIRCUIT.tire.depth) }));
  }

  /** Mostra a foto da posição de agora. */
  draw(visible: Phaser.Geom.Rectangle): void {
    for (const { unit, ropes, tire } of this.drawings) {
      const at = this.project(unit.x, unit.floor, 0, 0);
      const wide = MODULE_WIDTH / 2;
      const shown = at.x - wide < visible.right && at.x + wide > visible.left && at.y - 200 < visible.bottom && at.y > visible.top;
      for (const image of [ropes, tire]) image.setVisible(shown);
      if (!shown) continue;
      // A onda e o pneu usam o instante da foto que o Red mostra agora: senão, entre duas fotos, sairiam das mãos dele
      const wave = frameAt('ropes', unit.cycle);
      const hold = Math.round(unit.held * HOLDS);
      // No chão, a corda é sempre a mesma
      const still = hold === 0 ? 0 : wave;
      show(ropes, this.shot(`ropes-${hold}-${still}`, unit, () => this.shapes.placed(
        { tire: 0, held: hold / HOLDS, cycle: still / CLIPS.ropes.length }).ropes));
      const { flip } = unit.series;
      const thrown = flip === null ? null : tireAt(frameTime('flip', frameAt('flip', flip)));
      const part = thrown === null ? unit.tire : unit.way === 1 ? thrown : 1 - thrown;
      const step = Math.round(part * TIRES);
      show(tire, this.shot(`tire-${step}`, unit, () => this.shapes.placed({ tire: step / TIRES, held: 0, cycle: 0 }).tire));
    }
  }

  /** A foto com este nome. `place` só roda na primeira vez. */
  private shot(name: string, { x, floor }: CircuitUnit, place: () => Placed[]): Shot {
    const key = `circuit-${name}-${floor}-${Math.round(x)}`;
    const made = this.shots.get(key);
    if (made) return made;
    const { shapes } = this;
    const { numbers } = shapes;
    const faces = place().flatMap((one) => facesOf(
      shapes, one.part, (v) => onPlace(one, numbers[v * 3]!, numbers[v * 3 + 1]!, numbers[v * 3 + 2]!), one.light));
    const { shot } = addMeshPhoto(this.scene, key, faces, (point) => this.project(x + point.x, floor, point.depth, point.y));
    this.shots.set(key, shot);
    return shot;
  }
}
