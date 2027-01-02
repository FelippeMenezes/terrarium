import type Phaser from 'phaser';
import { MODULE_WIDTH } from '../../sim/aquarium/map.ts';
import { RANGE, RANGE_POSTS, RANGE_TASKS, type RangeTask } from '../../sim/furniture/index.ts';
import { type LaneView, type RangeUnit, viewOf } from '../mechanisms/rangeMachines.ts';
import { RangeShapes } from '../mechanisms/rangeShapes.ts';
import { onPlace, type Placed } from '../mechanisms/SolidBuilder.ts';
import type { Project } from '../residents/ResidentMotion.ts';
import { addMeshPhoto, facesOf, layerAt, type Shot, show } from './meshPhoto.ts';

// O estande de tiro, no modo de imagens: as mesmas malhas do 3D, fotografadas (meshPhoto.ts) na primeira vez que cada posição aparece.

/** Quantas posições da meia-volta do alvo têm foto, e de quanto em quanto (em radianos) o balanço dele muda de foto. */
const [TURNS, SWAY_STEP] = [8, 0.045];
/** Quantas rodadas têm furos diferentes. No 3D são mais (PATTERNS): aqui, cada uma custa fotos, e são até 12 raias no aquário. */
const ROUNDS = 2;

export class RangeDrawings {
  private readonly shapes = new RangeShapes();
  private readonly shots = new Map<string, Shot>();
  private readonly drawings: { unit: RangeUnit; task: RangeTask; target: Phaser.GameObjects.Image; thread: Phaser.GameObjects.Image; flash: Phaser.GameObjects.Image }[];

  constructor(private readonly scene: Phaser.Scene, units: readonly RangeUnit[], private readonly project: Project) {
    const add = (depth: number) => scene.add.image(0, 0, '__DEFAULT').setOrigin(0).setDepth(layerAt(depth)).setVisible(false);
    this.drawings = units.flatMap((unit) => RANGE_TASKS.map((task) => {
      const { depth } = RANGE_POSTS[task];
      // O clarão fica entre quem atira e o alvo
      return { unit, task, target: add(depth + RANGE.target.depth), thread: add(depth + RANGE.target.depth), flash: add(depth + RANGE.target.depth / 2) };
    }));
  }

  /** Mostra as fotos do instante de agora. */
  draw(visible: Phaser.Geom.Rectangle): void {
    for (const { unit, task, target, thread, flash } of this.drawings) {
      const at = this.project(unit.x, unit.floor, 0, 0);
      const wide = MODULE_WIDTH / 2;
      const shown = at.x - wide < visible.right && at.x + wide > visible.left && at.y - 200 < visible.bottom && at.y > visible.top;
      target.setVisible(shown);
      thread.setVisible(shown);
      flash.setVisible(shown && viewOf(task, unit.lanes[task]).flash);
      if (!shown) continue;
      const pattern = unit.lanes[task].pattern % ROUNDS;
      const now = viewOf(task, { ...unit.lanes[task], pattern });
      // De volta à frente, o outro lado é igual
      const turn = Math.round((now.spin / Math.PI) * TURNS) % TURNS;
      const sway = Math.round(now.sway / SWAY_STEP);
      const view: LaneView = { ...now, sway: sway * SWAY_STEP, spin: (turn / TURNS) * Math.PI };
      const holes = view.holes.length ? `${pattern}-${view.holes.length}` : 'clean';
      show(target, this.shot(`target-${turn}-${sway}-${holes}`, unit, task, () => this.shapes.placed(task, view).target));
      show(thread, this.shot('thread', unit, task, () => this.shapes.placed(task, view).thread));
      // A foto do Red, no tiro, é a do alto do coice
      if (view.flash) show(flash, this.shot('flash', unit, task, () => this.shapes.placed(task, { ...view, kick: 1 }).flash));
    }
  }

  /** A foto com este nome. `place` só roda na primeira vez. */
  private shot(name: string, { x, floor }: RangeUnit, task: RangeTask, place: () => Placed[]): Shot {
    const key = `range-${task}-${name}-${floor}-${Math.round(x)}`;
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
