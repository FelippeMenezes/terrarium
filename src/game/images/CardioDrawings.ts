import type Phaser from 'phaser';
import { MODULE_WIDTH } from '../../sim/aquarium/map.ts';
import { CARDIO } from '../../sim/furniture/index.ts';
import type { CardioUnit } from '../mechanisms/cardioMachines.ts';
import { CardioShapes, MARK_GAP } from '../mechanisms/cardioShapes.ts';
import { onPlace, type Placed } from '../mechanisms/SolidBuilder.ts';
import { CLIPS, frameAt, frameTime } from '../residents/characters.ts';
import type { Project } from '../residents/ResidentMotion.ts';
import { addMeshPhoto, facesOf, layerAt, type Shot, show } from './meshPhoto.ts';

// A esteira e a bicicleta, no modo de imagens: as mesmas malhas do 3D, fotografadas (meshPhoto.ts) na primeira vez que cada posição aparece.

/** Quantas posições dos riscos da tira têm foto, até um ocupar o lugar do seguinte. */
const SLIDES = 8;
/** Uma foto da bicicleta para cada foto do Red: com outras, entre duas delas o pedal sairia do pé. */
const TURNS = CLIPS.pedal.length;

export class CardioDrawings {
  private readonly shapes = new CardioShapes();
  private readonly shots = new Map<string, Shot>();
  private readonly drawings: { unit: CardioUnit; belt: Phaser.GameObjects.Image; bike: Phaser.GameObjects.Image }[];

  constructor(private readonly scene: Phaser.Scene, units: readonly CardioUnit[], private readonly project: Project) {
    const add = (depth: number) => scene.add.image(0, 0, '__DEFAULT').setOrigin(0).setDepth(layerAt(depth)).setVisible(false);
    // As duas ficam atrás de quem treina
    this.drawings = units.map((unit) => ({ unit, belt: add(CARDIO.treadmill.depth), bike: add(CARDIO.bike.depth) }));
  }

  /** Mostra as fotos do instante de agora. */
  draw(visible: Phaser.Geom.Rectangle): void {
    for (const { unit, belt, bike } of this.drawings) {
      const at = this.project(unit.x, unit.floor, 0, 0);
      const wide = MODULE_WIDTH / 2;
      const shown = at.x - wide < visible.right && at.x + wide > visible.left && at.y - 200 < visible.bottom && at.y > visible.top;
      for (const image of [belt, bike]) image.setVisible(shown);
      if (!shown) continue;
      const slide = Math.floor(((unit.belt % MARK_GAP) / MARK_GAP) * SLIDES);
      show(belt, this.shot(`belt-${slide}`, unit, () => this.shapes.placed({ belt: (slide / SLIDES) * MARK_GAP, crank: 0 }).belt));
      const turn = frameAt('pedal', unit.crank) % TURNS;
      show(bike, this.shot(`bike-${turn}`, unit, () => this.shapes.placed({ belt: 0, crank: frameTime('pedal', turn) }).bike));
    }
  }

  /** A foto com este nome. `place` só roda na primeira vez. */
  private shot(name: string, { x, floor }: CardioUnit, place: () => Placed[]): Shot {
    const key = `cardio-${name}-${floor}-${Math.round(x)}`;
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
