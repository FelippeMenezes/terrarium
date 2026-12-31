import type Phaser from 'phaser';
import type { Layout } from '../../sim/aquarium/layout.ts';
import { projectFlat } from '../images/flatView.ts';
import { SceneryImages } from '../images/SceneryImages.ts';
import type { ClosetDoors } from '../mechanisms/ClosetDoors.ts';
import type { Doors } from '../mechanisms/Doors.ts';
import type { Machinery } from '../mechanisms/Machinery.ts';
import type { Actor } from '../residents/Actor.ts';
import type { Place } from '../residents/ResidentMotion.ts';
import { floorY } from '../scenery/rooms.ts';
import type { View } from '../webgl/gl.ts';
import { Scenery3D } from '../world3d/Scenery3D.ts';
import type { Carry } from './Carry.ts';

/**
 * O cenário, seja qual for o modo de desenho. Com placa de vídeo, tudo é 3D (`Scenery3D`); sem ela, fotos paradas
 * (`SceneryImages`). O resto do jogo só conhece esta classe e não precisa saber qual das duas está valendo.
 */
export class AquariumMap {
  /** Só um dos dois existe. */
  private readonly scenery: Scenery3D | null;
  private readonly images: SceneryImages | null;
  private view: View = { x: 0, y: 0, width: 1, height: 1, distance: 1 };

  constructor(
    private readonly scene: Phaser.Scene, canvasMode: boolean, private readonly layout: Layout, doors: Doors,
    closetDoors: ClosetDoors, machinery: Machinery,
  ) {
    this.scenery = canvasMode ? null : new Scenery3D(scene.game.canvas, layout, doors, closetDoors, machinery);
    this.images = canvasMode
      ? new SceneryImages(scene, layout, doors, closetDoors, machinery, (x, floor, depth, height) =>
          projectFlat(layout, x, floor, depth, height),
        )
      : null;
  }

  /** `visible`: trecho do mapa que aparece na tela. `distance`: da câmera até o vidro. */
  update(visible: Phaser.Geom.Rectangle, distance: number): void {
    const { centerX: x, centerY: y, width, height } = visible;
    this.view = { x, y, width, height, distance };
    this.images?.update(visible);
  }

  /** Portas e máquinas do modo de imagens, depois de se saber quanto se mexeram. No 3D, é `drawScene` que as desenha. */
  drawMoving(visible: Phaser.Geom.Rectangle): void {
    this.images?.drawMoving(visible);
  }

  /** Só com placa de vídeo. */
  drawScene(actors: Actor[], carry: Carry | null): void {
    const { width, height } = this.scene.scale;
    this.scenery?.draw(this.view, width, height, this.scene.game.loop.actualFps, actors, carry);
  }

  /**
   * Onde desenhar quem está a certa distância do vidro. É a mesma perspectiva dos
   * shaders (PROJECT, em gl.ts): mais ao fundo, o ponto se aproxima do centro da tela e encolhe.
   */
  project(x: number, floor: number, depth: number, height = 0): Place {
    if (this.images) return projectFlat(this.layout, x, floor, depth, height);
    const { view } = this;
    const y = floorY(floor) - height;
    const far = depth / (view.distance + depth);
    return { x: x + (view.x - x) * far, y: y + (view.y - y) * far, scale: 1 - far };
  }
}
