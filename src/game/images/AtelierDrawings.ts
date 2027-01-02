import type Phaser from 'phaser';
import { ATELIER } from '../../sim/furniture/index.ts';
import { type AtelierUnit, GLOW_PARTS } from '../mechanisms/atelierMachines.ts';
import { AtelierShapes } from '../mechanisms/atelierShapes.ts';
import { onPlace, type Placed } from '../mechanisms/SolidBuilder.ts';
import type { Project } from '../residents/ResidentMotion.ts';
import { addMeshPhoto, type Face, facesOf, layerAt, type Shot, show } from './meshPhoto.ts';

// O que se mexe no ateliê, no modo de imagens: as mesmas malhas do 3D, fotografadas (meshPhoto.ts) na primeira vez que cada posição aparece.

/** Quantas posições de cada coisa têm foto: a tesoura, um ponto da máquina e as luzes. */
const [GAPES, STITCH_STEPS, GLOWS] = [8, 8, GLOW_PARTS * 2];

export class AtelierDrawings {
  private readonly shapes = new AtelierShapes();
  private readonly shots = new Map<string, Shot>();
  private readonly drawings: { unit: AtelierUnit; scissors: Phaser.GameObjects.Image; machine: Phaser.GameObjects.Image; lights: Phaser.GameObjects.Image }[];

  constructor(private readonly scene: Phaser.Scene, units: readonly AtelierUnit[], private readonly project: Project) {
    const add = (depth: number) => scene.add.image(0, 0, '__DEFAULT').setOrigin(0).setDepth(layerAt(depth)).setVisible(false);
    const { scissors, needle, costumes } = ATELIER;
    this.drawings = units.map((unit) => ({ unit, scissors: add(scissors.depth), machine: add(needle.depth), lights: add(costumes.tech.depth) }));
  }

  /** Mostra a foto da posição de agora. */
  draw(visible: Phaser.Geom.Rectangle): void {
    for (const { unit, scissors, machine, lights } of this.drawings) {
      const at = this.project(unit.x, unit.floor, 0, 0);
      const wide = unit.room.width / 2;
      const shown = at.x - wide < visible.right && at.x + wide > visible.left && at.y - 200 < visible.bottom && at.y > visible.top;
      for (const image of [scissors, machine, lights]) image.setVisible(shown);
      if (!shown) continue;
      const gape = Math.round(unit.gape * GAPES);
      show(scissors, this.shot(`scissors-${gape}`, unit, () => this.shapes.placed({ gape: gape / GAPES, stitches: 0, glow: 0 }).scissors));
      const stitch = Math.round(unit.stitches * STITCH_STEPS) % STITCH_STEPS;
      show(machine, this.shot(`machine-${stitch}`, unit, () => this.shapes.placed({ gape: 0, stitches: stitch / STITCH_STEPS, glow: 0 }).machine));
      const glow = Math.round((unit.glow / GLOW_PARTS) * GLOWS);
      show(lights, this.shot(`lights-${glow}`, unit, () => this.shapes.placed({ gape: 0, stitches: 0, glow: (glow / GLOWS) * GLOW_PARTS }).lights));
    }
  }

  /** A foto com este nome. `place` só roda na primeira vez. */
  private shot(name: string, { x, floor }: AtelierUnit, place: () => Placed[]): Shot {
    const key = `atelier-${name}-${floor}-${Math.round(x)}`;
    const made = this.shots.get(key);
    if (made) return made;
    const faces = place().flatMap((one) => this.facesOf(one));
    const { shot } = addMeshPhoto(this.scene, key, faces, (point) => this.project(x + point.x, floor, point.depth, point.y));
    this.shots.set(key, shot);
    return shot;
  }

  private facesOf(one: Placed): Face[] {
    const { shapes } = this;
    const { numbers } = shapes;
    return facesOf(shapes, one.part, (v) => {
      const point = onPlace(one, numbers[v * 3]!, numbers[v * 3 + 1]!, numbers[v * 3 + 2]!);
      // No 3D, a cabeça da máquina esconde o alto da agulha. Aqui a foto fica na frente dela, e por isso a agulha é cortada ali
      return one.part === shapes.needle ? { ...point, y: Math.min(point.y, ATELIER.machine.head) } : point;
    }, one.light);
  }
}
