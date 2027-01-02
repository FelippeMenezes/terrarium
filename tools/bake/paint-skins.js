// Pinta as roupas, ponto a ponto, no molde de src/game/residents/skinLayout.ts.
// O cinza médio (0,5) vira a cor escolhida pelo jogador; mais escuro é sombra ou costura, e mais
// claro vai em direção ao branco. A transparência diz onde não há pano.
import { UNIFORM_SLEEVE, WAISTBAND } from '../../src/game/residents/garments.ts';
import { CHARTS, CUFF, LIMB, SKIN_HEIGHT, SKIN_WIDTH } from '../../src/game/residents/skinLayout.ts';

/** Amostras por lado de cada ponto: alisa as bordas. */
const SAMPLES = 3;
/** Meia largura do peito, na régua do molde, e a altura da base do pescoço. */
const CHEST = 6;
const COLLAR = 17.5;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (from, to, v) => { const k = clamp((v - from) / (to - from)); return k * k * (3 - 2 * k); };
/** 1 em cima da linha, 0 a mais de `width` dela. */
const line = (distance, width) => 1 - smooth(width * 0.4, width, Math.abs(distance));
const bump = (v, middle, width) => Math.exp(-(((v - middle) / width) ** 2));

/**
 * Uma dobra macia: sombra de um lado e luz do outro. São poucas e largas, nos lugares em que o pano
 * junta de verdade (axila, cintura, joelho e barra).
 */
const fold = (distance, width) => (bump(distance, -width * 0.5, width * 0.6) * 0.6 - bump(distance, width * 0.4, width * 0.55)) * 0.09;

/** Barra dobrada: redonda, com a sombra que ela faz no pano de cima. `d` = distância até o fim. */
function cuffTone(d) {
  if (d > CUFF.height + 1.3) return 0;
  if (d > CUFF.height) return -0.17 * smooth(CUFF.height + 1.3, CUFF.height, d);
  const k = d / CUFF.height;
  return 0.05 * Math.sin(k * Math.PI) - 0.1 * smooth(0.25, 0, k) - 0.06 * line(d - CUFF.height * 0.72, 0.22);
}

/**
 * Jaqueta acolchoada. Em pano preto a sombra não aparece: quem mostra os gomos é o brilho no alto de cada um.
 * `along`: distância ao longo da peça, em unidades. `side`: -1 a 1, de um lado ao outro.
 */
function quilt(along, side) {
  const k = (((along / 3.3) % 1) + 1) % 1;
  const puckers = Math.sin(side * 17 + Math.floor(along / 3.3) * 2.3) * 0.03 * smooth(0.35, 0, Math.min(k, 1 - k));
  return 0.47 + 0.075 * bump(k, 0.6, 0.24) - 0.24 * smooth(0.07, 0, Math.min(k, 1 - k)) + puckers;
}
/** A frente aberta da jaqueta, com a camisa polo por baixo: gola, abertura e dois botões. */
function openFront(x, side, y) {
  const wide = 1.5 + 1.7 * smooth(5, 17, y);
  const edge = x - wide;
  // O zíper, metade de cada lado
  if (edge > 0) return edge < 0.45 ? 0.72 - 0.16 * smooth(0.25, 0.45, edge) : quilt(y, side) - 0.12 * smooth(1, 0.45, edge);
  let tone = 0.36 - 0.12 * smooth(-0.6, 0, edge);
  // A gola: duas abas que descem do pescoço
  const flap = y - (13.2 + Math.abs(x - 1.5) * 0.9);
  if (flap > 0) tone = 0.53 - 0.2 * smooth(0.4, 0, flap);
  else if (x < 0.7 && y > 10) tone = Math.hypot(x, y - 11.2) < 0.34 ? 0.85 : 0.42 - line(x - 0.65, 0.14) * 0.12;
  return tone;
}

/** Camisetas e regatas. Devolve o cinza e o quanto há de pano, em unidades até a borda. */
function top(garment, { region, back, side, y }) {
  const { neck: [half, drop], sleeve, hem, strap, vNeck, print, fit } = garment;
  if (region === 'leg') return null;
  let tone = 0.5;
  if (region === 'arm') {
    if (!sleeve) return null;
    const inside = (sleeve - y) * LIMB.arm;
    if (garment.print === 'puffer') return { tone: inside < CUFF.height ? 0.5 + cuffTone(inside) : quilt(y * LIMB.arm, side), inside };
    tone += cuffTone(inside) + fold((y - 0.12 - side * 0.05) * LIMB.arm, 1.1) * smooth(1.6, 3, inside);
    return { tone, inside };
  }
  const x = Math.abs(side) * CHEST;
  const deep = back ? 1.1 : drop;
  const across = clamp(x / half);
  const edge = COLLAR - (vNeck && !back ? deep * (1 - across) : deep * Math.sqrt(1 - across ** 2));
  let trim = x >= half ? Math.hypot(x - half, Math.max(0, COLLAR - 0.4 - y)) : (edge - y) * (vNeck && !back ? 0.65 : 0.9);
  if (strap) {
    // Cava: um oval que entra pela lateral
    const [outer, armhole] = strap;
    const hole = Math.hypot((CHEST + 0.6 - x) / (CHEST + 0.6 - outer), Math.min(0, y - 15.5) / armhole);
    trim = Math.min(trim, (hole - 1) * (CHEST + 0.6 - outer) * 1.2);
  }
  const bottom = y + hem;
  const inside = Math.min(trim, bottom);
  if (print === 'puffer') return { tone: back ? quilt(y, side) : openFront(x, side, y), inside };
  // Pano que junta na cintura, puxado da axila, e a sombra embaixo do peito
  const wide = 0.7 + fit * 0.6;
  tone += fold(y - 3.6 - x * 0.28 + (back ? 0.8 : 0), 1.2) * wide * smooth(0.15, 0.6, Math.abs(side));
  tone += fold(y - 6.3 + x * 0.2, 1) * 0.6 * wide * smooth(0.3, 0.8, Math.abs(side));
  tone += fold(y - 11.6 + (x - 5) * 0.8, 0.9) * smooth(0.45, 0.9, Math.abs(side));
  tone -= 0.03 * bump(y, 8.2, 1.6) * (back ? 0 : 1);
  if (back) tone -= 0.03 * bump(side, 0, 0.12) * smooth(1, 6, y) * smooth(15, 11, y);
  tone -= line(bottom - 1.1, 0.24) * 0.09 + 0.07 * smooth(0.4, 0, bottom);

  if (print === 'band' && Math.abs(y - 9.6) < 1.6) tone += 0.44;
  if (print === 'ribs') tone += Math.sin(Math.asin(clamp(side, -1, 1)) * 40) * 0.035 * smooth(0.9, 1.3, trim);
  if (print === 'jersey' && Math.abs(side) > 0.9) tone += 0.43;
  // Gola e cavas com um viés grosso
  const contrast = print === 'trim' || print === 'jersey';
  if (trim < 0.95) tone = (contrast ? 0.94 : 0.53) - 0.1 * smooth(0.3, 0, trim);
  tone -= 0.13 * smooth(1.7, 0.95, trim) * (trim >= 0.95 ? 1 : 0);
  return { tone, inside };
}

function bottom(garment, { region, back, side, y }) {
  if (region === 'arm') return null;
  const { leg, print } = garment;
  const jeans = print === 'jeans';
  const out = Math.abs(side);
  let tone = 0.5;
  let inside;
  if (region === 'torso') {
    inside = WAISTBAND - y;
    const x = side * CHEST;
    if (inside < 1.4) {
      tone += 0.02 - 0.08 * smooth(0.3, 0, inside);
      if (Math.abs(out - 0.5) < 0.05 || (back && out < 0.05)) tone -= 0.07;
      if (!back && Math.hypot(x, inside - 0.7) < 0.42) tone = 0.82;
    } else {
      tone -= 0.12 * smooth(2.1, 1.4, inside);
      const pocket = Math.hypot((out - 1.02) * CHEST, (y - 1.8) * 1.05) - 3;
      if (!back) {
        // Braguilha, bolsos e rugas que saem da virilha
        tone -= line(x, 0.17) * smooth(-4, -3, y) * 0.12;
        tone -= line(pocket, 0.24) * 0.13;
        if (jeans) tone += line(pocket + 0.45, 0.17) * 0.09;
        tone += fold(y + 2.4 - out * 2.2, 0.7) * smooth(0.1, 0.35, out);
      } else {
        const px = Math.abs(Math.abs(x) - 2.7) - 1.45;
        const patch = Math.max(px, Math.abs(y + 1) - 1.5 + (y < -1 ? (px + 1.45) * 0.35 : 0));
        tone -= line(x, 0.18) * 0.12 + line(patch, 0.22) * 0.13;
        if (patch < 0) tone += 0.025;
        if (jeans) tone += line(patch + 0.42, 0.16) * 0.09;
      }
    }
  } else {
    inside = (leg - y) * LIMB.leg;
    const calm = smooth(2.2, 4, inside);
    // Joelho e o pano que assenta sobre a barra
    tone += fold((y - 0.46) * LIMB.leg - side * (back ? -1.2 : 1.2), 1) * (back ? 0.8 : 0.35) * calm;
    tone += fold((y - 0.54) * LIMB.leg + side * 1.4, 0.9) * (back ? 0.6 : 0.25) * calm;
    tone += fold(inside - 4.4 + side * 0.8, 0.9) * 0.5;
    if (jeans && !back) tone += 0.07 * bump(side, 0.1, 0.5) * (smooth(0.04, 0.16, y) * smooth(0.42, 0.28, y) + 0.7 * bump(y, 0.5, 0.05));
    // A dobra mostra o avesso do pano, mais claro
    if (inside < CUFF.height) tone += jeans ? 0.16 : 0.05;
    tone += cuffTone(inside);
    if (print === 'cargo' && side > 0.35) {
      const pocket = Math.max(Math.abs(side - 0.95) * 4 - 1.9, Math.abs(y - 0.2) * LIMB.leg - 1.9);
      if (pocket < 0) tone += 0.03;
      tone -= line(pocket, 0.24) * 0.14;
      if (pocket < 0) tone -= line((y - 0.2) * LIMB.leg + 0.8, 0.22) * 0.12;
    }
  }
  // Costura do lado
  tone -= line((out - 1) * 5, 0.25) * 0.07;
  return { tone, inside };
}

/** O alto do ombro visto de frente, do braço à gola: do peito para cima, o molde é plano (ver trunkProfile, em bake-models.mjs). */
const SHOULDER = [[5.6, 14.6], [5.04, 15.3], [3.72, 16.4], [2.9, 17.1]];
/** Distância até essa linha. */
const fromShoulder = (x, y) => Math.min(...SHOULDER.slice(1).map(([bx, by], i) => {
  const [ax, ay] = SHOULDER[i];
  const k = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2));
  return Math.hypot(x - ax - (bx - ax) * k, y - ay - (by - ay) * k);
}));

/**
 * O Uniforme de todo Red: um macacão justo, de uma peça só, da cor dos Reds, com uma listra branca de cada lado: a da manga segue pelo ombro
 * até a gola, e a da perna sobe pelo lado do corpo até a axila (pedido do dono, a partir de fotos de um agasalho).
 */
function uniform({ region, back, side, y }) {
  const out = Math.abs(side);
  /** A listra: `half` é o quanto ela avança a partir da costura do lado, em radianos. Vai mais para a frente: senão, só se veria de lado. */
  const striped = (tone, half, across) => {
    const inside = half - Math.acos(clamp(across, -1, 1));
    return inside > 0 ? 0.95 - 0.1 * smooth(0.06, 0, inside) + (tone - 0.5) * 0.6 : tone - 0.07 * smooth(-0.12, 0, inside);
  };
  let tone = 0.5;
  if (region === 'arm') {
    const inside = (UNIFORM_SLEEVE - y) * LIMB.arm;
    tone += fold((y - 0.12 - side * 0.05) * LIMB.arm, 1) + fold((y - 0.47 + side * 0.03) * LIMB.arm, 0.9) * 0.8 + fold((y - 0.56 - side * 0.04) * LIMB.arm, 0.8) * 0.6;
    // A listra para na costura do punho, e se alarga no alto do ombro, para encontrar a que segue até a gola
    const top_ = (1 - smooth(-0.02, 0.14, y));
    if (inside > 1.5) tone = striped(tone, back ? 0.25 + top_ * 0.35 : 0.72 + top_ * 0.5, side);
    return { tone: tone - line(inside - 1.5, 0.24) * 0.11 - 0.08 * smooth(0.4, 0, inside), inside };
  }
  if (region === 'leg') {
    tone += fold((y - 0.46) * LIMB.leg - side * (back ? -1.2 : 1.2), 1) * (back ? 0.8 : 0.4) + fold((y - 0.55) * LIMB.leg + side * 1.4, 0.9) * 0.45;
    tone += fold((y - 0.84) * LIMB.leg + side * 0.6, 0.8) * 0.7;
    return { tone: striped(tone, back ? 0.2 : 0.6, side), inside: 1 };
  }
  const x = out * CHEST;
  // O decote: um V curto, na frente
  const inside = 18.3 - y - (back ? 0 : 1.9 * clamp(1 - x / 1.9));
  tone += fold(y - 4.6 - x * 0.28, 1.1) * smooth(0.15, 0.6, out) + fold(y - 11.6 + (x - 5) * 0.8, 0.9) * smooth(0.45, 0.9, out);
  tone -= 0.03 * bump(y, 8.2, 1.6) * (back ? 0 : 1) + line((out - 1) * 5, 0.25) * 0.05;
  if (!back) tone += fold(y + 2.4 - out * 2.2, 0.7) * smooth(0.1, 0.35, out);
  // O fecho, da gola ao quadril, e a costura da gola: da cor do pano, só na sombra
  if (!back) tone -= line(x, 0.2) * 0.13 * smooth(-1, 0, y);
  // A gola acompanha o pescoço: sobe dos lados
  tone -= line(y - 16.3 - 0.8 * smooth(1.2, 3, x), 0.24) * 0.1;
  // A da perna sobe do quadril à axila
  if (y < 11.8) tone = striped(tone, back ? 0.18 : 0.42, out);
  // A da manga segue por cima do ombro, até a gola
  const edge = (back ? 0.6 : 0.95) - fromShoulder(x, y);
  if (x > 2.9 && edge > 0) tone = 0.95 - 0.12 * smooth(0.25, 0, edge);
  return { tone, inside };
}

/** Cueca, e top para elas. */
function underwear(gender, { region, back, side, y }) {
  let inside = -1;
  if (region === 'torso') {
    const x = Math.abs(side) * CHEST;
    inside = 1.2 - y;
    if (gender === 'female' && y > 5) {
      const neck = 14 - (back ? 0.4 : 1) * Math.sqrt(Math.max(0, 1 - (x / 5) ** 2)) - y;
      inside = Math.max(-1, Math.min(neck, y - 8.6));
      if (x > 2.8 && x < 4 && y > 12) inside = Math.max(inside, 0.6 - Math.abs(x - 3.4));
    }
  } else if (region === 'leg') inside = (0.14 - y) * LIMB.leg;
  return { tone: inside < 0.8 ? 0.44 : 0.5, inside };
}

/** Pinta uma peça e devolve a imagem em WebP. */
export async function paintSkin(garment, { number }) {
  const canvas = new OffscreenCanvas(SKIN_WIDTH, SKIN_HEIGHT);
  const context = canvas.getContext('2d');
  const image = context.createImageData(SKIN_WIDTH, SKIN_HEIGHT);
  const paint = {
    underwear: (at) => underwear(garment.gender, at), uniform, top: (at) => top(garment, at), bottom: (at) => bottom(garment, at),
  }[garment.kind];
  for (const [region, { x: left, width, top: high, bottom: low }] of Object.entries(CHARTS)) {
    for (const back of [false, true]) {
      for (let column = 0; column < width; column++) {
        for (let row = 0; row < SKIN_HEIGHT; row++) {
          let [sum, cover] = [0, 0];
          for (let i = 0; i < SAMPLES * SAMPLES; i++) {
            const [dx, dy] = [((i % SAMPLES) + 0.5) / SAMPLES, (Math.floor(i / SAMPLES) + 0.5) / SAMPLES];
            const around = clamp((column + dx - 2) / (width - 4)) * 2 - 1;
            const y = high - ((row + dy) / SKIN_HEIGHT) * (high - low);
            const drawn = paint({ region, back, side: Math.sin((around * Math.PI) / 2), y });
            if (!drawn || drawn.inside < 0) continue;
            cover++;
            sum += clamp(drawn.tone);
          }
          const pixel = (row * SKIN_WIDTH + left + (back ? width : 0) + column) * 4;
          image.data.fill(cover ? (sum / cover) * 255 : 128, pixel, pixel + 3);
          image.data[pixel + 3] = (cover / SAMPLES ** 2) * 255;
        }
      }
    }
  }
  context.putImageData(image, 0, 0);
  if (garment.print === 'jersey') {
    // Número do time, no peito e nas costas
    const { x, width, top: high, bottom: low } = CHARTS.torso;
    context.textAlign = 'center';
    context.fillStyle = 'rgba(245,245,245,0.95)';
    // Nas costas, o molde corre ao contrário de quem olha: o número é pintado espelhado.
    for (const [middle, size, y, flip] of [[x + width / 2, 46, 7.4, 1], [x + width * 1.5, 64, 6.4, -1]]) {
      context.font = `900 ${size}px "Liberation Sans", Arial, sans-serif`;
      context.setTransform(flip, 0, 0, 1, middle, ((high - y) / (high - low)) * SKIN_HEIGHT);
      context.fillText(number, 0, 0, width * 0.42);
    }
  }
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.92 });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
