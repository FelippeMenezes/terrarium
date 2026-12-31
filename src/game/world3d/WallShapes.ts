import { RED_COLOR } from '../residents/characters.ts';
import { aroundHole } from '../scenery/hatchWall.ts';
import {
  BOARD_THICKNESS, DOOR_DEPTH, DOOR_HALF, DOOR_HEIGHT, FLOOR_HEIGHT, GLASS_RECESS, GLASS_THICKNESS, PIPE_DEPTH, ROOM_INNER,
  SHAFT_WIDTH, WALL_WIDTH,
} from '../scenery/rooms.ts';
import { type Color, hex, lit } from '../webgl/color.ts';
import { MeshBuilder } from '../webgl/Mesh.ts';

// A forma das paredes entre as salas e do vão do elevador, com as portas de correr. O lado da parede virado para a sala
// faz parte da malha da sala (tools/bake); aqui fica o resto.
//
// Há um molde só, o da parede esquerda de uma sala. A direita é ele espelhado.
// Os pontos são: distância até o meio do vão do elevador (existindo ou não), altura a partir do piso e profundidade.

/** Lado do vão, onde o vidro avança sobre a casa do elevador, e lado da sala. */
const INNER = (SHAFT_WIDTH - GLASS_THICKNESS) / 2;
const OUTER = SHAFT_WIDTH / 2 + WALL_WIDTH;
/** Entre os dois: do lado do vão, o vidro; do lado da sala, a tábua. */
const SEAM = INNER + GLASS_THICKNESS;
const GLASS = hex('#5fa9ab');
/** Da cor que `boardEdge` (rooms.glsl) dá às tábuas das salas e, como lá, sem o tom da luz da sala. */
const WOOD = hex('#a88a6a');
const NEAR = DOOR_DEPTH - DOOR_HALF;
const FAR = DOOR_DEPTH + DOOR_HALF;
const TOP = ROOM_INNER.height;
/** Parte de baixo da laje, a partir do piso. */
const SLAB = TOP - FLOOR_HEIGHT;
/** O elevador não tem tábuas: o vão dele vai de um vidro ao outro. */
const FLOOR = -BOARD_THICKNESS;
const CEILING = TOP + BOARD_THICKNESS;
/** Fundo do vão, logo atrás do cano. */
const BACK = PIPE_DEPTH + 60;
/** A folha corre para dentro da parede e deixa só uma beirada. */
const SLIDE = DOOR_HALF * 2 - 3;

type Point = [x: number, height: number, depth: number];

/** As peças da parede. Cada ponto leva o lugar dele e o quanto recua com a porta aberta. */
export class WallShapes extends MeshBuilder {
  constructor() {
    super(4);
  }

  /** Quatro cantos em volta. `light`: claridade de cada um, ou uma só para todos. */
  private face(
    corners: [Point, Point, Point, Point],
    color: Color,
    light: number | number[] = 1,
    slide = 0,
    glow = false,
  ): void {
    const [a, b, c, d] = corners.map((corner, i) =>
      this.vertex([...corner, slide], lit(color, typeof light === 'number' ? light : light[i]!), glow ? 0 : 255),
    ) as [number, number, number, number];
    this.quad(a, b, c, d);
  }

  /** Face lateral, de uma profundidade a outra. */
  private side(
    x: number,
    from: number,
    to: number,
    bottom: number,
    top: number,
    color: Color,
    light: number | number[] = 1,
    slide = 0,
  ): void {
    this.face([[x, bottom, from], [x, bottom, to], [x, top, to], [x, top, from]], color, light, slide);
  }

  /** Por dentro do vão: a parede, com a abertura, e o fundo. Quanto mais fundo, mais escuro. */
  niche(): void {
    const plaster = hex('#8b8378');
    // Do lado do elevador não há madeira: a parede é o próprio vidro
    const shade = (depth: number) => 0.85 - (0.6 * depth) / BACK;
    const pane = (from: number, to: number, bottom: number, top = CEILING) => {
      const [a, b] = [shade(from), shade(to)];
      this.side(INNER, from, to, bottom, top, GLASS, [a, b, b * 0.7, a * 0.7]);
    };
    pane(GLASS_RECESS, NEAR, FLOOR);
    pane(NEAR, FAR, DOOR_HEIGHT);
    pane(NEAR, FAR, FLOOR, 0);
    pane(FAR, BACK, FLOOR);
    this.face([[0, FLOOR, BACK], [INNER, FLOOR, BACK], [INNER, CEILING, BACK], [0, CEILING, BACK]], plaster, 0.22);
    // Sem madeira: em cima e embaixo, o próprio vidro dos andares
    this.face(
      [[0, FLOOR, GLASS_RECESS], [INNER, FLOOR, GLASS_RECESS], [INNER, FLOOR, BACK], [0, FLOOR, BACK]],
      GLASS,
      [0.8, 0.8, 0.25, 0.25],
    );
    this.face(
      [[0, CEILING, 0], [INNER, CEILING, 0], [INNER, CEILING, BACK], [0, CEILING, BACK]],
      GLASS,
      [0.6, 0.6, 0.18, 0.18],
    );
    // A soleira da porta, em cima do vidro em pé
    this.face([[INNER, 0, NEAR], [SHAFT_WIDTH / 2, 0, NEAR], [SHAFT_WIDTH / 2, 0, FAR], [INNER, 0, FAR]], GLASS, 0.5);
  }

  /** Onde o elevador termina e há uma sala embaixo, a tábua do teto dela continua. */
  board(): void {
    const [end, top] = [SHAFT_WIDTH / 2, SLAB + BOARD_THICKNESS];
    this.face([[0, SLAB, 0], [end, SLAB, 0], [end, top, 0], [0, top, 0]], WOOD, [0.89, 0.89, 1.03, 1.03], 0, true);
    this.face([[0, top, 0], [end, top, 0], [end, top, GLASS_RECESS], [0, top, GLASS_RECESS]], WOOD, 0.62, 0, true);
  }

  /** O pedaço da tábua do andar de cima que ficaria no teto do elevador: ver `cut`. */
  hole(): void {
    this.face([[0, TOP, 0], [INNER, TOP, 0], [INNER, CEILING, 0], [0, CEILING, 0]], [20, 30, 32]);
    this.face(
      [[0, CEILING, 0], [INNER, CEILING, 0], [INNER, CEILING, GLASS_RECESS], [0, CEILING, GLASS_RECESS]],
      [20, 30, 32],
    );
  }

  /** O batente do lado da sala, da cor da tábua ou do vidro. */
  roomFrame(material: 'board' | 'glass'): void {
    this.frame(SEAM, OUTER, material === 'glass' ? GLASS : WOOD);
  }

  /** Batente: a grossura da parede, de `from` a `to`. */
  private frame(from: number, to: number, color: Color): void {
    this.face([[from, 0, NEAR], [to, 0, NEAR], [to, DOOR_HEIGHT, NEAR], [from, DOOR_HEIGHT, NEAR]], color, 0.5);
    this.face([[from, 0, FAR], [to, 0, FAR], [to, DOOR_HEIGHT, FAR], [from, DOOR_HEIGHT, FAR]], color, 0.8);
    this.face(
      [[from, DOOR_HEIGHT, NEAR], [to, DOOR_HEIGHT, NEAR], [to, DOOR_HEIGHT, FAR], [from, DOOR_HEIGHT, FAR]],
      color,
      0.35,
    );
  }

  /** As duas faces da folha de correr, com a borracha e o friso, e o batente do lado do vidro. */
  door(): void {
    this.frame(INNER, SEAM, GLASS);

    const [red, rubber, stripe] = [hex(RED_COLOR), hex('#33383b'), hex('#fff0cf')];
    const seal = NEAR + 4;
    for (const [x, out, light] of [[OUTER - 6, 0.3, 0.95], [OUTER - 14, -0.3, 0.5]] as const) {
      this.side(x, NEAR, seal, 0, DOOR_HEIGHT, rubber, light, SLIDE);
      this.side(x, seal, FAR, 0, DOOR_HEIGHT, red, [light, light * 0.85, light * 0.75, light * 0.9], SLIDE);
      this.side(x + out, seal, FAR, 44, 48, stripe, light, SLIDE);
    }
    this.face(
      [[OUTER - 14, 0, NEAR], [OUTER - 6, 0, NEAR], [OUTER - 6, DOOR_HEIGHT, NEAR], [OUTER - 14, DOOR_HEIGHT, NEAR]],
      rubber,
      1,
      SLIDE,
    );
  }

  /** Luzinha em cima da porta, do lado da sala: verde = livre, vermelha = trancada. */
  lamp(paint: string): void {
    const color = hex(paint);
    const [x, from, to, bottom, top] = [OUTER + 3, DOOR_DEPTH - 9, DOOR_DEPTH + 9, DOOR_HEIGHT + 9, DOOR_HEIGHT + 15];
    this.face([[x, bottom, from], [x, bottom, to], [x, top, to], [x, top, from]], color, 1, 0, true);
    this.face([[OUTER, bottom, from], [x, bottom, from], [x, top, from], [OUTER, top, from]], color, 0.8, 0, true);
    this.face([[OUTER, bottom, from], [x, bottom, from], [x, bottom, to], [OUTER, bottom, to]], color, 0.6, 0, true);
  }

  /** O que a malha da sala já desenha: serve só para refazer a profundidade. */
  shell(opening: 'door' | 'hatch'): void {
    const none: Color = [0, 0, 0];
    if (opening === 'door') {
      this.side(OUTER, 0, NEAR, 0, TOP, none);
      this.side(OUTER, NEAR, FAR, DOOR_HEIGHT, TOP, none);
      this.side(OUTER, FAR, ROOM_INNER.depth, 0, TOP, none);
    } else {
      for (const corners of aroundHole()) {
        this.face(corners.map(([depth, height]): Point => [OUTER, height, depth]) as [Point, Point, Point, Point], none);
      }
    }
    this.face([[SEAM, 0, 0], [OUTER, 0, 0], [OUTER, TOP, 0], [SEAM, TOP, 0]], none);
    this.face(
      [[INNER, 0, GLASS_RECESS], [SEAM, 0, GLASS_RECESS], [SEAM, TOP, GLASS_RECESS], [INNER, TOP, GLASS_RECESS]],
      none,
    );
    // E o vidro de cima: onde o elevador termina, nenhuma parede do outro andar o protege.
    for (const below of [SLAB, TOP]) {
      const [bottom, top] = [below + BOARD_THICKNESS, below - SLAB - BOARD_THICKNESS];
      this.face(
        [[0, bottom, GLASS_RECESS], [OUTER, bottom, GLASS_RECESS], [OUTER, top, GLASS_RECESS], [0, top, GLASS_RECESS]],
        none,
      );
    }
  }

  /** A frente da laje embaixo de uma sala e o teto da de baixo, só para a profundidade. Tem 1 de largura: quem desenha a estica. */
  edge(): void {
    const none: Color = [0, 0, 0];
    this.face([[0, 0, 0], [1, 0, 0], [1, SLAB, 0], [0, SLAB, 0]], none);
    // No vidro, e não na tábua: se embaixo houver um elevador, o cano dele sobe até ali
    const top = SLAB + BOARD_THICKNESS;
    this.face([[0, top, 0], [1, top, 0], [1, top, BACK], [0, top, BACK]], none);
  }

  /** O piso e o fundo da laje. A frente das tábuas não entra: a do elevador só é desenhada depois. */
  levels(leadsTo: 'room' | 'elevator'): void {
    const [floor, below] = leadsTo === 'room' ? [0, SLAB] : [FLOOR, SLAB + BOARD_THICKNESS];
    const none: Color = [0, 0, 0];
    for (const [from, to, heights] of [[0, INNER, [floor, below]], [INNER, OUTER, [0, SLAB]]] as const) {
      for (const height of heights) {
        this.face([[from, height, 0], [to, height, 0], [to, height, BACK], [from, height, BACK]], none);
      }
    }
  }
}
