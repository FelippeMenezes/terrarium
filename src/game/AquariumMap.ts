import type Phaser from 'phaser';
import { ELEVATORS, FLOORS, ROOMS, ROOMS_PER_FLOOR } from '../sim/map';
import { gradientTexture } from './house';
import {
  DOOR_DEPTH, DOOR_HALF, DOOR_HEIGHT, FLAT_EYE_DISTANCE, FLAT_EYE_Y, FLOOR_HEIGHT, floorY, GRAVEL_HEIGHT,
  MAP_HEIGHT, MAP_WIDTH, NICHE_HALF, ROOM_INNER, ROOM_WIDTH, SHAFT_WIDTH, STRIP_HALF, VIEW_RESOLUTION,
} from './rooms';
import type { Actor } from './Actor';
import type { ElevatorDoors } from './ElevatorDoors';
import type { Place } from './ResidentMotion';
import type { View } from './gl';
import { Scenery3D } from './Scenery3D';

/** Sobreposição entre peças vizinhas: evita riscos claros nas emendas durante o zoom. */
const OVERLAP = 0.7;
/** Porta do cano do elevador na versão em imagens. */
const DOOR_WIDTH = 17;
/** Com mais andares que isto na tela, a porta teria poucos pixels: nem é desenhada. */
const DOOR_FLOORS = 12;

interface Piece {
  image: Phaser.GameObjects.Image;
  left: number;
  top: number;
  width: number;
}

interface DoorImage {
  /** Porta do cano, que se esconde atrás da frente dele. */
  image: Phaser.GameObjects.Image;
  /** Vão escuro que aparece na parede da sala quando a porta corre. */
  gap: Phaser.GameObjects.Image;
  elevator: number;
  floor: number;
  side: 0 | 1;
}

/**
 * Salas, elevadores e moldura. Com placa de vídeo, tudo é 3D (Scenery3D); sem ela, fotos
 * paradas. São 75 salas de só 3 tipos, então o mapa quase não pesa na memória.
 */
export class AquariumMap {
  /** Só sem placa de vídeo. */
  private readonly rooms: Piece[] = [];
  private scenery: Scenery3D | null = null;
  private readonly shafts: Piece[] = [];
  private view: View = { x: 0, y: 0, width: 1, height: 1, distance: 1 };
  private readonly doorImages: DoorImage[] = [];
  private readonly slabs: Piece[] = [];

  constructor(
    private readonly scene: Phaser.Scene, private readonly canvasMode: boolean,
    private readonly doors: ElevatorDoors,
  ) {
    if (!canvasMode) {
      this.scenery = new Scenery3D(scene.game.canvas, doors);
      return;
    }
    // A parede é só a cor de fundo da página (#game, em style.css): desenhar uma a cada
    // quadro custaria caro.
    this.addFrame();
    this.load().catch((error: unknown) => {
      console.error('Não foi possível carregar o cenário', error);
    });
  }

  update(visible: Phaser.Geom.Rectangle, distance: number): void {
    const { centerX: x, centerY: y, width: w, height: h } = visible;
    this.view = { x, y, width: w, height: h, distance };

    for (const pieces of [this.shafts, this.rooms]) {
      for (const piece of pieces) piece.image.setVisible(this.isVisible(piece, visible));
    }
    this.drawDoors(visible);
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
  ): Place {
    const y = floorY(floor) - height;
    if (this.canvasMode) return projectFlat(x, y, floorY(floor), depth);
    const { view } = this;
    const far = depth / (view.distance + depth);
    return { x: x + (view.x - x) * far, y: y + (view.y - y) * far, scale: 1 - far };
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

  /** Só sem placa de vídeo: no 3D, tudo isto é modelo. */
  private async load(): Promise<void> {
    const names = ['gravel', 'shaft-back', 'shaft-front', 'sleep-flat', 'party-flat', 'eat-flat'];
    await Promise.all(names.map((name) => this.loadTexture(name)));
    for (const { activity, floor, left } of ROOMS) {
      this.rooms.push(this.addPiece(left, floor * FLOOR_HEIGHT, ROOM_WIDTH, 0, `${activity}-flat`));
    }
    gradientTexture(this.scene, 'door', false, [
      [0, '#a87428'], [0.7, '#d99a3a'], [0.85, '#b98130'], [0.86, '#33383b'], [1, '#33383b'],
    ]);
    addGapTexture(this.scene);
    ELEVATORS.forEach((x, elevator) => {
      for (let floor = 0; floor < FLOORS; floor++) {
        const at = [x - SHAFT_WIDTH / 2, floor * FLOOR_HEIGHT, SHAFT_WIDTH] as const;
        // Os Reds passam entre o fundo e a porta; a porta se esconde atrás da frente.
        this.shafts.push(this.addPiece(...at, 1, 'shaft-back'));
        this.shafts.push(this.addPiece(...at, 20, 'shaft-front'));
        // A borda do piso de novo, na frente da silhueta (21) de quem passa entre andares.
        const slab = this.addPiece(...at, 22, 'shaft-front');
        const { width, height } = slab.image;
        const thickness = height * (1 - ROOM_INNER.height / FLOOR_HEIGHT);
        slab.image.setCrop(0, height - thickness, width, thickness);
        this.slabs.push(slab);
        for (const side of [0, 1] as const) {
          const image = this.scene.add.image(0, floorY(floor), 'door').setOrigin(side ? 0 : 1, 1);
          image.setDepth(19).setFlipX(side === 0).setDisplaySize(DOOR_WIDTH, DOOR_HEIGHT).setVisible(false);
          const gap = this.scene.add.image(0, floorY(floor) - GAP.bottom, 'gap').setOrigin(side ? 0 : 1, 1);
          gap.setX(x + (side ? 1 : -1) * (SHAFT_WIDTH / 2 + ROOM_WIDTH / 2 - GAP.near));
          gap.setDepth(0.5).setFlipX(side === 1).setDisplaySize(GAP.width, GAP.height).setVisible(false);
          this.doorImages.push({ image, gap, elevator, floor, side });
        }
      }
    });
    const gravelWidth = MAP_WIDTH / ROOMS_PER_FLOOR;
    for (let i = 0; i < ROOMS_PER_FLOOR; i++) {
      this.scene.add.image(i * gravelWidth, MAP_HEIGHT, 'gravel').setOrigin(0).setDepth(1)
        .setDisplaySize(gravelWidth + OVERLAP, GRAVEL_HEIGHT);
    }
  }

  /** Cada porta corre para trás da faixa fechada do cano. */
  private drawDoors(visible: Phaser.Geom.Rectangle): void {
    const near = visible.height < FLOOR_HEIGHT * DOOR_FLOORS;
    for (const slab of this.slabs) slab.image.setVisible(near && this.isVisible(slab, visible));
    for (const { image, gap, elevator, floor, side } of this.doorImages) {
      const x = ELEVATORS[elevator]!;
      const open = this.doors.openness(elevator, floor, side);
      const inside = near && this.isVisible(
        { left: x - SHAFT_WIDTH, top: floor * FLOOR_HEIGHT, width: SHAFT_WIDTH * 2 }, visible,
      );
      // A folha corre para o fundo: o vão se abre a partir da beirada mais perto do vidro.
      gap.setVisible(inside && open > 0);
      const { width, height } = gap;
      if (gap.visible) gap.setCrop(side ? 0 : width * (1 - open), 0, width * open, height);
      const shown = inside && open < 1;
      image.setVisible(shown);
      if (shown) image.setX(x + (side ? 1 : -1) * (STRIP_HALF - 1 - open * DOOR_WIDTH));
    }
  }

  private async loadTexture(key: string): Promise<void> {
    const source = new Image();
    source.src = `${import.meta.env.BASE_URL}rooms/${key}.webp`;
    await source.decode();
    // Guarda menor: reduzir a cada quadro custa caro.
    const width = Math.round(source.width / VIEW_RESOLUTION);
    const height = Math.round(source.height / VIEW_RESOLUTION);
    const texture = this.scene.textures.createCanvas(key, width, height);
    if (!texture) throw new Error(`Não foi possível criar a textura ${key}`);
    texture.context.imageSmoothingQuality = 'high';
    texture.context.drawImage(source, 0, 0, width, height);
    texture.refresh();
  }

  /** Moldura de metal que prende o aquário na parede. */
  private addFrame(): void {
    const { scene } = this;
    const bottom = MAP_HEIGHT + GRAVEL_HEIGHT;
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
    const SIZE = 58;
    strip('frame-left', -SIZE, -SIZE, SIZE, bottom + SIZE * 2);
    strip('frame-right', MAP_WIDTH, -SIZE, SIZE, bottom + SIZE * 2);
    strip('frame-top', -SIZE, -SIZE, MAP_WIDTH + SIZE * 2, SIZE, 31);
    strip('frame-bottom', -SIZE, bottom, MAP_WIDTH + SIZE * 2, SIZE, 31);
  }
}

type Stop = [position: number, color: string];

const flatScale = (depth: number) => FLAT_EYE_DISTANCE / (FLAT_EYE_DISTANCE + depth);

/** Vão da porta lateral como sai na foto da sala: um trapézio, mais baixo no fundo. */
const GAP = (() => {
  const [near, far] = [flatScale(DOOR_DEPTH - DOOR_HALF), flatScale(DOOR_DEPTH + DOOR_HALF)];
  const heights = (scale: number) =>
    [FLAT_EYE_Y - FLAT_EYE_Y * scale, FLAT_EYE_Y + (DOOR_HEIGHT - FLAT_EYE_Y) * scale] as const;
  const [bottom, nearTop] = heights(near);
  const [farBottom, top] = heights(far);
  return {
    /** Do meio da sala até a beirada mais perto do vidro. */
    near: ROOM_INNER.halfWidth * near,
    width: ROOM_INNER.halfWidth * (near - far),
    height: top - bottom,
    bottom, nearTop, farBottom, top,
  };
})();

/** Desenhada para a parede direita da sala; a esquerda usa a imagem espelhada. */
function addGapTexture(scene: Phaser.Scene): void {
  const texture = scene.textures.createCanvas('gap', Math.ceil(GAP.width * 2), Math.ceil(GAP.height * 2));
  if (!texture) throw new Error('Não foi possível criar a textura gap');
  const { context, width, height } = texture;
  const y = (up: number) => ((GAP.top - up) / GAP.height) * height;
  context.fillStyle = '#17181b';
  context.beginPath();
  context.moveTo(0, y(GAP.top));
  context.lineTo(width, y(GAP.nearTop));
  context.lineTo(width, y(GAP.bottom));
  context.lineTo(0, y(GAP.farBottom));
  context.fill();
  texture.refresh();
}

/**
 * Lugar nas fotos paradas. A da sala foi tirada do meio dela; a do elevador, sem
 * perspectiva. Entre uma e outra o Red está atrás da parede, e a mudança não aparece.
 */
function projectFlat(x: number, y: number, ground: number, depth: number): Place {
  const scale = flatScale(depth);
  const shaft = ELEVATORS.find((center) => Math.abs(center - x) < NICHE_HALF);
  if (shaft !== undefined) {
    return { x, y, scale, from: shaft - SHAFT_WIDTH / 2, to: shaft + SHAFT_WIDTH / 2 };
  }
  const stride = ROOM_WIDTH + SHAFT_WIDTH;
  const center = Math.floor(x / stride) * stride + ROOM_WIDTH / 2;
  const eyeY = ground - FLAT_EYE_Y;
  return {
    x: center + (x - center) * scale, y: eyeY + (y - eyeY) * scale, scale,
    from: center - GAP.near, to: center + GAP.near,
  };
}
