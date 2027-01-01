import type Phaser from 'phaser';
import {
  ACROSS, BEAM, beamPoint, BOLTS, boltOffset, CHEST, GLOW_PATCHES, type GrowthRay, HALOS, isSeen, LENS, type Point, RAY_COLORS,
} from '../mechanisms/growthRay.ts';
import type { Project } from '../residents/ResidentMotion.ts';
import { FLOOR_HEIGHT } from '../scenery/rooms.ts';
import type { Color } from '../webgl/color.ts';

/** A mesma conta de ResidentSprite: quanto mais longe do vidro, mais atrás. */
const layerAt = (depth: number) => 10 - depth / 100;
const packed = ([red, green, blue]: Color) => (red << 16) | (green << 8) | blue;
/** Onde o raio começa a aparecer: antes disso, o próprio canhão, visto por trás, o esconde. */
const EMERGES = 0.17;
/** Camadas de um clarão: cada uma menor que a de fora, e as luzes se somam. */
const LAYERS = 6;

interface Drawing { ray: GrowthRay; lamp: Phaser.GameObjects.Graphics; beam: Phaser.GameObjects.Graphics; drawnAt: number }

/** As luzes do canhão e o raio, no modo de imagens. As luzes são pintadas uma vez; o raio, só enquanto dispara. */
export class GrowthRayDrawings {
  private readonly drawings: Drawing[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly rays: readonly GrowthRay[], private readonly project: Project) {}

  draw(visible: Phaser.Geom.Rectangle): void {
    for (const ray of this.rays) {
      const { room, floor, power, beam, seed } = ray;
      const top = floor * FLOOR_HEIGHT;
      const shown = power > 0 && room.left < visible.right && room.left + room.width > visible.left
        && top < visible.bottom && top + FLOOR_HEIGHT > visible.top;
      const known = this.drawings.find((drawing) => drawing.ray === ray);
      if (!shown && !known) continue;
      const drawing = known ?? this.create(ray);
      drawing.lamp.setVisible(shown).setAlpha(power);
      drawing.beam.setVisible(shown && beam > 0).setAlpha(beam);
      if (shown && beam > 0 && drawing.drawnAt !== seed) this.drawBeam(drawing);
    }
  }

  private create(ray: GrowthRay): Drawing {
    const { scene } = this;
    const lamp = scene.add.graphics().setDepth(layerAt(LENS.depth)).setBlendMode('ADD');
    const beam = scene.add.graphics().setDepth(layerAt(CHEST.depth)).setBlendMode('ADD');
    const aside = ray.x - ray.room.left - ray.room.width / 2;
    for (const patch of GLOW_PATCHES) {
      const { corners, glow } = patch;
      if (isSeen(patch, aside)) lamp.fillStyle(packed(RAY_COLORS.light), glow).fillPoints(corners.map((corner) => this.at(ray, corner)), true);
    }
    // Mais fracos que no 3D: aqui o canhão é uma foto, e não esconde a luz que fica atrás dele
    this.halo(lamp, ray, { ...HALOS.cannon, strength: HALOS.cannon.strength * 0.5 }, RAY_COLORS.light);
    this.halo(lamp, ray, { ...HALOS.lens, strength: HALOS.lens.strength * 0.3 }, RAY_COLORS.light);
    const drawing = { ray, lamp, beam, drawnAt: -1 };
    this.drawings.push(drawing);
    return drawing;
  }

  /** Um ponto da sala, na tela. */
  private at({ x, floor }: GrowthRay, point: Point) {
    return this.project(x + point.x, floor, point.depth, point.y);
  }

  private halo(graphics: Phaser.GameObjects.Graphics, ray: GrowthRay, { at, radius, strength }: { at: Point; radius: number; strength: number }, color: Color): void {
    const { x, y, scale } = this.at(ray, at);
    for (let i = 1; i <= LAYERS; i++) {
      graphics.fillStyle(packed(color), (strength * 0.75) / LAYERS).fillCircle(x, y, radius * scale * (i / LAYERS) ** 1.4);
    }
  }

  private drawBeam(drawing: Drawing): void {
    const { ray, beam } = drawing;
    const { seed } = ray;
    drawing.drawnAt = seed;
    beam.clear();
    const aside = (part: number, off: number) => {
      const { x, y, depth } = beamPoint(part);
      return this.at(ray, { x: x + ACROSS.x * off, y: y + ACROSS.y * off, depth });
    };
    const ribbon = (half: number, color: Color, alpha: number) => beam.fillStyle(packed(color), alpha)
      .fillPoints([aside(EMERGES, -half), aside(EMERGES, half), aside(1, half), aside(1, -half)], true);
    for (let i = 1; i <= LAYERS; i++) ribbon((BEAM.glow * i) / LAYERS, RAY_COLORS.beam, 0.17);
    ribbon(BEAM.core, RAY_COLORS.core, 0.95);
    for (let bolt = 0; bolt < BOLTS.count; bolt++) {
      beam.lineStyle(BOLTS.half * 2, 0xff7864, 0.9).beginPath();
      for (let knot = 2; knot <= BOLTS.pieces; knot++) {
        const { x, y } = aside(knot / BOLTS.pieces, boltOffset(bolt, knot, seed) * BOLTS.reach);
        if (knot === 2) beam.moveTo(x, y);
        else beam.lineTo(x, y);
      }
      beam.strokePath();
    }
    this.halo(beam, ray, HALOS.chest, RAY_COLORS.beam);
    this.halo(beam, ray, { ...HALOS.chest, radius: HALOS.chest.radius * 0.35 }, RAY_COLORS.core);
  }
}
