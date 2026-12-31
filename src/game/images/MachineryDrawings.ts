import type Phaser from 'phaser';
import { FOUNTAIN, GEARS, PINION_HEIGHT, STATION, WHEEL, WHEEL_AXLE, WHEEL_REACH } from '../../sim/furniture/index.ts';
import { type Fountain, JET_COLORS, JET_PATH, JET_RADIUS } from '../mechanisms/fountains.ts';
import {
  DOOR_INSIDE, DOOR_NAME, DOOR_OUTSIDE, doorPoint, FRIDGE_DOOR, type FridgeDoor, plateOutline,
} from '../mechanisms/fridgeDoor.ts';
import type { Machinery } from '../mechanisms/Machinery.ts';
import { type Valve, VALVE_COLORS, VALVE_SHAPE, VALVE_SPOKES, VALVE_TRACK, valveLobe } from '../mechanisms/valves.ts';
import {
  GEAR_COLORS, GEAR_HOLES, gearOutline, pinionAngle, SHAFT_RADIUS, type Wheel, WHEEL_SIDES,
} from '../mechanisms/wheels.ts';
import type { Project } from '../residents/ResidentMotion.ts';
import { addPhoto } from './photo.ts';

/** Riscos de um arame redondo: a sombra, grossa, e o brilho por cima. */
const DARK = 0x6d747a;
const LIGHT = 0xc6cbcf;
/** O que cada risco cobre da grossura do arame. */
const STROKES = [[DARK, 1], [LIGHT, 0.55]] as const;

/** Uma roda na tela: o arame atrás e na frente do Red, as duas engrenagens e o giro em que foi riscada. */
interface Drawing {
  wheel: Wheel;
  back: Phaser.GameObjects.Graphics;
  front: Phaser.GameObjects.Graphics;
  gear: Phaser.GameObjects.Image;
  pinion: Phaser.GameObjects.Image;
  drawnAt: number | null;
}

/** Pixels por unidade das fotos das engrenagens: são pequenas, e só se veem de perto. */
const GEAR_SCALE = 4;

/**
 * As rodas de hamster no modo sem placa de vídeo, riscadas na hora: girar uma foto não serviria, porque a sala é
 * vista em perspectiva, e o aro da frente aparece maior que o de trás. Roda parada não é riscada de novo. Já as
 * engrenagens são finas e ficam de frente: nelas, basta girar a imagem.
 */
export class MachineryDrawings {
  private readonly drawings: Drawing[];
  /** Portas das geladeiras. Vistas em perspectiva, são riscadas de novo só quando se mexem. */
  private readonly doors: { door: FridgeDoor; graphics: Phaser.GameObjects.Graphics; drawnAt: number | null }[];
  /** Riscados uma vez: o jato é sempre igual. */
  private readonly jets: { fountain: Fountain; graphics: Phaser.GameObjects.Graphics }[];
  /** De frente e pequenos: basta girar a imagem, como nas engrenagens. */
  private readonly valves: { valve: Valve; image: Phaser.GameObjects.Image }[];

  constructor(private readonly scene: Phaser.Scene, machinery: Machinery, private readonly project: Project) {
    // Mesma ordem dos Reds (ResidentSprite): o aro da frente cobre quem corre lá dentro, e o resto fica atrás dele.
    const layer = (depth: number) => scene.add.graphics().setDepth(10 - depth / 100).setVisible(false);
    this.paintGear('gear', GEARS.gear, GEAR_COLORS.gear, SHAFT_RADIUS.gear, true);
    this.paintGear('pinion', GEARS.pinion, GEAR_COLORS.pinion, SHAFT_RADIUS.pinion, false);
    const placeGear = (key: string, { x: at, floor }: Wheel, depth: number, height: number) => {
      const { x, y, scale } = project(at, floor, depth, height);
      return scene.add.image(x, y, key).setScale(scale / GEAR_SCALE).setDepth(10 - depth / 100).setVisible(false);
    };
    this.drawings = machinery.wheels.map((wheel) => ({
      wheel, back: layer(WHEEL_SIDES.back), front: layer(WHEEL_SIDES.front),
      gear: placeGear('gear', wheel, GEARS.gear.front, WHEEL_AXLE),
      pinion: placeGear('pinion', wheel, GEARS.pinion.front, PINION_HEIGHT),
      drawnAt: null,
    }));
    // Atrás de quem está diante da geladeira
    this.doors = machinery.fridges.map((door) => ({ door, graphics: layer(FRIDGE_DOOR.depth - 5), drawnAt: null }));
    // Logo atrás de quem bebe
    this.jets = machinery.fountains.map((fountain) => {
      const graphics = layer(FOUNTAIN.depth + 1);
      const points = JET_PATH.map(([x, height]) => project(fountain.x + x, fountain.floor, FOUNTAIN.depth, height));
      const { scale } = points[0]!;
      for (const [color, thick] of [[JET_COLORS.water, 2], [JET_COLORS.light, 0.9]] as const) {
        graphics.lineStyle(JET_RADIUS * thick * scale, parseInt(color.slice(1), 16)).strokePoints(points);
      }
      return { fountain, graphics };
    });
    this.paintValve();
    this.valves = machinery.valves.map((valve) => {
      const { front, height } = STATION.valve;
      const { x, y, scale } = project(valve.x, valve.floor, front, height);
      // Logo atrás de quem o gira, para as mãos ficarem por cima do aro
      const image = scene.add
        .image(x, y, 'valve')
        .setScale(scale / GEAR_SCALE)
        .setDepth(10 - (front + 1) / 100)
        .setVisible(false);
      return { valve, image };
    });
  }

  /** Pinta uma engrenagem, uma vez só. */
  private paintGear(key: string, shape: { radius: number; teeth: number }, color: string, shaft: number, holes: boolean): void {
    const outline = gearOutline(shape);
    const size = Math.ceil((Math.max(...outline.map(([, radius]) => radius)) + 1) * 2 * GEAR_SCALE);
    const { context } = addPhoto(this.scene, key, size, size);
    context.translate(size / 2, size / 2);
    context.scale(GEAR_SCALE, GEAR_SCALE);
    const disc = (x: number, y: number, radius: number, fill: string) => {
      context.fillStyle = fill;
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    };
    context.beginPath();
    for (const [angle, radius] of outline) context.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    context.closePath();
    context.fillStyle = color;
    context.fill();
    context.strokeStyle = 'rgba(40, 32, 16, 0.6)';
    context.lineWidth = 0.35;
    context.stroke();
    for (let i = 0; holes && i < GEAR_HOLES.count; i++) {
      const angle = ((i + 0.5) / GEAR_HOLES.count) * Math.PI * 2;
      disc(Math.cos(angle) * GEAR_HOLES.at, Math.sin(angle) * GEAR_HOLES.at, GEAR_HOLES.radius, GEAR_COLORS.hole);
    }
    disc(0, 0, shaft, GEAR_COLORS.shaft);
  }

  /** Pinta o volante do registro. */
  private paintValve(): void {
    const { rim, spoke, hub, nut } = VALVE_SHAPE;
    const size = Math.ceil((VALVE_TRACK + rim + 3) * 2 * GEAR_SCALE);
    const { context } = addPhoto(this.scene, 'valve', size, size);
    context.translate(size / 2, size / 2);
    context.scale(GEAR_SCALE, GEAR_SCALE);
    // Três vezes, cada uma mais fina: o contorno escuro, a tinta e o brilho, que arredonda as beiradas
    for (const [color, thin] of [[VALVE_COLORS.dark, 0], [VALVE_COLORS.rim, 0.7], [VALVE_COLORS.light, 2.6]] as const) {
      context.fillStyle = color;
      context.strokeStyle = color;
      context.lineWidth = (spoke - thin) * 2;
      context.beginPath();
      for (let i = 0; i < VALVE_SPOKES; i++) {
        const at = (i / VALVE_SPOKES) * Math.PI * 2;
        context.moveTo(0, 0);
        context.lineTo(Math.cos(at) * VALVE_TRACK, Math.sin(at) * VALVE_TRACK);
      }
      context.stroke();
      context.beginPath();
      for (let i = 0; i < 180; i++) {
        const at = (i / 180) * Math.PI * 2;
        const edge = VALVE_TRACK + rim - thin + valveLobe(at).out;
        context.lineTo(Math.cos(at) * edge, Math.sin(at) * edge);
      }
      context.closePath();
      context.moveTo(VALVE_TRACK - rim + thin, 0);
      context.arc(0, 0, VALVE_TRACK - rim + thin, 0, Math.PI * 2);
      context.fill('evenodd');
      context.beginPath();
      context.arc(0, 0, hub - thin, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = VALVE_COLORS.dark;
    context.beginPath();
    context.arc(0, 0, nut + 0.6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = VALVE_COLORS.nut;
    context.beginPath();
    context.arc(0, 0, nut, 0, Math.PI * 2);
    context.fill();
  }

  /** Risca a porta da geladeira na abertura de agora. */
  private drawDoor({ door, graphics }: { door: FridgeDoor; graphics: Phaser.GameObjects.Graphics }): void {
    const { width, height } = FRIDGE_DOOR;
    const at = (along: number, up: number, out: number) => {
      const { x, depth } = doorPoint(door, along, out);
      return this.project(x, door.floor, depth, up);
    };
    /** Cor de um lado, mais escura quanto mais ele se vira para longe da luz. */
    const shade = (hex: string, light: number) => [16, 8, 0]
      .reduce((sum, shift) => sum | (Math.round(((parseInt(hex.slice(1), 16) >> shift) & 255) * light) << shift), 0);
    graphics.clear();
    // Bem aberta e longe do meio da sala, quem aparece é o lado de dentro
    const outside = at(width, height / 2, 0).x > at(0, height / 2, 0).x;
    const light = outside ? 0.62 + 0.32 * Math.cos(door.angle) : 0.8;
    // Do mais longe para o mais perto.
    const plates = outside ? DOOR_OUTSIDE : [...DOOR_OUTSIDE.slice(0, 3).reverse(), ...DOOR_INSIDE];
    for (const plate of plates) {
      const [far, near] = outside ? plate.out : [plate.out[1], plate.out[0]];
      const outline = plateOutline(plate);
      const edge = (out: number) => outline.map(([x, y]) => at(x, y, out));
      const [back, front] = [edge(far), edge(near)];
      // A beirada, lado a lado: de perfil, é só ela que aparece
      graphics.fillStyle(shade(plate.color, light * 0.72));
      back.forEach((corner, i) => {
        const after = (i + 1) % back.length;
        graphics.fillPoints([corner, back[after]!, front[after]!, front[i]!], true);
      });
      graphics.fillStyle(shade(plate.color, light)).fillPoints(front, true);
    }
    if (!outside) return;
    for (const { outline, out, color } of DOOR_NAME) {
      graphics.fillStyle(shade(color, light)).fillPoints(outline.map(([x, y]) => at(x, y, out[1])), true);
    }
  }

  /** Põe cada máquina no giro de agora. As que estão fora da tela somem. */
  draw(visible: Phaser.Geom.Rectangle): void {
    for (const drawing of this.doors) {
      const { door, graphics } = drawing;
      const { x, y } = this.project(door.x, door.floor, FRIDGE_DOOR.depth, 0);
      const { width, height } = FRIDGE_DOOR;
      const shown = x + width > visible.left && x - width < visible.right && y > visible.top && y - height < visible.bottom;
      graphics.setVisible(shown);
      if (!shown || drawing.drawnAt === door.angle) continue;
      this.drawDoor(drawing);
      drawing.drawnAt = door.angle;
    }
    for (const { fountain, graphics } of this.jets) {
      const { x, y } = this.project(fountain.x, fountain.floor, FOUNTAIN.depth, FOUNTAIN.height);
      graphics.setVisible(fountain.flowing && visible.contains(x, y));
    }
    for (const { valve, image } of this.valves) {
      image.setVisible(visible.contains(image.x, image.y)).setRotation(-valve.angle);
    }
    for (const drawing of this.drawings) {
      const { wheel, back, front, gear, pinion } = drawing;
      const { x, floor, angle } = wheel;
      const { y } = this.project(x, floor, WHEEL_SIDES.front, WHEEL_AXLE);
      const shown = x + WHEEL_REACH > visible.left && x - WHEEL_REACH < visible.right
        && y + WHEEL_REACH > visible.top && y - WHEEL_REACH < visible.bottom;
      back.setVisible(shown);
      front.setVisible(shown);
      // O Phaser gira no sentido do relógio.
      gear.setVisible(shown).setRotation(-angle);
      pinion.setVisible(shown).setRotation(-pinionAngle(wheel));
      if (!shown || drawing.drawnAt === angle) continue;
      if (drawing.drawnAt === null) this.drawFront(drawing);
      this.drawBack(drawing);
      drawing.drawnAt = angle;
    }
  }

  /** Um círculo girando é sempre igual: basta uma vez. */
  private drawFront({ wheel, front }: Drawing): void {
    const { x, y, scale } = this.project(wheel.x, wheel.floor, WHEEL_SIDES.front, WHEEL_AXLE);
    for (const [color, part] of STROKES) {
      front.lineStyle(WHEEL.rim * 2 * scale * part, color).strokeCircle(x, y, (WHEEL.radius + WHEEL.bar) * scale);
    }
  }

  /** A parte da roda que fica atrás do Red. */
  private drawBack({ wheel, back }: Drawing): void {
    const near = this.project(wheel.x, wheel.floor, WHEEL_SIDES.front, WHEEL_AXLE);
    const far = this.project(wheel.x, wheel.floor, WHEEL_SIDES.back, WHEEL_AXLE);
    const track = WHEEL.radius + WHEEL.bar;
    back.clear();
    for (const [color, part] of STROKES) {
      back.lineStyle(WHEEL.rim * 2 * far.scale * part, color).strokeCircle(far.x, far.y, track * far.scale);
      // Todas as travessas e raios em um risco só: bem mais barato que um por vez.
      back.lineStyle(WHEEL.bar * 2 * far.scale * part, color).beginPath();
      for (let i = 0; i < WHEEL.bars; i++) {
        const at = wheel.angle + (i / WHEEL.bars) * Math.PI * 2;
        const [across, up] = [Math.cos(at) * track, -Math.sin(at) * track];
        back.moveTo(near.x + across * near.scale, near.y + up * near.scale);
        back.lineTo(far.x + across * far.scale, far.y + up * far.scale);
        if (i % (WHEEL.bars / WHEEL.spokes) === 0) back.lineTo(far.x, far.y);
      }
      back.strokePath();
    }
  }
}
