import type Phaser from 'phaser';

/**
 * Imagens reaproveitadas de um quadro para outro. Criar e jogar fora dezenas de imagens 60 vezes por segundo daria trabalho
 * ao coletor de lixo do navegador, e o jogo engasgaria em um PC fraco.
 *
 * Uso, a cada quadro: `start()`, um `take()` para cada imagem de que se precisa e `finish()`, que esconde as que sobraram.
 */
export class ImagePool {
  private readonly images: Phaser.GameObjects.Image[] = [];
  private used = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  /** Começa um quadro: todas as imagens voltam a estar livres. */
  start(): void {
    this.used = 0;
  }

  /** Uma imagem livre, já com esta foto e visível. */
  take(key: string, frame?: string): Phaser.GameObjects.Image {
    let image = this.images[this.used];
    if (!image) this.images.push(image = this.scene.add.image(0, 0, '__DEFAULT'));
    this.used++;
    return image.setTexture(key, frame).setVisible(true);
  }

  /** Esconde as que ninguém pegou neste quadro. */
  finish(): void {
    for (let i = this.used; i < this.images.length; i++) this.images[i]!.setVisible(false);
  }
}
