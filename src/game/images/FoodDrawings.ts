import type Phaser from 'phaser';
import type { Layout } from '../../sim/aquarium/layout.ts';
import { KITCHEN, KITCHEN_POSTS } from '../../sim/furniture/index.ts';
import type { Food } from '../../sim/residents/food.ts';
import { type Stove, stovesOf } from '../mechanisms/cooking.ts';
import { CHARACTER_SCALE, FRAME_WIDTH, frameAt, frameTime, moodIn, moodShown, ORIGIN_Y } from '../residents/characters.ts';
import { figureOf } from '../residents/poses/index.ts';
import type { Project, ResidentMotion } from '../residents/ResidentMotion.ts';
import { handsAt } from './hands.ts';
import { ImagePool } from './ImagePool.ts';
import { foodKey, loadFoods, PAN_KEY } from './residentSheet.ts';
import type { ResidentSprite } from './ResidentSprite.ts';

/** Ordem de pintura das frigideiras: quanto menor a distância do vidro, mais na frente. */
const PAN_DEPTH = 10 - KITCHEN.pan.depth / 100;

/** A comida nas mãos dos Reds e as frigideiras em cima da sanduicheira. */
export class FoodDrawings {
  readonly images: ImagePool;
  private readonly stoves: Stove[];
  private pansPlaced = false;

  constructor(private readonly scene: Phaser.Scene, layout: Layout, private readonly project: Project) {
    this.images = new ImagePool(scene);
    this.stoves = stovesOf(layout);
    loadFoods(scene).catch((error: unknown) => console.error('Não foi possível carregar as comidas', error));
  }

  /** As frigideiras, sempre em cima da chapa: basta pô-las uma vez. */
  placePans(): void {
    // A foto chega um pouco depois de o jogo abrir
    if (this.pansPlaced || !this.scene.textures.exists(PAN_KEY)) return;
    this.pansPlaced = true;
    for (const { x, floor } of this.stoves) {
      const place = this.project(x, floor, KITCHEN_POSTS.stove.depth, 0);
      const pan = this.scene.add.image(place.x, place.y, PAN_KEY).setOrigin(0.5, ORIGIN_Y);
      pan.setScale((FRAME_WIDTH * CHARACTER_SCALE * place.scale) / pan.width).setDepth(PAN_DEPTH);
    }
  }

  /** A comida não vai gravada na foto: seriam seis folhas por Red. Entra por cima, onde estão as mãos naquele quadro. */
  drawMeal(
    meal: Food,
    { resident, cycle, screen: { x, y, scale } }: ResidentMotion,
    { clip, image, look, part }: ResidentSprite,
  ): void {
    const key = foodKey(meal, resident.cooked);
    if (!clip || !this.scene.textures.exists(key)) return;
    const held = handsAt(clip, frameTime(clip, frameAt(clip, cycle)), moodShown(look, clip, moodIn(part)), figureOf(look), look.pregnant);
    if (!held) return;
    const food = this.images.take(key);
    const size = CHARACTER_SCALE * scale;
    food.setScale((FRAME_WIDTH * size) / food.width);
    food.setPosition(x + (image.flipX ? -held.x : held.x) * size, y - held.y * size);
    // De costas, o corpo esconde a comida
    food.setDepth(image.depth + (held.front ? 0.001 : -0.001));
  }
}
