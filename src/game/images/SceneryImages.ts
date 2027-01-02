import type Phaser from 'phaser';
import type { Elevator, Layout, Room } from '../../sim/aquarium/layout.ts';
import { CLINIC, DINER, hasDesk, hasDiner, STORAGE } from '../../sim/furniture/index.ts';
import type { Doors } from '../mechanisms/Doors.ts';
import type { Machinery } from '../mechanisms/Machinery.ts';
import type { Project } from '../residents/ResidentMotion.ts';
import { pipeSide } from '../scenery/pipeBrand.ts';
import { raisedGravel } from '../scenery/glass.ts';
import { isHall } from '../scenery/glassHall.ts';
import {
  BOARD_THICKNESS, DOOR_HEIGHT, FLOOR_HEIGHT, floorY, GLASS_THICKNESS, GRAVEL_HEIGHT, MAP_HEIGHT, MAP_WIDTH, ROOM_INNER,
  SHAFT_WIDTH, SIDE_MARGIN, STRIP_HALF, TOP_MARGIN,
} from '../scenery/rooms.ts';
import { addFrame } from './aquariumFrame.ts';
import { CurtainDrawings } from './CurtainDrawings.ts';
import { cutTables } from './dinerTables.ts';
import { GAP, gapNear, gapWidth } from './flatView.ts';
import { AtelierDrawings } from './AtelierDrawings.ts';
import { GymDrawings } from './GymDrawings.ts';
import { CardioDrawings } from './CardioDrawings.ts';
import { CircuitDrawings } from './CircuitDrawings.ts';
import { RangeDrawings } from './RangeDrawings.ts';
import { FactoryDrawings } from './FactoryDrawings.ts';
import { addGlass } from './glassPhotos.ts';
import { GrowthRayDrawings } from './GrowthRayDrawings.ts';
import { HatchDrawings } from './HatchDrawings.ts';
import { MachineryDrawings } from './MachineryDrawings.ts';
import { addPhoto } from './photo.ts';
import { loadRoomPhotos, photoName } from './roomPhotos.ts';
import { cutGurneys } from './gurneyPhotos.ts';
import { cutDesks } from './deskPhotos.ts';
import { StorageDrawings } from './StorageDrawings.ts';
import { addShaftPhotos, pipeName } from './shaftPhotos.ts';
import { ToiletDrawings } from './ToiletDrawings.ts';

/** Sobreposição entre peças vizinhas: evita riscos claros nas emendas durante o zoom. */
const OVERLAP = 0.7;
/** Largura da porta do cano do elevador. */
const DOOR_WIDTH = 17;
/** Com mais andares que isto na tela, a porta teria poucos pixels: nem é desenhada. */
const DOOR_FLOORS = 12;

/**
 * Ordem de pintura do Phaser: a maior fica na frente. Os Reds usam de 7 a 10, conforme a distância do vidro
 * (ResidentSprite), e a silhueta deles dentro do cano, 21.
 */
const LAYER = { room: 0, gap: 0.5, shaftBack: 1, pipeDoor: 19, shaftFront: 20, slab: 22, shaftEnd: 22.5 };

/** Uma imagem do cenário e o lugar dela no mapa. */
interface Piece { image: Phaser.GameObjects.Image; left: number; top: number; width: number }
/** Vão escuro que aparece na parede da sala quando a porta corre. `door`: em Layout.doors. */
interface Gap { image: Phaser.GameObjects.Image; door: number }
/** Porta do cano, que se esconde atrás da frente dele. */
interface PipeDoor { image: Phaser.GameObjects.Image; elevator: Elevator; side: 0 | 1 }

/**
 * O cenário sem placa de vídeo: fotos paradas, uma por sala e por elevador, e por cima delas só o que se mexe. As salas se
 * repetem (poucos tipos, de 3 tamanhos), então o mapa quase não pesa na memória.
 */
export class SceneryImages {
  /** Tudo o que só precisa aparecer quando está na tela. */
  private readonly pieces: Piece[] = [];
  /** O vidro na frente do cano, que só vale a pena desenhar de perto. */
  private readonly slabs: Piece[] = [];
  private readonly gaps: Gap[] = [];
  private readonly pipeDoors: PipeDoor[] = [];
  /** Quem desenha cada coisa que se mexe. Vazia até as fotos chegarem. */
  private drawings: (MachineryDrawings | ToiletDrawings | CurtainDrawings | HatchDrawings | StorageDrawings | GrowthRayDrawings | FactoryDrawings | AtelierDrawings | GymDrawings | RangeDrawings | CardioDrawings | CircuitDrawings)[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly layout: Layout,
    private readonly doors: Doors,
    private readonly machinery: Machinery,
    private readonly project: Project,
  ) {
    // A parede é só a cor de fundo da página (#game, em style.css): desenhar uma a cada quadro custaria caro.
    addFrame(scene);
    this.load().catch((error: unknown) => {
      console.error('Não foi possível carregar o cenário', error);
    });
  }

  /** Mostra só o que está na tela. */
  update(visible: Phaser.Geom.Rectangle): void {
    for (const piece of this.pieces) piece.image.setVisible(isVisible(piece, visible));
  }

  /** Portas, máquinas, banheiros, cortinas e a tampa da entrada, depois de se saber quanto cada um se mexeu. */
  drawMoving(visible: Phaser.Geom.Rectangle): void {
    this.drawDoors(visible);
    for (const drawing of this.drawings) drawing.draw(visible);
  }

  /** Espera as fotos e monta o cenário inteiro, uma vez só. */
  private async load(): Promise<void> {
    const { scene, layout, machinery, project } = this;
    await loadRoomPhotos(scene, layout);
    addShaftPhotos(scene, layout);
    addGapPhoto(scene, 'gap-left', true);
    addGapPhoto(scene, 'gap-right', false);

    for (const room of layout.rooms) this.addRoom(room);
    this.addGaps();
    for (const elevator of layout.elevators) this.addShaft(elevator);
    for (const { key, left, top, width, height, depth } of addGlass(scene, layout)) {
      this.addPiece(key, left, top, width, depth).setDisplaySize(width, height);
    }
    this.addGravel();
    this.drawings = [
      new MachineryDrawings(scene, machinery, project),
      new ToiletDrawings(scene, machinery.toilets, project, photoName),
      new CurtainDrawings(scene, machinery.curtains, project, photoName),
      new HatchDrawings(scene, layout, machinery.lid, photoName),
      new StorageDrawings(scene, machinery.storage, project, photoName),
      new GrowthRayDrawings(scene, machinery.rays, project),
      new FactoryDrawings(scene, machinery.factories, project),
      new AtelierDrawings(scene, machinery.ateliers, project),
      new GymDrawings(scene, machinery.gyms, project),
      new RangeDrawings(scene, machinery.ranges, project),
      new CardioDrawings(scene, machinery.cardios, project),
      new CircuitDrawings(scene, machinery.circuits, project),
    ];
  }

  /** Põe uma imagem do tamanho de um andar. Começa escondida: `update` mostra as que estão na tela. */
  private addPiece(
    key: string,
    left: number,
    top: number,
    width: number,
    depth: number,
    list = this.pieces,
  ): Phaser.GameObjects.Image {
    const image = this.scene.add
      .image(left, top, key)
      .setOrigin(0)
      .setDepth(depth)
      .setDisplaySize(width + OVERLAP, FLOOR_HEIGHT + OVERLAP)
      .setVisible(false);
    list.push({ image, left, top, width });
    return image;
  }

  /** A foto de uma sala e, na cozinha, no depósito e no ambiente clínico, as mesas na frente dela. A maca também, no clínico. */
  private addRoom(room: Room): void {
    const { left, width, floor, activity } = room;
    const top = floor * FLOOR_HEIGHT;
    this.addPiece(photoName(room), left, top, width, LAYER.room);
    if (floor === 0) this.addRoof(photoName(room), left, width, LAYER.room);
    // A mesma conta de quem está a esta distância do vidro: ver ResidentSprite
    if (hasDiner(activity))
      this.addPiece(cutTables(this.scene, room, this.project), left, top, width, 10 - DINER.table.depth / 100);
    if (hasDesk(activity))
      this.addPiece(cutDesks(this.scene, room, this.project), left, top, width, 10 - STORAGE.desk.depth / 100);
    if (activity === 'clinic')
      this.addPiece(cutGurneys(this.scene, room, this.project), left, top, width, 10 - CLINIC.gurney.depth / 100);
  }

  /**
   * O vidro e a tábua do teto do primeiro andar. Nos outros, vêm na foto da peça de cima: aqui, uma foto igual fica um
   * andar acima, recortada.
   */
  private addRoof(key: string, left: number, width: number, depth: number): void {
    const image = this.addPiece(key, left, -FLOOR_HEIGHT, width, depth);
    const tall = (image.height * TOP_MARGIN) / FLOOR_HEIGHT;
    image.setCrop(0, image.height - tall, image.width, tall);
  }

  /** O trecho de elevador de um andar. */
  private addShaft(elevator: Elevator): void {
    const { x, floor } = elevator;
    const [left, top] = [x - SHAFT_WIDTH / 2, floor * FLOOR_HEIGHT];
    // Os Reds passam entre o fundo e a porta; a porta se esconde atrás da frente.
    this.addPiece('shaft-back', left, top, SHAFT_WIDTH, LAYER.shaftBack);
    this.addPiece(pipeName(pipeSide(x, floor)), left, top, SHAFT_WIDTH, LAYER.shaftFront);
    // O vidro de novo, na frente da silhueta de quem passa entre andares.
    const slab = this.addPiece('shaft-front', left, top, SHAFT_WIDTH, LAYER.slab, this.slabs);
    slab.setCrop(
      0,
      (slab.height * (ROOM_INNER.height + BOARD_THICKNESS)) / FLOOR_HEIGHT,
      slab.width,
      (slab.height * GLASS_THICKNESS) / FLOOR_HEIGHT,
    );
    if (floor === 0) this.addRoof('shaft-front', left, SHAFT_WIDTH, LAYER.slab);
    for (const side of [0, 1] as const) {
      const image = this.scene.add
        .image(0, floorY(floor), 'door')
        .setOrigin(side ? 0 : 1, 1)
        .setDepth(LAYER.pipeDoor)
        .setFlipX(side === 0)
        .setDisplaySize(DOOR_WIDTH, DOOR_HEIGHT)
        .setVisible(false);
      this.pipeDoors.push({ image, elevator, side });
    }
    // As pontas do elevador, onde não há outro em cima ou embaixo
    const addEnd = (key: string, storey: number) =>
      this.addPiece(key, left, storey * FLOOR_HEIGHT - BOARD_THICKNESS, SHAFT_WIDTH, LAYER.shaftEnd).setDisplaySize(
        SHAFT_WIDTH,
        BOARD_THICKNESS,
      );
    if (!this.layout.elevatorAt(x, floor - 1)) addEnd('shaft-cap', floor);
    // Em cima de um vão de vidro, a beirada dele faz as vezes da tábua (glassPhotos.ts)
    const below = this.layout.roomAt(x, floor + 1);
    if (!this.layout.elevatorAt(x, floor + 1) && !(below && isHall(below))) addEnd('shaft-board', floor + 1);
  }

  /** Os vãos escuros das portas que abrem. */
  private addGaps(): void {
    this.layout.doors.forEach(({ room, side, floor, locked }, door) => {
      if (locked) return;
      const image = this.scene.add
        .image(0, floorY(floor) - GAP.bottom, side ? 'gap-right' : 'gap-left')
        .setOrigin(side ? 1 : 0, 1)
        .setX(room.left + room.width / 2 + (side ? 1 : -1) * gapNear(room))
        .setDepth(LAYER.gap)
        .setDisplaySize(gapWidth(room), GAP.height)
        .setVisible(false);
      this.gaps.push({ image, door });
    });
  }

  /** O cascalho, em três partes: uma imagem só seria grande demais. */
  private addGravel(): void {
    const parts = 3;
    const wide = (MAP_WIDTH + SIDE_MARGIN * 2) / parts;
    for (let i = 0; i < parts; i++) {
      this.scene.add
        .image(-SIDE_MARGIN + i * wide, MAP_HEIGHT, 'gravel')
        .setOrigin(0)
        .setDepth(1)
        .setDisplaySize(wide + OVERLAP, GRAVEL_HEIGHT);
    }
    // Embaixo da entrada não há tábua: o cascalho sobe até o vidro. É o alto da mesma foto, recortado.
    for (const { left, right } of raisedGravel(this.layout)) {
      const image = this.scene.add.image(left, MAP_HEIGHT - BOARD_THICKNESS, 'gravel').setOrigin(0).setDepth(1);
      image.setDisplaySize(wide + OVERLAP, GRAVEL_HEIGHT)
        .setCrop(0, 0, (image.width * (right - left)) / (wide + OVERLAP), (image.height * BOARD_THICKNESS) / GRAVEL_HEIGHT);
    }
  }

  /** Põe cada porta na abertura de agora. */
  private drawDoors(visible: Phaser.Geom.Rectangle): void {
    const near = visible.height < FLOOR_HEIGHT * DOOR_FLOORS;
    const seen = (x: number, floor: number) =>
      near && isVisible({ left: x - SHAFT_WIDTH, top: floor * FLOOR_HEIGHT, width: SHAFT_WIDTH * 2 }, visible);
    for (const slab of this.slabs) slab.image.setVisible(near && isVisible(slab, visible));
    for (const { image, door } of this.gaps) {
      const { x, floor, side } = this.layout.doors[door]!;
      const open = this.doors.openness(door);
      image.setVisible(open > 0 && seen(x, floor));
      // A folha corre para o fundo: o vão se abre a partir da beirada mais perto do vidro.
      const { width, height } = image;
      if (image.visible) image.setCrop(side ? width * (1 - open) : 0, 0, width * open, height);
    }
    // A porta do cano corre para trás da faixa fechada dele.
    for (const {
      image,
      elevator: { x, floor, doors },
      side,
    } of this.pipeDoors) {
      const open = this.doors.openness(doors[side]);
      image.setVisible(open < 1 && seen(x, floor));
      if (image.visible) image.setX(x + (side ? 1 : -1) * (STRIP_HALF - 1 - open * DOOR_WIDTH));
    }
  }
}

/** Há algum pedaço desta peça na tela? */
function isVisible({ left, top, width }: Omit<Piece, 'image'>, visible: Phaser.Geom.Rectangle): boolean {
  return left < visible.right && left + width > visible.left && top < visible.bottom && top + FLOOR_HEIGHT > visible.top;
}

/** O vão escuro da porta aberta. Desenhado para a parede direita da sala; `mirrored`, para a esquerda. */
function addGapPhoto(scene: Phaser.Scene, key: string, mirrored: boolean): void {
  const { canvas: { width, height }, context } = addPhoto(scene, key, 64, Math.ceil(GAP.height * 2));
  const y = (up: number) => ((GAP.top - up) / GAP.height) * height;
  if (mirrored) context.setTransform(-1, 0, 0, 1, width, 0);
  context.fillStyle = '#17181b';
  context.beginPath();
  context.moveTo(0, y(GAP.top));
  context.lineTo(width, y(GAP.nearTop));
  context.lineTo(width, y(GAP.bottom));
  context.lineTo(0, y(GAP.farBottom));
  context.fill();
}
