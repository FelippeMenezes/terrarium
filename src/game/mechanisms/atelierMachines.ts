import type { Layout, Room } from '../../sim/aquarium/layout.ts';
import { ATELIER, ATELIER_POSTS } from '../../sim/furniture/index.ts';
import { approach, smooth } from '../../sim/math.ts';
import type { Resident } from '../../sim/types.ts';

// O que se mexe no ateliê: a tesoura, a agulha e o volante da máquina de costura, e as luzes do traje tecnológico. Aqui ficam só as contas. As
// poses do Red (poses/atelierWork.ts) e os dois modos de desenho leem as mesmas curvas: é o que mantém as mãos nas argolas.
//
// `t`: ponto da tarefa, de 0 a 1.

/** Tesouradas em um turno. */
export const SNIPS = 4;
/** A tesoura: 1 = aberta; 0 = fechada. `t`: ponto de uma tesourada. Abre devagar e fecha depressa. */
export const gapeAt = (t: number) => 1 - smooth(t, 0.12, 0.42) + smooth(t, 0.55, 1);

/** Pontos que a máquina dá em um turno. Inteiro: a agulha termina onde começou. */
export const STITCHES = 15;
/** Quantos pontos já foram dados: liga, costura e para. */
export const stitchesAt = (t: number) => STITCHES * smooth(t, 0.06, 0.94);

/** As luzes do traje acendem dos pés à cabeça, uma parte por vez. */
export const GLOW_PARTS = 5;
/** Em que ponto o Red aperta o botão para acender, e para apagar. */
export const PRESS = { on: 0.16, off: 0.9 };
/** Quantas partes estão acesas, de 0 a GLOW_PARTS. */
export const glowAt = (t: number) => GLOW_PARTS * Math.min(1, Math.max(0, (t - PRESS.on) / 0.3)) * (1 - smooth(t, PRESS.off, 0.97));

/** O que se mexe em um ateliê. `gape`: ver gapeAt; `stitches`: pontos dados, só a parte que não é volta inteira; `glow`: ver glowAt. */
export interface AtelierUnit { room: Room; x: number; floor: number; gape: number; stitches: number; glow: number }
type Visitor = Pick<Resident, 'spot' | 'state' | 'targetX' | 'targetFloor' | 'elapsed'>;

/** Por segundo: a tesoura que se abre sozinha, a agulha que acaba o ponto e as luzes que se apagam, quando o Red vai embora no meio. */
const [OPENING, LAST_STITCH, FADING] = [2.5, 1.5, 9];
/** Em quantos milissegundos a tesoura acompanha as mãos. */
const FOLLOW = 25;

export const atelierUnitsOf = (layout: Layout): AtelierUnit[] => layout.rooms
  .filter(({ activity }) => activity === 'atelier')
  .map((room) => ({ room, x: room.left + room.width / 2, floor: room.floor, gape: 1, stitches: 0, glow: 0 }));

/**
 * Move tudo. `turn`: quantos segundos dura um turno; quem fica mais que isso repete o gesto. `late`: segundos que ainda faltam para o próximo
 * passo da simulação, para andar junto com o Red, que também é suavizado. Devolve se algo se mexeu.
 */
export function moveAtelier(units: readonly AtelierUnit[], residents: readonly Visitor[], delta: number, turn: number, late = 0): boolean {
  let moving = false;
  const seconds = delta / 1000;
  for (const unit of units) {
    const timeOf = (task: 'cut' | 'sew' | 'wire'): number | null => {
      const visitor = residents.find(({ spot, state, targetX, targetFloor }) => spot === task && state === 'doing'
        && targetFloor === unit.floor && Math.abs(targetX - unit.x - ATELIER_POSTS[task].x) < 1);
      return visitor ? (Math.max(0, visitor.elapsed - late) / turn) % 1 : null;
    };
    const { gape, stitches, glow } = unit;
    const [cut, sew, wire] = [timeOf('cut'), timeOf('sew'), timeOf('wire')];
    unit.gape = cut === null ? approach(gape, 1, OPENING * seconds) : gape + (gapeAt((cut * SNIPS) % 1) - gape) * (1 - Math.exp(-delta / FOLLOW));
    // Largada no meio, a agulha termina o ponto e para no alto
    unit.stitches = sew === null ? (stitches > 0 ? approach(stitches, 1, LAST_STITCH * seconds) % 1 : 0) : stitchesAt(sew) % 1;
    unit.glow = wire === null ? approach(glow, 0, FADING * seconds) : glowAt(wire);
    moving ||= unit.gape !== gape || unit.stitches !== stitches || unit.glow !== glow;
  }
  return moving;
}

/** Quanto a agulha está abaixo do ponto mais alto. */
export const needleDrop = (stitches: number) => (ATELIER.needle.travel * (1 - Math.cos(stitches * Math.PI * 2))) / 2;
/** Quanto do brilho esta parte do traje tem, de 0 a 1. A 0 é a das botas. */
export const partGlow = (glow: number, part: number) => Math.min(1, Math.max(0, glow - part));

/** O meio de uma argola da tesoura, na sala. `side`: 1 = a de cima. */
export function ringAt(gape: number, side: 1 | -1): { x: number; y: number; depth: number } {
  const { x, y, depth, handle, ring, gape: widest } = ATELIER.scissors;
  // Fechada, as argolas se encostam
  const angle = Math.asin(ring / handle) + gape * widest;
  return { x: x + Math.cos(angle) * handle, y: y + side * Math.sin(angle) * handle, depth };
}
