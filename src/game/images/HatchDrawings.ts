import type Phaser from 'phaser';
import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { HATCH } from '../../sim/furniture/index.ts';
import { DAYLIGHT, type HatchLid, LID, lidAt, MOUTH } from '../mechanisms/hatch.ts';
import { FLAT_EYE_Y, flatScale, FLOOR_HEIGHT, ROOM_INNER } from '../scenery/rooms.ts';
import { addPhoto, canvasOf } from './photo.ts';

// A tampa da sala de entrada no modo de imagens. A foto da sala nunca muda de ponto de vista, e por isso basta um canvas
// pequeno, no lugar da tampa, repintado só enquanto ela se mexe.

/** Pontos da imagem por unidade do mapa. */
const SCALE = 2;
/** Lados dos círculos da boca. */
const SIDES = 40;

/** Um ponto da foto da sala, a partir do canto de cima à esquerda, em unidades do mapa. */
type Point = [x: number, y: number];

/** Pinta a tampa, a boca e, na frente de quem entra, o pedaço de parede que o esconde. */
export class HatchDrawings {
  private readonly room: Room | null;
  /** O canto da imagem na foto da sala, e o tamanho dela. */
  private readonly area = { x: 0, y: 0, width: 0, height: 0 };
  private context: CanvasRenderingContext2D | null = null;
  private image: Phaser.GameObjects.Image | null = null;
  private cover: Phaser.GameObjects.Image | null = null;
  private drawnAt = -1;

  constructor(private readonly scene: Phaser.Scene, layout: Layout, private readonly lid: HatchLid, photoOf: (room: Room) => string) {
    this.room = layout.entrance;
    if (this.room) this.create(this.room, photoOf(this.room));
  }

  draw(visible: Phaser.Geom.Rectangle): void {
    const { room, image, cover, lid } = this;
    if (!room || !image || !cover) return;
    const top = room.floor * FLOOR_HEIGHT;
    const shown = room.left < visible.right && room.left + HATCH.radius * 2 > visible.left
      && top < visible.bottom && top + FLOOR_HEIGHT > visible.top;
    image.setVisible(shown);
    cover.setVisible(shown && lid.open > 0);
    if (shown && lid.open !== this.drawnAt) this.paint(lid.open);
  }

  /** Onde um ponto da sala cai na foto. `x`: a partir da borda esquerda dela. */
  private at(x: number, height: number, depth: number): Point {
    const scale = flatScale(depth);
    const middle = this.room!.width / 2;
    return [middle + (x - middle) * scale, ROOM_INNER.height - FLAT_EYE_Y - (height - FLAT_EYE_Y) * scale];
  }

  private circle(x: number, radius: number): Point[] {
    return Array.from({ length: SIDES }, (_, i) => {
      const angle = (i / SIDES) * Math.PI * 2;
      return this.at(x, HATCH.radius + Math.sin(angle) * radius, HATCH.depth + Math.cos(angle) * radius);
    });
  }

  private create(room: Room, photo: string): void {
    const { scene, area } = this;
    // A boca, com o gargalo, e uma folga
    const edges = [...this.circle(MOUTH.from, HATCH.radius + HATCH.neck), ...this.circle(MOUTH.to, HATCH.radius)];
    const [xs, ys] = [edges.map(([x]) => x), edges.map(([, y]) => y)];
    area.x = Math.min(...xs) - 2;
    area.y = Math.min(...ys) - 2;
    area.width = Math.max(...xs) + 2 - area.x;
    area.height = Math.min(ROOM_INNER.height, Math.max(...ys) + 2) - area.y;
    const add = (key: string, depth: number) => {
      const { context } = addPhoto(scene, key, Math.ceil(area.width * SCALE), Math.ceil(area.height * SCALE));
      const image = scene.add.image(room.left + area.x, room.floor * FLOOR_HEIGHT + area.y, key).setOrigin(0).setDepth(depth);
      image.setDisplaySize(area.width, area.height).setVisible(false);
      context.setTransform(SCALE, 0, 0, SCALE, -area.x * SCALE, -area.y * SCALE);
      return { image, context };
    };
    ({ image: this.image, context: this.context } = add('hatch', 0.55));
    // À frente de quem está no meio da boca (ver a ordem dos Reds em ResidentSprite), e atrás de quem já entrou
    const front = add('hatch-cover', 10 - (HATCH.depth - 12) / 100);
    this.cover = front.image;
    this.paintCover(front.context, canvasOf(scene, photo));
  }

  private trace(context: CanvasRenderingContext2D, points: Point[]): void {
    points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
    context.closePath();
  }

  private fill(context: CanvasRenderingContext2D, points: Point[], color: string): void {
    context.beginPath();
    this.trace(context, points);
    context.fillStyle = color;
    context.fill();
  }

  /** O gargalo, sem o buraco. */
  private paintNeck(context: CanvasRenderingContext2D): void {
    const outer = HATCH.radius + HATCH.neck;
    context.beginPath();
    this.trace(context, this.circle(MOUTH.from, outer));
    this.trace(context, this.circle(MOUTH.from, HATCH.radius));
    context.fillStyle = '#b4e2de';
    context.fill('evenodd');
    context.lineWidth = 1;
    context.strokeStyle = '#e9fffb';
    context.stroke();
  }

  /** O que fica à esquerda do meio da boca, sem o buraco: a parede da foto e metade do gargalo. */
  private paintCover(context: CanvasRenderingContext2D, photo: HTMLCanvasElement): void {
    const { area, room } = this;
    const hole = this.circle(MOUTH.from, HATCH.radius);
    const half = this.at(MOUTH.from, 0, HATCH.depth)[0] - area.x;
    context.save();
    context.beginPath();
    context.rect(area.x, area.y, half, area.height);
    context.clip();
    context.beginPath();
    context.rect(area.x, area.y, area.width, area.height);
    this.trace(context, hole);
    context.clip('evenodd');
    context.drawImage(photo, 0, 0, room!.width, FLOOR_HEIGHT);
    this.paintNeck(context);
    context.restore();
  }

  /** De trás para a frente: a claridade, a tampa, os fios da rosca e o gargalo. */
  private paint(open: number): void {
    const context = this.context!;
    const { area } = this;
    this.drawnAt = open;
    context.clearRect(area.x, area.y, area.width, area.height);
    const hole = this.circle(MOUTH.from, HATCH.radius);
    this.fill(context, this.circle(WALL_SIDE, HATCH.radius + HATCH.neck), '#3f8386');
    context.save();
    context.beginPath();
    this.trace(context, hole);
    context.clip();
    this.fill(context, hole, '#6fb5b5');
    // Por dentro do vidro, a rosca
    for (const part of [0.2, 0.4, 0.6, 0.8]) {
      context.beginPath();
      this.trace(context, this.circle(MOUTH.from + (MOUTH.to - MOUTH.from) * part, HATCH.radius));
      context.strokeStyle = '#d6f5f1';
      context.lineWidth = 1.4;
      context.stroke();
    }
    const beyond = this.circle(MOUTH.to, HATCH.radius);
    const { x, angle, up } = lidAt(open);
    /** Depois de sair da boca, a tampa só aparece pela ponta de fora dela. */
    const clipBeyond = () => {
      context.beginPath();
      this.trace(context, beyond);
      context.clip();
    };
    this.fill(context, beyond, DAYLIGHT.edge);
    this.fill(context, this.circle(MOUTH.to, HATCH.radius * 0.8), DAYLIGHT.middle);
    if (open < 1) {
      if (x < MOUTH.to) clipBeyond();
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      for (const { color, points } of LID) {
        this.fill(context, points.map(([aside, high]) => this.at(
          x, HATCH.radius + up + high * cos + aside * sin, HATCH.depth + aside * cos - high * sin)), color);
      }
    }
    context.restore();
    this.paintNeck(context);
  }
}

/** Onde o gargalo encosta na parede. */
const WALL_SIDE = MOUTH.from - HATCH.reach;
