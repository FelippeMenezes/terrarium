import type Phaser from 'phaser';
import { CARRIED_ALPHA, CHARACTER_SCALE, CLIPS, FRAME_HEIGHT, FRAME_WIDTH, GROUND, SELECTION_COLOR } from '../residents/characters.ts';
import { type Carry, GRIP } from '../scene/Carry.ts';
import { hex } from '../webgl/color.ts';
import { addPhoto, canvasOf } from './photo.ts';
import type { ResidentSprite } from './ResidentSprite.ts';

const CARRIED_SHEET = 'carried';

/** A imagem que o cursor carrega: a foto do Red pendurado, pintada toda de vermelho. */
export class CarriedPhoto {
  private image: Phaser.GameObjects.Image | null = null;
  /** De qual vez que foi pego é a imagem já pintada. */
  private painted: Carry | null = null;

  constructor(private readonly scene: Phaser.Scene) {}

  /** Segue o cursor. Pálida quando ali não se pode soltar o Red. */
  draw(carry: Carry | null, sprite: ResidentSprite | null): void {
    if (!carry || !sprite) {
      this.image?.setVisible(false);
      this.painted = null;
      return;
    }
    if (this.painted !== carry) this.paint(sprite);
    this.painted = carry;
    this.image!.setPosition(carry.x, carry.y).setRotation(carry.angle).setVisible(true)
      .setScale((FRAME_WIDTH * CHARACTER_SCALE * carry.scale) / this.image!.width)
      .setAlpha(carry.welcome ? CARRIED_ALPHA.welcome : CARRIED_ALPHA.refused);
  }

  /** Só na hora em que é pego: uma foto pequena, que não pesa na memória nem espera carregar. */
  private paint({ image: { texture } }: ResidentSprite): void {
    const { textures } = this.scene;
    const photo = textures.getFrame(texture.key, CLIPS.dangle.start);
    if (!photo) return;
    const { realWidth: width, realHeight: height } = photo;
    const context = textures.exists(CARRIED_SHEET) ? canvasOf(this.scene, CARRIED_SHEET).getContext('2d')!
      : addPhoto(this.scene, CARRIED_SHEET, width, height).context;
    context.globalCompositeOperation = 'source-over';
    context.clearRect(0, 0, width, height);
    context.drawImage(
      photo.source.image as CanvasImageSource, photo.cutX, photo.cutY, photo.cutWidth, photo.cutHeight,
      photo.x, photo.y, photo.cutWidth, photo.cutHeight,
    );
    // Apaga a sombra do chão, que é quase transparente, e deixa o Red de uma cor só.
    const pixels = context.getImageData(0, 0, width, height);
    const [red, green, blue] = hex(SELECTION_COLOR);
    const { data } = pixels;
    for (let i = 0; i < data.length; i += 4) {
      data[i] = red;
      data[i + 1] = green;
      data[i + 2] = blue;
      data[i + 3] = Math.max(0, (data[i + 3]! - 128) * 2);
    }
    context.putImageData(pixels, 0, 0);
    // Na frente de tudo, até da moldura (30). Gira em volta de onde o cursor segura.
    this.image ??= this.scene.add.image(0, 0, CARRIED_SHEET).setDepth(40).setOrigin(0.5, (GROUND - GRIP) / FRAME_HEIGHT);
  }
}
