import { CLOSET } from '../../sim/furniture/index.ts';
import { CLOSET_BRANDS } from '../scenery/closetBrand.ts';
import { AJAR, type Closet, leafPoint } from '../scenery/closets.ts';
import { FLAT_EYE_Y, flatScale } from '../scenery/rooms.ts';

// As portas dos armários no modo sem placa de vídeo: pintadas uma vez só, na foto da sala, em perspectiva.

/** Faixas em pé de cada folha: cada uma tem a sua distância, e é isso que dá a perspectiva. */
const STRIPS = 16;
/** De lado, a folha pega menos luz. */
const SHADE = `rgba(8, 9, 22, ${0.55 * (1 - Math.cos(AJAR))})`;

/** Leva um ponto da folha ao lugar dele na foto. */
type Place = (along: number, up: number, out: number) => { x: number; y: number; scale: number };

/** Pinta as duas portas. A origem do desenho é o meio da sala, na altura do piso. `sheet`: todas as caixas, lado a lado. */
export function paintCloset(context: CanvasRenderingContext2D, sheet: HTMLCanvasElement, { x: middle, brands }: Closet): void {
  brands.forEach((brand, i) => {
    const side = i ? 1 : -1;
    const at: Place = (along, up, out) => {
      const { x, depth } = leafPoint(along, out);
      const scale = flatScale(depth);
      return { x: (middle + side * x) * scale, y: (FLAT_EYE_Y - up) * scale - FLAT_EYE_Y, scale };
    };
    paintPrint(context, sheet, CLOSET_BRANDS.indexOf(brand), side, at);
    paintEdge(context, at);
    paintKnob(context, at);
  });
}

/** A estampa da caixa. */
function paintPrint(
  context: CanvasRenderingContext2D, sheet: HTMLCanvasElement, brand: number, side: 1 | -1, at: Place,
): void {
  const column = sheet.width / CLOSET_BRANDS.length;
  const front = CLOSET.thick / 2;
  for (let i = 0; i < STRIPS; i++) {
    const [from, to] = [at((i / STRIPS) * CLOSET.halfWidth, 1, front), at(((i + 1) / STRIPS) * CLOSET.halfWidth, 1, front)];
    const top = at(((i + 0.5) / STRIPS) * CLOSET.halfWidth, CLOSET.height - 0.5, front).y;
    // A folha da direita começa no fim da estampa
    const part = side > 0 ? STRIPS - 1 - i : i;
    const [left, width, height] = [Math.min(from.x, to.x), Math.abs(to.x - from.x) + 0.35, (from.y + to.y) / 2 - top];
    context.drawImage(sheet, (brand + part / STRIPS) * column, 0, column / STRIPS, sheet.height, left, top, width, height);
    context.fillStyle = SHADE;
    context.fillRect(left, top, width, height);
  }
}

/** A grossura da caixa, na ponta. */
function paintEdge(context: CanvasRenderingContext2D, at: Place): void {
  const half = CLOSET.thick / 2;
  context.fillStyle = '#7d7488';
  context.beginPath();
  for (const [up, out] of [[1, -half], [1, half], [CLOSET.height - 0.5, half], [CLOSET.height - 0.5, -half]] as const) {
    const { x, y } = at(CLOSET.halfWidth, up, out);
    context.lineTo(x, y);
  }
  context.fill();
}

/** O puxador, uma cabeça de alfinete. */
function paintKnob(context: CanvasRenderingContext2D, at: Place): void {
  const { inset, height, radius, out } = CLOSET.knob;
  const knob = at(CLOSET.halfWidth - inset, height, CLOSET.thick / 2 + out * 0.7);
  for (const [size, shift, color] of [[1.15, 0, '#5d5a68'], [1, 0, '#c9c4d4'], [0.5, 0.35, '#f7f3f8']] as const) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(knob.x - shift * radius, knob.y - shift * radius, radius * size * knob.scale, 0, Math.PI * 2);
    context.fill();
  }
}
