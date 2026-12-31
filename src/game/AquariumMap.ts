import type Phaser from 'phaser';
import { DINER, hasCloset, hasDiner, ledsOf, type Modules } from '../sim/furniture';
import { FLOORS, MODULE_WIDTH } from '../sim/map';
import type { Elevator, Layout, Room } from '../sim/layout';
import { GLASS, glassDecks, glassWalls, JOINT, JOINT_HALF, onRoof, wallJoints } from './glass';
import { gradientTexture } from './house';
import {
  BOARD_THICKNESS, DOOR_DEPTH, DOOR_HALF, DOOR_HEIGHT, FLAT_EYE_Y, flatScale, FLOOR_HEIGHT, floorY,
  GLASS_THICKNESS, GRAVEL_HEIGHT,
  innerHalf, MAP_HEIGHT, MAP_WIDTH, ROOM_INNER, SHAFT_WIDTH, SIDE_MARGIN, STRIP_HALF, TOP_MARGIN, VIEW_RESOLUTION, WALL_WIDTH,
} from './rooms';
import { brandsOf, CLOSET_SHEET } from './closetBrand';
import { ClosetDrawings } from './ClosetDrawings';
import type { ClosetDoors } from './ClosetDoors';
import { isUnlit } from './roomLights';
import { drawPrints, PIPE_SIDES, pipeSide, printOnPhoto } from './pipeBrand';
import type { Actor } from './Actor';
import type { Carry } from './Carry';
import type { Doors } from './Doors';
import type { Place } from './ResidentMotion';
import type { View } from './gl';
import { Scenery3D } from './Scenery3D';
import { TOILET_DOOR } from './toiletDoor';
import { ToiletDrawings } from './ToiletDrawings';
import { WheelDrawings } from './WheelDrawings';
import type { Wheels } from './Wheels';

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

/** Vão escuro que aparece na parede da sala quando a porta corre. `door`: em Layout.doors. */
interface Gap { image: Phaser.GameObjects.Image; door: number }


/** Porta do cano, que se esconde atrás da frente dele. */
interface PipeDoor { image: Phaser.GameObjects.Image; elevator: Elevator; side: 0 | 1 }

/**
 * Salas, elevadores e moldura. Com placa de vídeo, tudo é 3D (Scenery3D); sem ela, fotos
 * paradas. As salas se repetem (poucos tipos, de 3 tamanhos), então o mapa quase não pesa na memória.
 */
export class AquariumMap {
  /** Só sem placa de vídeo. */
  private readonly rooms: Piece[] = [];
  private scenery: Scenery3D | null = null;
  private readonly shafts: Piece[] = [];
  private view: View = { x: 0, y: 0, width: 1, height: 1, distance: 1 };
  private readonly gaps: Gap[] = [];
  private readonly pipeDoors: PipeDoor[] = [];
  private readonly slabs: Piece[] = [];
  private readonly joints: Piece[] = [];
  private closetDrawings: ClosetDrawings | null = null;
  private wheelDrawings: WheelDrawings | null = null;
  private toiletDrawings: ToiletDrawings | null = null;

  constructor(
    private readonly scene: Phaser.Scene, private readonly canvasMode: boolean,
    private readonly layout: Layout, private readonly doors: Doors,
    private readonly closetDoors: ClosetDoors, private readonly wheels: Wheels,
  ) {
    if (!canvasMode) {
      this.scenery = new Scenery3D(scene.game.canvas, layout, doors, closetDoors, wheels);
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

    for (const pieces of [this.shafts, this.rooms, this.joints]) {
      for (const piece of pieces) piece.image.setVisible(this.isVisible(piece, visible));
    }
  }

  /** Portas e rodas do modo de imagens, depois de se saber quanto estão abertas ou giraram. */
  drawMoving(visible: Phaser.Geom.Rectangle): void {
    this.drawDoors(visible);
    this.closetDrawings?.draw(visible);
    this.wheelDrawings?.draw(visible);
    this.toiletDrawings?.draw(visible);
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
  project(
    x: number, floor: number, depth: number, height = 0,
  ): Place {
    const y = floorY(floor) - height;
    if (this.canvasMode) return this.projectFlat(x, floor, y, depth);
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
    const { layout, scene } = this;
    const names = new Set(['gravel', 'shaft-back', 'shaft-front', CLOSET_SHEET, TOILET_DOOR.name, ...layout.rooms.map(flatName)]);
    await Promise.all([...names].map((name) => this.loadTexture(name)));
    this.addClosets();
    this.addUnlit();
    this.wheelDrawings = new WheelDrawings(scene, this.wheels, (x, floor, depth, height) => this.project(x, floor, depth, height));
    for (const room of layout.rooms) {
      this.rooms.push(this.addPiece(room.left, room.floor * FLOOR_HEIGHT, room.width, 0, photoName(room)));
      if (room.floor === 0) this.addRoof(room.left, room.width, 0, photoName(room));
    }
    this.toiletDrawings = new ToiletDrawings(scene, this.wheels.toilets, (x, floor, depth, height) => this.project(x, floor, depth, height), photoName);
    for (const room of layout.rooms) if (hasDiner(room.activity)) this.addTables(room);
    // Da cor do cano
    gradientTexture(scene, 'door', false, [
      [0, '#aaa79d'], [0.7, '#d8d5ca'], [0.85, '#b7b4aa'], [0.86, '#33383b'], [1, '#33383b'],
    ]);
    addGapTexture(scene, 'gap-left', true);
    addGapTexture(scene, 'gap-right', false);
    layout.doors.forEach(({ room, side, floor, locked }, door) => {
      if (locked) return;
      const image = scene.add.image(0, floorY(floor) - GAP.bottom, side ? 'gap-right' : 'gap-left').setOrigin(side ? 1 : 0, 1);
      image.setX(room.left + room.width / 2 + (side ? 1 : -1) * gapNear(room.modules));
      image.setDepth(0.5).setDisplaySize(gapWidth(room.modules), GAP.height).setVisible(false);
      this.gaps.push({ image, door });
    });
    this.printPipes();
    for (const elevator of layout.elevators) {
      const { x, floor } = elevator;
      const at = [x - SHAFT_WIDTH / 2, floor * FLOOR_HEIGHT, SHAFT_WIDTH] as const;
      // Os Reds passam entre o fundo e a porta; a porta se esconde atrás da frente.
      this.shafts.push(this.addPiece(...at, 1, 'shaft-back'));
      this.shafts.push(this.addPiece(...at, 20, `shaft-front-${pipeSide(x, floor)}`));
      // O vidro de novo, na frente da silhueta (21) de quem passa entre andares.
      const slab = this.addPiece(...at, 22, 'shaft-front');
      const { width, height } = slab.image;
      slab.image.setCrop(
        0, (height * (ROOM_INNER.height + BOARD_THICKNESS)) / FLOOR_HEIGHT, width, (height * GLASS_THICKNESS) / FLOOR_HEIGHT,
      );
      this.slabs.push(slab);
      for (const side of [0, 1] as const) {
        const image = scene.add.image(0, floorY(floor), 'door').setOrigin(side ? 0 : 1, 1);
        image.setDepth(19).setFlipX(side === 0).setDisplaySize(DOOR_WIDTH, DOOR_HEIGHT).setVisible(false);
        this.pipeDoors.push({ image, elevator, side });
      }
    }
    for (const { x, floor } of layout.elevators) {
      // Na frente da silhueta (21), como o vidro dos outros andares
      if (floor === 0) this.addRoof(x - SHAFT_WIDTH / 2, SHAFT_WIDTH, 22, 'shaft-front');
    }
    this.addShaftEnds();
    this.addJoints();
    const parts = 3;
    const wide = MAP_WIDTH + SIDE_MARGIN * 2;
    for (let i = 0; i < parts; i++) {
      scene.add.image(-SIDE_MARGIN + (i * wide) / parts, MAP_HEIGHT, 'gravel').setOrigin(0).setDepth(1)
        .setDisplaySize(wide / parts + OVERLAP, GRAVEL_HEIGHT);
    }
  }

  /**
   * As mesas da cozinha, recortadas da foto da sala e postas de novo na frente de quem se senta atrás delas. As fotos
   * não têm profundidade: sem isto, as pernas dele apareceriam por cima da mesa. Uma imagem só por sala.
   */
  private addTables(room: Room): void {
    const { scene } = this;
    const key = `diner-tables-${room.modules}`;
    const { x, depth, radius, height } = DINER.table;
    if (!scene.textures.exists(key)) {
      const photo = (scene.textures.get(photoName(room)) as Phaser.Textures.CanvasTexture).canvas;
      const table = scene.textures.createCanvas(key, photo.width, photo.height);
      if (!table) throw new Error('Não foi possível recortar as mesas');
      const { context } = table;
      context.save();
      context.scale(photo.width / room.width, photo.height / FLOOR_HEIGHT);
      /** Um disco deitado, do raio `wide`, a esta altura do piso. */
      const ring = (middle: number, wide: number, up: number) => Array.from({ length: 32 }, (_, i) => {
        const angle = (i / 32) * Math.PI * 2;
        const at = this.project(room.left + room.width / 2 + middle + x + Math.cos(angle) * wide, room.floor, depth + Math.sin(angle) * wide, up);
        return [at.x - room.left, at.y - room.floor * FLOOR_HEIGHT] as const;
      });
      const fill = (points: (readonly [number, number])[]) => {
        context.beginPath();
        for (const point of points) context.lineTo(...point);
        context.fill();
      };
      // Tampo, miolo e pé: em cada um, o disco de cima, o de baixo e o que há entre eles
      for (const middle of ledsOf(room.modules)) for (const [wide, low, high] of [[radius, height - 5.2, height], [15.5, 4, height - 4], [radius, 0, 5.2]] as const) {
        const [bottom, top] = [ring(middle, wide, low), ring(middle, wide, high)];
        fill(bottom);
        fill(top);
        fill([bottom[0]!, bottom[16]!, top[16]!, top[0]!]);
      }
      context.restore();
      context.globalCompositeOperation = 'source-in';
      context.drawImage(photo, 0, 0);
      table.refresh();
    }
    // A mesma conta de quem está a esta distância do vidro: ver ResidentSprite
    this.joints.push(this.addPiece(room.left, room.floor * FLOOR_HEIGHT, room.width, 10 - depth / 100, key));
  }

  /**
   * O vidro e a tábua do teto do primeiro andar. Nos outros, vêm na foto da peça de cima: aqui, uma foto igual fica um
   * andar acima, recortada.
   */
  private addRoof(left: number, width: number, depth: number, texture: string): void {
    const piece = this.addPiece(left, -FLOOR_HEIGHT, width, depth, texture);
    const { width: wide, height } = piece.image;
    const tall = (height * TOP_MARGIN) / FLOOR_HEIGHT;
    piece.image.setCrop(0, height - tall, wide, tall);
    this.joints.push(piece);
  }

  /**
   * Emendas do vidro nas paredes entre salas (as dos elevadores já estão na foto deles) e o vidro em pé
   * de cada parede, que depende do vizinho e, por isso, não pode estar na foto da sala.
   */
  private addJoints(): void {
    const { scene, layout } = this;
    const scale = 3;
    const paint = (key: string, width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) => {
      const texture = scene.textures.createCanvas(key, Math.round(width * scale), Math.round(height * scale));
      if (!texture) throw new Error(`Não foi possível criar a textura ${key}`);
      texture.context.scale(texture.width / width, texture.height / height);
      draw(texture.context);
      texture.refresh();
    };
    const fade = (context: CanvasRenderingContext2D, [x, y]: [number, number], stops: readonly (readonly [number, string])[]) => {
      const gradient = context.createLinearGradient(0, 0, x, y);
      for (const [at, color] of stops) gradient.addColorStop(at, color);
      context.fillStyle = gradient;
    };
    const place = (key: string, x: number, top: number, width: number, height: number, depth = 0.6) => {
      const left = x - width / 2;
      const image = scene.add.image(left, top, key).setOrigin(0).setDepth(depth).setDisplaySize(width, height).setVisible(false);
      this.joints.push({ image, left, top, width });
    };

    paint('glass-joint', JOINT_HALF * 2, GLASS_THICKNESS, (context) => {
      // De fora para dentro: cada trecho cobre o meio do anterior.
      for (const [, to, top, bottom] of JOINT) {
        fade(context, [0, GLASS_THICKNESS], [[0, top], [1, bottom]]);
        context.fillRect(JOINT_HALF - to, 0, to * 2, GLASS_THICKNESS);
      }
    });
    for (const { x, floor } of [...onRoof(wallJoints(layout)), ...wallJoints(layout)]) {
      place('glass-joint', x, floorY(floor) + BOARD_THICKNESS, JOINT_HALF * 2, GLASS_THICKNESS);
    }

    // As emendas de cima e de baixo cobrem a tábua e avançam um pouco sobre o vidro.
    const over = JOINT_HALF - BOARD_THICKNESS / 2;
    const height = ROOM_INNER.height + (BOARD_THICKNESS + over) * 2;
    // Ao lado de uma sala de vidro não há tábua, e o vidro toma o lugar dela.
    const walls = glassWalls(layout);
    const extra = (bare: boolean) => (bare ? BOARD_THICKNESS : 0);
    const wallName = ([left, right]: [boolean, boolean]) => `glass-wall-${Number(left)}${Number(right)}`;
    for (const bare of new Map(walls.map((wall) => [wallName(wall.bare), wall.bare])).values()) {
      const width = GLASS_THICKNESS + extra(bare[0]) + extra(bare[1]);
      paint(wallName(bare), width, height, (context) => {
        fade(context, [width, 0], GLASS);
        context.fillRect(0, 0, width, height);
        for (const [from, tall, alpha] of [[42, 36, 0.24], [96, 9, 0.16]] as const) {
          context.fillStyle = `rgba(255, 255, 255, ${alpha})`;
          context.beginPath();
          context.moveTo(0, from + width);
          context.lineTo(width, from);
          context.lineTo(width, from + tall);
          context.lineTo(0, from + tall + width);
          context.fill();
        }
        for (const middle of [JOINT_HALF, height - JOINT_HALF]) {
          context.save();
          context.translate(0, middle - JOINT_HALF);
          for (const [, to, light, dark] of JOINT) {
            fade(context, [0, JOINT_HALF * 2], [[0, light], [1, dark]]);
            context.fillRect(0, JOINT_HALF - to, width, to * 2);
          }
          context.restore();
        }
      });
    }
    // Na frente até do elevador (22): metade do vidro fica na casa dele.
    for (const { x, floor, bare } of walls) {
      const [left, right] = [extra(bare[0]), extra(bare[1])];
      place(wallName(bare), x + (right - left) / 2, floorY(floor) + BOARD_THICKNESS + over - height, GLASS_THICKNESS + left + right, height, 23);
    }
    // O piso e o teto das salas de vidro, na frente das tábuas que estão nas fotos
    const tall = GLASS_THICKNESS + BOARD_THICKNESS;
    for (const { left, width, floor, at } of glassDecks(layout)) {
      const key = `glass-deck-${width}`;
      if (!scene.textures.exists(key)) {
        paint(key, width, tall, (context) => {
          fade(context, [0, tall], GLASS);
          context.fillRect(0, 0, width, tall);
          for (let x = 40; x + tall + 70 < width; x += MODULE_WIDTH * 0.8) {
            for (const [from, wide, alpha] of [[0, 36, 0.26], [60, 9, 0.18]] as const) {
              context.fillStyle = `rgba(255, 255, 255, ${alpha})`;
              context.beginPath();
              context.moveTo(x + from + tall, 0);
              context.lineTo(x + from + tall + wide, 0);
              context.lineTo(x + from + wide, tall);
              context.lineTo(x + from, tall);
              context.fill();
            }
          }
        });
      }
      place(key, left + width / 2, at === 'floor' ? floorY(floor) : floorY(floor - 1) + BOARD_THICKNESS, width, tall, 0.65);
    }
    // Entre a última sala e a moldura, o vidro deitado continua, fora da foto da sala.
    paint('glass-end', SIDE_MARGIN, GLASS_THICKNESS, (context) => {
      fade(context, [0, GLASS_THICKNESS], GLASS);
      context.fillRect(0, 0, SIDE_MARGIN, GLASS_THICKNESS);
    });
    for (let floor = -1; floor < FLOORS; floor++) {
      for (const x of [-SIDE_MARGIN / 2, MAP_WIDTH + SIDE_MARGIN / 2]) {
        place('glass-end', x, floorY(floor) + BOARD_THICKNESS, SIDE_MARGIN, GLASS_THICKNESS);
      }
    }
  }

  /**
   * Faz uma foto da sala com os armários fechados, por tamanho e marcas. Assim só as portas que estão se
   * mexendo custam algo por quadro.
   */
  private addClosets(): void {
    const { scene, layout } = this;
    const canvasOf = (key: string) => (scene.textures.get(key) as Phaser.Textures.CanvasTexture).canvas;
    const drawings = new ClosetDrawings(scene, this.closetDoors, canvasOf(CLOSET_SHEET), (room) => canvasOf(flatName(room)));
    const bedrooms = layout.rooms.filter(({ activity }) => hasCloset(activity));
    for (const room of bedrooms) {
      if (scene.textures.exists(closedName(room))) continue;
      const photo = canvasOf(flatName(room));
      const closed = scene.textures.createCanvas(closedName(room), photo.width, photo.height);
      if (!closed) throw new Error('Não foi possível criar a foto da sala');
      closed.context.drawImage(photo, 0, 0);
      closed.context.translate(photo.width / 2, ROOM_INNER.height);
      for (const closet of this.closetDoors.closets) if (closet.room === room) drawings.paintDoors(closed.context, closet, 0);
      closed.refresh();
    }
    this.closetDrawings = drawings;
    // A foto de portas abertas já foi recortada, e a folha com todas as caixas, copiada.
    scene.textures.remove(CLOSET_SHEET);
    for (const name of new Set(bedrooms.map(flatName))) scene.textures.remove(name);
  }

  /**
   * Uma foto escurecida para cada tipo de sala trancada. Pronta ao carregar: escurecer a cada quadro
   * custaria caro no processador.
   */
  private addUnlit(): void {
    const { scene, layout } = this;
    for (const room of layout.rooms) {
      if (!isUnlit(room) || scene.textures.exists(photoName(room))) continue;
      const { canvas: photo } = scene.textures.get(closedName(room)) as Phaser.Textures.CanvasTexture;
      const texture = scene.textures.createCanvas(photoName(room), photo.width, photo.height);
      if (!texture) throw new Error('Não foi possível criar a foto da sala trancada');
      const { context } = texture;
      context.drawImage(photo, 0, 0);
      context.globalCompositeOperation = 'multiply';
      context.fillStyle = UNLIT;
      // Só o interior: a frente das paredes e o vidro entre os andares continuam na luz da casa.
      context.fillRect(WALL_WIDTH, 0, photo.width - WALL_WIDTH * 2, ROOM_INNER.height);
      texture.refresh();
    }
  }

  /**
   * As pontas de cada elevador. Em cima, a foto da sala ou do vidro do alto traz uma tábua, e um pedaço
   * de cano a cobre. Embaixo, a tábua do teto da sala continua.
   */
  private addShaftEnds(): void {
    const { scene, layout } = this;
    const strip = (key: string, from: string[], left: (photo: HTMLCanvasElement) => number) => {
      const texture = scene.textures.createCanvas(key, SHAFT_WIDTH, Math.ceil(BOARD_THICKNESS));
      if (!texture) throw new Error(`Não foi possível criar a textura ${key}`);
      for (const name of from) {
        const { canvas: photo } = scene.textures.get(name) as Phaser.Textures.CanvasTexture;
        const tall = (photo.height * BOARD_THICKNESS) / FLOOR_HEIGHT;
        texture.context.drawImage(
          photo, left(photo), photo.height - tall, SHAFT_WIDTH, tall, 0, 0, texture.width, texture.height,
        );
      }
      texture.refresh();
    };
    strip('shaft-cap', ['shaft-back', 'shaft-front'], () => 0);
    strip('shaft-board', [closedName(layout.rooms[0]!)], (photo) => (photo.width - SHAFT_WIDTH) / 2);
    const place = (key: string, x: number, top: number) => {
      const left = x - SHAFT_WIDTH / 2;
      const image = scene.add.image(left, top, key).setOrigin(0).setDepth(22.5)
        .setDisplaySize(SHAFT_WIDTH, BOARD_THICKNESS).setVisible(false);
      this.joints.push({ image, left, top, width: SHAFT_WIDTH });
    };
    for (const { x, floor } of layout.elevators) {
      if (!layout.elevatorAt(x, floor - 1)) place('shaft-cap', x, floor * FLOOR_HEIGHT - BOARD_THICKNESS);
      if (!layout.elevatorAt(x, floor + 1)) place('shaft-board', x, (floor + 1) * FLOOR_HEIGHT - BOARD_THICKNESS);
    }
  }

  /** Uma cópia da foto do cano para cada lado impresso. */
  private printPipes(): void {
    const { textures } = this.scene;
    const { canvas } = textures.get('shaft-front') as Phaser.Textures.CanvasTexture;
    const prints = drawPrints(256 * PIPE_SIDES, 384);
    for (let side = 0; side < PIPE_SIDES; side++) {
      const texture = textures.createCanvas(`shaft-front-${side}`, canvas.width, canvas.height);
      if (!texture) throw new Error('Não foi possível criar a textura do cano');
      texture.context.drawImage(canvas, 0, 0);
      printOnPhoto(texture.context, prints, side, ROOM_INNER.height);
      texture.refresh();
    }
  }

  private drawDoors(visible: Phaser.Geom.Rectangle): void {
    const near = visible.height < FLOOR_HEIGHT * DOOR_FLOORS;
    const seen = (x: number, floor: number) => near && this.isVisible(
      { left: x - SHAFT_WIDTH, top: floor * FLOOR_HEIGHT, width: SHAFT_WIDTH * 2 }, visible,
    );
    for (const slab of this.slabs) slab.image.setVisible(near && this.isVisible(slab, visible));
    for (const { image, door } of this.gaps) {
      const { x, floor, side } = this.layout.doors[door]!;
      const open = this.doors.openness(door);
      image.setVisible(open > 0 && seen(x, floor));
      // A folha corre para o fundo: o vão se abre a partir da beirada mais perto do vidro.
      const { width, height } = image;
      if (image.visible) image.setCrop(side ? width * (1 - open) : 0, 0, width * open, height);
    }
    // A porta do cano corre para trás da faixa fechada dele.
    for (const { image, elevator: { x, floor, doors }, side } of this.pipeDoors) {
      const open = this.doors.openness(doors[side]);
      image.setVisible(open < 1 && seen(x, floor));
      if (image.visible) image.setX(x + (side ? 1 : -1) * (STRIP_HALF - 1 - open * DOOR_WIDTH));
    }
  }

  /**
   * Lugar nas fotos paradas. A da sala foi tirada do meio dela; a do elevador, sem
   * perspectiva. Entre uma e outra o Red está atrás da parede, e a mudança não aparece.
   */
  private projectFlat(x: number, floor: number, y: number, depth: number): Place {
    const scale = flatScale(depth);
    const storey = Math.round(floor);
    const shaft = this.layout.elevatorAt(x, storey, WALL_WIDTH / 2);
    if (shaft) return { x, y, scale, from: shaft.x - SHAFT_WIDTH / 2, to: shaft.x + SHAFT_WIDTH / 2 };
    const room = this.layout.roomAt(x, storey);
    if (!room) return { x, y, scale };
    const center = room.left + room.width / 2;
    const near = gapNear(room.modules);
    const eyeY = floorY(floor) - FLAT_EYE_Y;
    return {
      x: center + (x - center) * scale, y: eyeY + (y - eyeY) * scale, scale,
      from: center - near, to: center + near,
    };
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
    const top = -TOP_MARGIN;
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
    strip('frame-left', -SIDE_MARGIN - SIZE, top - SIZE, SIZE, bottom - top + SIZE * 2);
    strip('frame-right', MAP_WIDTH + SIDE_MARGIN, top - SIZE, SIZE, bottom - top + SIZE * 2);
    strip('frame-top', -SIDE_MARGIN - SIZE, top - SIZE, MAP_WIDTH + (SIDE_MARGIN + SIZE) * 2, SIZE, 31);
    strip('frame-bottom', -SIDE_MARGIN - SIZE, bottom, MAP_WIDTH + (SIDE_MARGIN + SIZE) * 2, SIZE, 31);
  }
}

type Stop = [position: number, color: string];

/** Vão da porta lateral como sai na foto da sala: um trapézio, mais baixo no fundo. */
const GAP = (() => {
  const [near, far] = [flatScale(DOOR_DEPTH - DOOR_HALF), flatScale(DOOR_DEPTH + DOOR_HALF)];
  const heights = (scale: number) =>
    [FLAT_EYE_Y - FLAT_EYE_Y * scale, FLAT_EYE_Y + (DOOR_HEIGHT - FLAT_EYE_Y) * scale] as const;
  const [bottom, nearTop] = heights(near);
  const [farBottom, top] = heights(far);
  return {
    near, far,
    height: top - bottom,
    bottom, nearTop, farBottom, top,
  };
})();

/** Do meio da sala até a beirada do vão mais perto do vidro. */
const gapNear = (modules: Modules) => innerHalf(modules) * GAP.near;
/** Quanto maior a sala, mais de lado se vê a parede, e mais largo o vão. */
const gapWidth = (modules: Modules) => innerHalf(modules) * (GAP.near - GAP.far);

const flatName = ({ activity, modules }: Pick<Room, 'activity' | 'modules'>) => `${activity}-${modules}-flat`;
/** A mesma foto, já com as portas do armário fechadas. */
const closedName = (room: Room) => (hasCloset(room.activity) ? `${flatName(room)}-${brandsOf(room).flat().join('-')}` : flatName(room));
/** A foto que vai para a tela: apagada, se for o caso. */
const photoName = (room: Room) => (isUnlit(room) ? `${closedName(room)}-unlit` : closedName(room));
/** Quanto da luz sobra em uma sala trancada. No 3D, varia com a profundidade (Scenery3D). */
const UNLIT = '#3f4458';

/** Desenhado para a parede direita da sala; `mirrored`, para a esquerda. */
function addGapTexture(scene: Phaser.Scene, key: string, mirrored: boolean): void {
  const texture = scene.textures.createCanvas(key, 64, Math.ceil(GAP.height * 2));
  if (!texture) throw new Error('Não foi possível criar a textura do vão');
  const { context, width, height } = texture;
  const y = (up: number) => ((GAP.top - up) / GAP.height) * height;
  if (mirrored) context.setTransform(-1, 0, 0, 1, width, 0);
  context.fillStyle = '#17181b';
  context.beginPath();
  context.moveTo(0, y(GAP.top));
  context.lineTo(width, y(GAP.nearTop));
  context.lineTo(width, y(GAP.bottom));
  context.lineTo(0, y(GAP.farBottom));
  context.fill();
  texture.refresh();
}
