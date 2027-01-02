import type Phaser from 'phaser';
import { MODULE_WIDTH } from '../../sim/aquarium/map.ts';
import { GYM } from '../../sim/furniture/index.ts';
import { barAt, type GymUnit, handleAt } from '../mechanisms/gymMachines.ts';
import { GymShapes } from '../mechanisms/gymShapes.ts';
import { onPlace, type Placed } from '../mechanisms/SolidBuilder.ts';
import { type Clip, frameAt, frameTime } from '../residents/characters.ts';
import type { Project } from '../residents/ResidentMotion.ts';
import { addMeshPhoto, facesOf, layerAt, type Shot, show } from './meshPhoto.ts';

// Os aparelhos da academia, no modo de imagens: as mesmas malhas do 3D, fotografadas (meshPhoto.ts) na primeira vez que cada altura aparece.

/** Quantas alturas da barra e do pegador têm foto. */
const [BARS, HANDLES] = [16, 18];
/** O instante da foto que o Red mostra agora. O aparelho usa o mesmo, e não o do relógio: senão, entre duas fotos, a barra sairia das costas dele. */
const shownAt = (clip: Clip, t: number): number => frameTime(clip, frameAt(clip, t));

export class GymDrawings {
  private readonly shapes = new GymShapes();
  private readonly shots = new Map<string, Shot>();
  private readonly drawings: { unit: GymUnit; bar: Phaser.GameObjects.Image; puller: Phaser.GameObjects.Image }[];

  constructor(private readonly scene: Phaser.Scene, units: readonly GymUnit[], private readonly project: Project) {
    const add = (depth: number) => scene.add.image(0, 0, '__DEFAULT').setOrigin(0).setDepth(layerAt(depth)).setVisible(false);
    // A barra fica atrás de quem a levanta. O pegador, um pouco à frente de quem puxa
    this.drawings = units.map((unit) => ({ unit, bar: add(GYM.bar.depth), puller: add(GYM.handle.depth - 4) }));
  }

  /** Mostra a foto da altura de agora. */
  draw(visible: Phaser.Geom.Rectangle): void {
    const { bar: { top, low }, handle } = GYM;
    for (const { unit, bar, puller } of this.drawings) {
      const at = this.project(unit.x, unit.floor, 0, 0);
      const wide = MODULE_WIDTH / 2;
      const shown = at.x - wide < visible.right && at.x + wide > visible.left && at.y - 200 < visible.bottom && at.y > visible.top;
      for (const image of [bar, puller]) image.setVisible(shown);
      if (!shown) continue;
      const { lift, pull: pulling } = unit.series;
      const barY = lift === null ? unit.bar : barAt(shownAt('lift', lift));
      const handleY = pulling === null ? unit.handle : handleAt(shownAt('pull', pulling));
      const step = Math.round(((barY - low) / (top - low)) * BARS);
      show(bar, this.shot(`bar-${step}`, unit, () => this.shapes.placed({ bar: low + (step / BARS) * (top - low), handle: handle.top }).bar));
      const pull = Math.round(((handleY - handle.low) / (handle.top - handle.low)) * HANDLES);
      const grip = handle.low + (pull / HANDLES) * (handle.top - handle.low);
      show(puller, this.shot(`puller-${pull}`, unit, () => this.shapes.placed({ bar: top, handle: grip }).puller));
    }
  }

  /** A foto com este nome. `place` só roda na primeira vez. */
  private shot(name: string, { x, floor }: GymUnit, place: () => Placed[]): Shot {
    const key = `gym-${name}-${floor}-${Math.round(x)}`;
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
