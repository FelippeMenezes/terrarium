import type Phaser from 'phaser';
import { ELEVATORS, FLOORS, ROOMS, ROOMS_PER_FLOOR } from '../sim/map';
import { gradientTexture, HOUSE_ABOVE, HOUSE_DEPTH, HOUSE_SIDE, houseTexture } from './house';
import {
  CAP_SIZE, CAP_SURFACE, FLAT_EYE_DISTANCE, FLAT_EYE_Y, FLOOR_HEIGHT, floorY, GRAVEL_HEIGHT, MAP_HEIGHT,
  MAP_WIDTH, ROOM_WIDTH, SHAFT_WIDTH, VIEW_RESOLUTION,
} from './rooms';
import type { Actor } from './Actor';
import type { View } from './gl';
import { Scenery3D } from './Scenery3D';

/** Sobreposição entre peças vizinhas: evita riscos claros nas emendas durante o zoom. */
const OVERLAP = 0.7;

interface Piece {
  image: Phaser.GameObjects.Image;
  left: number;
  top: number;
  width: number;
}

/**
 * Salas, elevadores e moldura. Com placa de vídeo, o que há dentro do aquário é 3D
 * (Scenery3D); sem ela, fotos paradas. São 75 salas de só 3 tipos, então o mapa quase não pesa na memória.
 */
export class AquariumMap {
  /** Só sem placa de vídeo. */
  private readonly rooms: Piece[] = [];
  private scenery: Scenery3D | null = null;
  private readonly shafts: Piece[] = [];
  private view: View = { x: 0, y: 0, width: 1, height: 1, distance: 1 };
  private readonly platforms: Phaser.GameObjects.Image[] = [];
  private usedPlatforms = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly canvasMode: boolean) {
    this.addHouse();
    this.load().catch((error: unknown) => {
      console.error('Não foi possível carregar o cenário', error);
    });
  }

  update(visible: Phaser.Geom.Rectangle, distance: number): void {
    const { centerX: x, centerY: y, width: w, height: h } = visible;
    this.view = { x, y, width: w, height: h, distance };
    // As plataformas são pedidas de novo a cada quadro, por drawPlatform.
    for (const platform of this.platforms) platform.setVisible(false);
    this.usedPlatforms = 0;

    for (const pieces of [this.shafts, this.rooms]) {
      for (const piece of pieces) piece.image.setVisible(this.isVisible(piece, visible));
    }
  }

  /** Só com placa de vídeo. */
  drawScene(actors: Actor[]): void {
    const { width, height } = this.scene.scale;
    this.scenery?.draw(this.view, width, height, this.scene.game.loop.actualFps, actors);
  }

  /**
   * Onde desenhar quem está a certa distância do vidro. É a mesma perspectiva dos
   * shaders (PROJECT, em gl.ts): mais ao fundo, o ponto se aproxima do centro da tela e encolhe.
   */
  project(
    x: number, floor: number, depth: number, height = 0,
  ): { x: number; y: number; scale: number } {
    const y = floorY(floor) - height;
    if (depth <= 0) return { x, y, scale: 1 };
    let eye: { x: number; y: number; distance: number } = this.view;
    if (this.canvasMode) {
      // A foto parada foi tirada do meio da sala.
      const stride = ROOM_WIDTH + SHAFT_WIDTH;
      const center = Math.floor(x / stride) * stride + ROOM_WIDTH / 2;
      eye = { x: center, y: floorY(floor) - FLAT_EYE_Y, distance: FLAT_EYE_DISTANCE };
    }
    const far = depth / (eye.distance + depth);
    return { x: x + (eye.x - x) * far, y: y + (eye.y - y) * far, scale: 1 - far };
  }

  /** Tampinha de garrafa sob os pés de quem está no elevador. */
  drawPlatform(x: number, y: number): void {
    if (!this.scene.textures.exists('cap')) return;
    let platform = this.platforms[this.usedPlatforms];
    if (!platform) {
      platform = this.scene.add.image(0, 0, 'cap').setDepth(8);
      platform.setDisplaySize(...CAP_SIZE).setOrigin(0.5, CAP_SURFACE / CAP_SIZE[1]);
      this.platforms.push(platform);
    }
    this.usedPlatforms++;
    platform.setPosition(x, y).setVisible(true);
  }

  private isVisible({ left, top, width }: Omit<Piece, 'image'>, visible: Phaser.Geom.Rectangle): boolean {
    return left < visible.right && left + width > visible.left
      && top < visible.bottom && top + FLOOR_HEIGHT > visible.top;
  }

  private addPiece(left: number, top: number, width: number, depth: number, texture: string): Piece {
    const image = this.scene.add.image(left, top, texture).setOrigin(0).setDepth(depth);
    image.setDisplaySize(width + OVERLAP, FLOOR_HEIGHT + OVERLAP).setVisible(false);
    return { image, left, top, width };
  }

  private async load(): Promise<void> {
    await this.loadTexture('gravel');
    if (this.canvasMode) {
      const names = ['shaft-back', 'shaft-front', 'cap', 'sleep-flat', 'party-flat', 'eat-flat'];
      await Promise.all(names.map((name) => this.loadTexture(name)));
      for (const { activity, floor, left } of ROOMS) {
        this.rooms.push(this.addPiece(left, floor * FLOOR_HEIGHT, ROOM_WIDTH, 0, `${activity}-flat`));
      }
      for (const x of ELEVATORS) {
        for (let floor = 0; floor < FLOORS; floor++) {
          const at = [x - SHAFT_WIDTH / 2, floor * FLOOR_HEIGHT, SHAFT_WIDTH] as const;
          // Os bonecos passam entre o fundo e a frente do cano.
          this.shafts.push(this.addPiece(...at, 1, 'shaft-back'));
          this.shafts.push(this.addPiece(...at, 20, 'shaft-front'));
        }
      }
    }
    const gravelWidth = MAP_WIDTH / ROOMS_PER_FLOOR;
    for (let i = 0; i < ROOMS_PER_FLOOR; i++) {
      this.scene.add.image(i * gravelWidth, MAP_HEIGHT, 'gravel').setOrigin(0).setDepth(1)
        .setDisplaySize(gravelWidth + OVERLAP, GRAVEL_HEIGHT);
    }
  }

  private async loadTexture(key: string): Promise<void> {
    const source = new Image();
    source.src = `${import.meta.env.BASE_URL}rooms/${key}.webp`;
    await source.decode();
    if (!this.canvasMode) {
      this.scene.textures.addImage(key, source);
      return;
    }
    // Sem placa de vídeo, guarda menor: reduzir a cada quadro custa caro.
    const width = Math.round(source.width / VIEW_RESOLUTION);
    const height = Math.round(source.height / VIEW_RESOLUTION);
    const texture = this.scene.textures.createCanvas(key, width, height);
    if (!texture) throw new Error(`Não foi possível criar a textura ${key}`);
    texture.context.imageSmoothingQuality = 'high';
    texture.context.drawImage(source, 0, 0, width, height);
    texture.refresh();
  }

  /** Parede da casa e a moldura de metal que prende o aquário nela. */
  private addHouse(): void {
    const { scene } = this;
    const bottom = MAP_HEIGHT + GRAVEL_HEIGHT;
    const wall = {
      left: -HOUSE_SIDE, top: -HOUSE_ABOVE, depth: HOUSE_DEPTH,
      width: MAP_WIDTH + HOUSE_SIDE * 2, height: MAP_HEIGHT + HOUSE_ABOVE * 2,
    };
    const house = houseTexture(scene, 'house');
    if (this.canvasMode) {
      scene.add.image(wall.left, wall.top, 'house').setOrigin(0).setDepth(-3)
        .setDisplaySize(wall.width, wall.height);
    } else {
      this.scenery = new Scenery3D(scene.game.canvas, { ...wall, image: house.canvas });
    }

    const strip = (key: string, x: number, y: number, width: number, height: number, depth = 30) =>
      scene.add.image(x, y, key).setOrigin(0).setDepth(depth).setDisplaySize(width, height);
    const metal: Stop[] = [
      [0, '#20272c'], [0.08, '#8d9aa0'], [0.2, '#59656b'], [0.6, '#38424a'], [0.85, '#6f7c82'],
      [0.93, '#c9e6ea'], [1, '#1a2226'],
    ];
    const flipped = metal.map(([at, color]): Stop => [1 - at, color]).reverse();
    gradientTexture(scene, 'frame-left', false, metal);
    gradientTexture(scene, 'frame-right', false, flipped);
    gradientTexture(scene, 'frame-top', true, metal);
    gradientTexture(scene, 'frame-bottom', true, flipped);
    gradientTexture(scene, 'shadow-left', false, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.45)']]);
    gradientTexture(scene, 'shadow-right', false, [[0, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']]);
    const SIZE = 58;
    strip('shadow-left', -SIZE - 110, -SIZE, 110, bottom + SIZE * 2 + 40, -2);
    strip('shadow-right', MAP_WIDTH + SIZE, -SIZE, 180, bottom + SIZE * 2 + 40, -2);
    strip('frame-left', -SIZE, -SIZE, SIZE, bottom + SIZE * 2);
    strip('frame-right', MAP_WIDTH, -SIZE, SIZE, bottom + SIZE * 2);
    strip('frame-top', -SIZE, -SIZE, MAP_WIDTH + SIZE * 2, SIZE, 31);
    strip('frame-bottom', -SIZE, bottom, MAP_WIDTH + SIZE * 2, SIZE, 31);
  }
}

type Stop = [position: number, color: string];
