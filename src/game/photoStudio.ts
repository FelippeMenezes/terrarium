import type { Look, Personality } from '../sim/types';
import {
  CHARACTER_SCALE, type Clip, CLIPS, FRAME_COUNT, FRAME_HEIGHT, FRAME_WIDTH, GROUND, isLying, lieLift,
  SHEET_COLUMNS, SIDE_FROM,
} from './characters';
import type { View } from './gl';
import { figureOf, FIGURES, solve } from './poses';
import { type Posed, ResidentModels } from './ResidentModels';
import { BONES, restJoints, toBones } from './skeleton';

// O estúdio fotografa um Red já vestido, em todas as poses, com os mesmos modelos do modo 3D. É
// assim que o modo sem placa de vídeo acompanha qualquer roupa nova: fotos prontas de cada
// combinação de corpo, rosto, cabelo e roupa seriam milhares de arquivos.
//
// O Chrome sabe imitar o WebGL no processador. É lento demais para o jogo inteiro, mas serve bem
// para fotos pequenas, tiradas uma vez só.

/** Cada foto sai com o dobro do tamanho e é reduzida: é o que deixa as bordas lisas. */
const OVERSIZE = 2;
/** Câmera levemente de cima, em radianos, e tão longe que a perspectiva some. */
const TILT = 0.13;
const VIEW: View = {
  x: 0, y: (FRAME_HEIGHT / 2 - GROUND) * CHARACTER_SCALE,
  width: FRAME_WIDTH * CHARACTER_SCALE, height: FRAME_HEIGHT * CHARACTER_SCALE, distance: 20000,
};

/** Luz ambiente e três lâmpadas, direção e cor: principal quente, frente fria e contorno. */
const LIGHT = new Float32Array([
  0.3, 0.32, 0.38,
  -0.42, 0.64, 0.64, 0.5, 0.46, 0.4,
  0.74, 0.1, 0.66, 0.12, 0.14, 0.18,
  0.72, 0.4, -0.56, 0.14, 0.14, 0.16,
]);

/** O que uma foto mostra. Contorno e silhueta usam a versão 'plain', sem sombra nem "z". */
export type Shot = 'full' | 'plain';

/** Quadros de todas as animações, na ordem da folha. */
const FRAMES = (Object.keys(CLIPS) as Clip[]).flatMap((clip) => (
  Array.from({ length: CLIPS[clip].length }, (_, i) => {
    // Deitar de ladinho só tem os quadros que diferem de deitar de costas.
    const index = clip === 'lieSide' ? SIDE_FROM + i : i;
    const length = clip === 'lieSide' ? CLIPS.lie.length : CLIPS[clip].length;
    const lift = isLying(clip) ? lieLift(index / (CLIPS.lie.length - 1)) : 0;
    return { clip, time: index / length, cycle: i / CLIPS[clip].length, lift };
  })
));

/** Gira os ossos para a câmera ver o Red um pouco de cima. */
function tilt(pose: Float32Array): void {
  const [cos, sin] = [Math.cos(TILT), Math.sin(TILT)];
  for (let bone = 0; bone < BONES.length; bone++) {
    for (let i = 0; i < 4; i++) {
      const at = bone * 12 + i;
      const [y, z] = [pose[at + 4]!, pose[at + 8]!];
      pose[at + 4] = y * cos - z * sin;
      pose[at + 8] = y * sin + z * cos;
    }
  }
}

export class PhotoStudio {
  private readonly models: ResidentModels;

  private constructor(
    private readonly gl: WebGLRenderingContext, private readonly canvas: HTMLCanvasElement,
  ) {
    this.models = new ResidentModels(gl, () => undefined);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.enable(gl.SCISSOR_TEST);
  }

  /** null = nem o WebGL imitado existe neste navegador. */
  static open(): PhotoStudio | null {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(VIEW.width * OVERSIZE) * SHEET_COLUMNS;
    canvas.height = Math.round(VIEW.height * OVERSIZE);
    const gl = canvas.getContext('webgl', { antialias: false });
    return gl && new PhotoStudio(gl, canvas);
  }

  /** Uma folha com todos os quadros, em pixels de mapa: 1 unidade do Red = CHARACTER_SCALE. */
  async photograph(look: Look, personality: Personality, shot: Shot): Promise<HTMLCanvasElement> {
    await this.models.ready(look.outfit);
    const { gl, models, canvas } = this;
    const frame = { width: canvas.width / SHEET_COLUMNS, height: canvas.height };
    const cell = { width: Math.round(VIEW.width), height: Math.round(VIEW.height) };
    const sheet = document.createElement('canvas');
    sheet.width = cell.width * SHEET_COLUMNS;
    sheet.height = cell.height * Math.ceil(FRAME_COUNT / SHEET_COLUMNS);
    const context = sheet.getContext('2d', { willReadFrequently: true })!;
    context.imageSmoothingQuality = 'high';

    const figure = figureOf(look);
    const rest = restJoints(FIGURES[figure]);
    for (let first = 0; first < FRAME_COUNT; first += SHEET_COLUMNS) {
      // Uma fileira por vez: um canvas pequeno cabe em qualquer computador.
      const top = (first / SHEET_COLUMNS) * cell.height;
      FRAMES.slice(first, first + SHEET_COLUMNS).forEach(({ clip, time, cycle, lift }, column) => {
        const solved = solve(clip, time, personality, figure);
        const pose = toBones(solved, rest);
        tilt(pose);
        const red: Posed = {
          x: 0, y: -lift * CHARACTER_SCALE, depth: 0, yaw: 0, shaft: null, pose, light: LIGHT,
          resident: { personality, look },
        };
        gl.viewport(column * frame.width, 0, frame.width, frame.height);
        gl.scissor(column * frame.width, 0, frame.width, frame.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        models.begin(VIEW, 'solid');
        models.draw(red, false, false);
        if (shot === 'full' && lift === 0) drawShadow(context, column * cell.width, top, cell);
        if (shot === 'full' && solved.sleep) drawSnore(context, column * cell.width, top, cycle);
      });
      context.drawImage(canvas, 0, top, sheet.width, cell.height);
      // Devolve o controle ao navegador entre uma fileira e outra, para o jogo não travar.
      await new Promise((next) => { setTimeout(next, 0); });
    }
    return sheet;
  }
}

function drawShadow(
  context: CanvasRenderingContext2D, x: number, y: number, cell: { width: number },
): void {
  const radius = 15 * CHARACTER_SCALE;
  context.save();
  context.translate(x + cell.width / 2, y + (GROUND - 0.2) * CHARACTER_SCALE);
  context.scale(1, 0.23);
  const fade = context.createRadialGradient(0, 0, radius * 0.1, 0, 0, radius);
  fade.addColorStop(0, 'rgba(0,0,0,0.42)');
  fade.addColorStop(0.5, 'rgba(0,0,0,0.24)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = fade;
  context.fillRect(-radius, -radius, radius * 2, radius * 2);
  context.restore();
}

/** O "z" de quem dorme sobe, cresce e some. */
function drawSnore(context: CanvasRenderingContext2D, x: number, y: number, cycle: number): void {
  const at = (units: number) => units * CHARACTER_SCALE;
  context.fillStyle = `rgba(255,255,255,${0.95 - cycle * 0.7})`;
  context.font = `bold ${at(8 + cycle * 5)}px sans-serif`;
  context.fillText('z', x + at(44 + cycle * 8), y + at(52 - cycle * 24));
}
