import type { Layout } from '../../sim/aquarium/layout.ts';
import { FLOORS, MODULE_WIDTH } from '../../sim/aquarium/map.ts';
import { glassDecks, glassJoints, glassWalls, JOINT_HALF, onRoof } from '../scenery/glass.ts';
import { BOARD_THICKNESS, FLOOR_HEIGHT, floorY, MAP_HEIGHT, MAP_WIDTH, WALL_WIDTH } from '../scenery/rooms.ts';
import type { ColorMesh, Placement } from '../webgl/ColorMesh.ts';
import type { View } from '../webgl/gl.ts';
import { buildDecks, buildFrame, buildGlass, buildGravel, buildJoint, buildPane, buildShine } from './tankShapes.ts';

/** Um lugar em que uma peça de vidro se repete: onde desenhar, e o trecho do andar que ela ocupa. */
interface GlassPlace extends Placement { left: number; width: number; floor: number }

/** Uma peça de vidro e todos os lugares dela. Os lugares são calculados uma vez só, ao abrir o jogo. */
class RepeatedGlass {
  /** Os que aparecem na tela. A lista é reaproveitada, para não criar outra a cada quadro. */
  private readonly seen: GlassPlace[] = [];

  constructor(private readonly mesh: ColorMesh, private readonly places: readonly GlassPlace[]) {}

  /** `first` e `last`: andares que aparecem na tela. */
  draw(view: View, first: number, last: number): void {
    const { seen } = this;
    const [from, to] = [view.x - view.width / 2 - 30, view.x + view.width / 2 + 30];
    seen.length = 0;
    for (const place of this.places) {
      if (place.floor >= first && place.floor <= last && place.left < to && place.left + place.width > from) seen.push(place);
    }
    if (seen.length) this.mesh.draw(view, seen);
  }
}

/** O aquário em si: a moldura de metal, o cascalho do fundo e o vidro entre os andares e em cima do primeiro. */
export class Tank3D {
  private readonly frame: ColorMesh;
  private readonly gravel: ColorMesh;
  /** As placas deitadas entre os andares, as emendas delas e os reflexos, na ordem em que são pintadas. */
  private readonly lying: RepeatedGlass[];
  /** O piso e o teto das salas de vidro. null: não há nenhuma. */
  private readonly decks: ColorMesh | null;
  /** Vidros em pé. São 4 moldes: ao lado de uma sala de vidro, tomam o lugar da tábua. */
  private readonly standing: RepeatedGlass[];

  constructor(private readonly gl: WebGLRenderingContext, layout: Layout) {
    this.frame = buildFrame(gl);
    this.gravel = buildGravel(gl);
    const decks = glassDecks(layout);
    this.decks = decks.length ? buildDecks(gl, decks) : null;

    // O andar -1 é o vidro em cima do aquário.
    const plates = Array.from({ length: FLOORS + 1 }, (_, i): GlassPlace => (
      { x: 0, y: glassY(i - 1), left: 0, width: MAP_WIDTH, floor: i - 1 }));
    const joints = glassJoints(layout);
    this.lying = [
      new RepeatedGlass(buildGlass(gl), plates),
      new RepeatedGlass(buildJoint(gl), [...onRoof(joints), ...joints].map(({ x, floor }) => (
        { x, y: glassY(floor), left: x - JOINT_HALF, width: JOINT_HALF * 2, floor }))),
      new RepeatedGlass(buildShine(gl), shinePlaces(layout)),
    ];

    const walls = glassWalls(layout);
    this.standing = [false, true].flatMap((left) => [false, true].map((right) => (
      new RepeatedGlass(buildPane(gl, left, right), walls.filter(({ bare }) => bare[0] === left && bare[1] === right)
        .map(({ x, floor }) => ({ x, y: floorY(floor), left: x - WALL_WIDTH, width: WALL_WIDTH * 2, floor }))))));
  }

  /** A moldura de metal, na frente de tudo. */
  drawFrame(view: View): void {
    this.frame.draw(view);
  }

  /** O cascalho do fundo. */
  drawGravel(view: View): void {
    // Quase nunca aparece, e tem milhares de triângulos.
    if (view.y + view.height / 2 > MAP_HEIGHT - 40) this.gravel.draw(view);
  }

  /** Todo o vidro, com as emendas e os reflexos nas salas. */
  drawGlass(view: View): void {
    const { gl } = this;
    const first = Math.floor((view.y - view.height / 2) / FLOOR_HEIGHT) - 1;
    const last = Math.floor((view.y + view.height / 2) / FLOOR_HEIGHT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (const glass of this.lying) glass.draw(view, first, last);
    this.decks?.draw(view);
    // Um andar a mais: a emenda de cima fica no teto, que é da laje do andar de cima.
    for (const glass of this.standing) glass.draw(view, first, last + 1);
    gl.disable(gl.BLEND);
  }
}

/** Altura do alto da placa de vidro que fica embaixo do piso de um andar. */
const glassY = (floor: number) => floorY(floor) + BOARD_THICKNESS;

/** Um reflexo por módulo de sala. As do primeiro andar têm outro em cima, no vidro do alto do aquário. */
function shinePlaces({ rooms }: Layout): GlassPlace[] {
  return rooms.flatMap(({ left, width, modules, floor: storey }) => (storey === 0 ? [-1, 0] : [storey]).flatMap((floor) => (
    Array.from({ length: modules }, (_, i): GlassPlace => {
      // Muda de lugar de uma sala para outra, para a repetição não saltar aos olhos.
      const shift = (((floor + 4) * 5 + i * 3 + left / MODULE_WIDTH) % 4) * 45;
      return { x: left + i * MODULE_WIDTH + 40 + shift, y: glassY(floor), left, width, floor };
    }))));
}
