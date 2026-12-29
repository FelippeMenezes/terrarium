// Pinta as roupas, ponto a ponto, no molde de src/game/skinLayout.ts.
// O cinza médio (0,5) vira a cor escolhida pelo jogador; mais escuro é sombra ou costura, e mais
// claro vai em direção ao branco. A transparência diz onde não há pano.
import { WAISTBAND } from '../../src/game/garments.ts';
import { CHARTS, SKIN_HEIGHT, SKIN_WIDTH, SPREAD } from '../../src/game/skinLayout.ts';

/** Amostras por lado de cada ponto: alisa as bordas. */
const SAMPLES = 3;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (from, to, v) => { const k = clamp((v - from) / (to - from)); return k * k * (3 - 2 * k); };
/** 1 em cima da linha, 0 a mais de `width` dela. */
const line = (distance, width) => 1 - smooth(width * 0.5, width, Math.abs(distance));

/** Ruído suave em 3D, sempre igual. */
function noise(x, y, z) {
  const hash = (i, j, k) => { const n = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return n - Math.floor(n); };
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [x - i, y - j, z - k].map((f) => f * f * (3 - 2 * f));
  const mix = (a, b, t) => a + (b - a) * t;
  const row = (dj, dk) => mix(hash(i, j + dj, k + dk), hash(i + 1, j + dj, k + dk), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w) * 2 - 1;
}

/**
 * Dobras do pano. São calculadas no espaço, em volta do corpo, e não na imagem: assim frente e
 * costas se encontram na costura do lado. `slant` inclina as dobras.
 */
function folds({ side, front, y }, scale, slant) {
  const [x, z] = [side * 5, front * 4];
  const bent = y + slant * Math.abs(side) * 5 + noise(x * 0.3, y * 0.3, z * 0.3) * 1.6;
  const ridge = noise(x * 0.16 * scale, bent * 0.55 * scale, z * 0.16 * scale + 7);
  const small = noise(x * 0.4 * scale + 3, bent * 1.1 * scale, z * 0.4 * scale);
  return ridge * 0.7 + small * 0.3;
}

/** Camisetas e regatas. Devolve o cinza e o quanto há de pano, em unidades até a borda. */
function top(garment, at) {
  const { region, back, side, y } = at;
  const { neck: [half, drop], sleeve, hem, strap, vNeck, print, fit } = garment;
  let inside;
  let tone = 0.5;
  let trim = 9;
  if (region === 'leg') return null;
  if (region === 'arm') {
    if (!sleeve) return null;
    // 19 unidades de braço
    inside = (sleeve - y) * 19;
    tone += folds({ ...at, y: y * 19 }, 1, 0.3) * (0.05 + fit * 0.05);
    tone -= line(inside - 0.75, 0.16) * 0.09;
  } else {
    const x = side * 6;
    const deep = back ? 1.7 : drop;
    const across = clamp(Math.abs(x) / half);
    const edge = 18.4 - (vNeck && !back ? deep * (1 - across) : deep * Math.sqrt(1 - across ** 2));
    // Distância até a gola: na vertical no meio, na horizontal perto do pescoço.
    const collar = Math.abs(x) >= half ? Math.hypot(Math.abs(x) - half, Math.max(0, 18.4 - y)) : (edge - y) * (vNeck && !back ? 0.6 : 0.85);
    trim = collar;
    if (strap) {
      const [outer, armhole] = strap;
      const hole = Math.hypot((7.6 - Math.abs(x)) / (7.6 - outer), Math.min(0, y - 16) / armhole);
      trim = Math.min(trim, (hole - 1) * (7.6 - outer) * (y > 14 ? 1 : 1.3));
    }
    const bottom = y + hem;
    inside = Math.min(trim, bottom);

    // Sombra embaixo do peito, puxadas a partir das axilas e acúmulo de pano na cintura
    const waist = Math.exp(-(((y - 3.5) / 3.5) ** 2));
    const pull = Math.exp(-(((y - 11) / 3) ** 2)) * smooth(0.35, 0.95, Math.abs(side));
    tone += folds(at, 1, -0.35) * (0.035 + 0.06 * waist + 0.05 * pull + 0.025 * fit);
    tone -= 0.035 * Math.exp(-(((y - 9) / 1.4) ** 2)) * (back ? 0.4 : 1);
    if (back) tone -= 0.03 * Math.exp(-((side / 0.12) ** 2)) * smooth(0, 6, y) * smooth(15, 11, y);
    tone -= line(bottom - 0.8, 0.16) * 0.1;
    if (bottom < 0.3) tone -= 0.07;

    if (print === 'band' && !back && Math.abs(y - 9.4) < 1.5) tone = 0.95 + (tone - 0.5) * 0.8;
    if (print === 'band' && back && Math.abs(y - 9.4) < 1.5) tone = 0.95 + (tone - 0.5) * 0.8;
    if (print === 'ribs') tone += Math.sin(Math.asin(clamp(side, -1, 1)) * 46) * 0.035;
    if (print === 'jersey' && Math.abs(side) > 0.9) tone = 0.95 + (tone - 0.5) * 0.7;
  }
  if (print === 'trim' || print === 'jersey') {
    if (trim < 0.75) tone = 0.94;
    tone -= line(trim - 0.8, 0.16) * 0.12;
  } else {
    // Ribana da gola
    if (trim < 0.8) tone -= 0.045;
    tone -= line(trim - 0.85, 0.16) * 0.1;
  }
  return { tone, inside };
}

function bottom(garment, at) {
  const { region, back, side, y } = at;
  if (region === 'arm') return null;
  const { leg, print } = garment;
  const jeans = print === 'jeans';
  let tone = 0.5;
  let inside;
  /** Para o lado de fora do corpo. */
  const out = Math.abs(side);
  if (region === 'torso') {
    inside = WAISTBAND - y;
    tone += folds(at, 1.1, 0.5) * 0.06;
    const x = side * 6;
    if (y > WAISTBAND - 1.3) {
      tone -= 0.05;
      // Passadores do cinto
      if (Math.abs(out - 0.45) < 0.035 || (back && out < 0.035)) tone -= 0.08;
      if (!back && Math.hypot(x, y - WAISTBAND + 0.65) < 0.32) tone = 0.78;
    }
    tone -= line(y - WAISTBAND + 1.3, 0.16) * 0.15;
    if (!back) {
      // Braguilha, bolsos da frente e rugas que saem da virilha
      if (y < 1.1 && y > -3.6) {
        tone -= line(x, 0.13) * 0.16;
        if (jeans) tone += line(x - 0.85 + Math.max(0, -2.4 - y) * 0.6, 0.12) * 0.1;
      }
      const pocket = Math.hypot((out - 1) * 6, (y - 1.2) * 1.1) - 2.9;
      if (y < 1.1) {
        tone -= line(pocket, 0.18) * 0.14;
        if (jeans) tone += line(pocket + 0.32, 0.12) * 0.08;
        if (pocket < 0) tone -= 0.03;
      }
      tone -= Math.exp(-((x / 1.3) ** 2)) * smooth(-2.5, -5.5, y) * 0.09;
      if (jeans) tone += Math.sin((y + out * 2.4) * 3.2) * 0.025 * Math.exp(-(((y + 2.6) / 1.6) ** 2)) * smooth(0.1, 0.4, out);
    } else {
      tone -= line(x, 0.14) * smooth(1.4, 0.6, y) * 0.14;
      // Bolsos de trás
      const px = Math.abs(Math.abs(x) - 2.7) - 1.35;
      const py = Math.abs(y + 1.3) - 1.5 + (y < -1.3 ? Math.abs(Math.abs(x) - 2.7) * 0.35 : 0);
      const patch = Math.max(px, py);
      if (patch < 0) tone += 0.02;
      tone -= line(patch, 0.16) * 0.15;
      if (jeans) tone += line(patch + 0.3, 0.12) * 0.09;
      // Linha embaixo do bumbum
      tone -= Math.exp(-(((y + 5.2) / 0.7) ** 2)) * smooth(0.05, 0.3, out) * 0.07;
    }
  } else {
    // 27 unidades de perna
    inside = (leg - y) * 27;
    const knee = Math.exp(-(((y - 0.5) / 0.06) ** 2));
    const cuff = smooth(leg - 0.16, leg, y);
    tone += folds({ ...at, y: y * 27 }, 1, 0.25) * (0.045 + 0.06 * knee + 0.08 * cuff);
    if (back) tone -= knee * 0.06;
    if (jeans && !back) {
      // Desbotado na frente da coxa e no joelho
      tone += 0.09 * Math.exp(-((side / 0.5) ** 2)) * (smooth(0.06, 0.2, y) * smooth(0.46, 0.32, y) + 0.8 * knee);
    }
    if (print === 'cargo' && side > 0.42) {
      const pocket = Math.max(Math.abs(side - 0.95) * 4 - 1.7, Math.abs(y - 0.3) * 27 - 2.1);
      if (pocket < 0) tone += 0.025;
      tone -= line(pocket, 0.18) * 0.16;
      if (pocket < 0) tone -= line((y - 0.3) * 27 + 1, 0.16) * 0.12;
    }
    tone -= line(inside - 0.8, 0.16) * 0.12;
    if (jeans) tone += line(inside - 0.55, 0.12) * 0.08;
  }
  // Costura do lado
  tone -= line((out - 1) * 5, 0.2) * 0.1;
  // Trama do tecido
  tone += noise(side * 40, y * (region === 'leg' ? 90 : 4), back ? 5 : 0) * (jeans ? 0.022 : 0.01);
  return { tone, inside };
}

/** Cueca, e top para elas. */
function underwear(gender, { region, back, side, y }) {
  let inside = -1;
  if (region === 'torso') {
    const x = Math.abs(side) * 6;
    inside = Math.min(1.2 - y, 9);
    if (gender === 'female' && y > 5) {
      const neck = 13.6 - (back ? 0.4 : 1) * Math.sqrt(Math.max(0, 1 - (x / 5) ** 2)) - y;
      inside = Math.max(-1, Math.min(neck, y - 8.2));
      if (x > 3 && x < 4 && y > 12) inside = Math.max(inside, 0.5 - Math.abs(x - 3.5));
    }
  } else if (region === 'leg') inside = (0.1 - y) * 27;
  return { tone: inside < 0.7 ? 0.44 : 0.5, inside };
}

/** Pinta uma peça e devolve a imagem em WebP. */
export async function paintSkin(garment, { number }) {
  const canvas = new OffscreenCanvas(SKIN_WIDTH, SKIN_HEIGHT);
  const context = canvas.getContext('2d');
  const image = context.createImageData(SKIN_WIDTH, SKIN_HEIGHT);
  const paint = garment.gender ? (at) => underwear(garment.gender, at) : (at) => (garment.kind === 'top' ? top : bottom)(garment, at);
  for (const [region, { x: left, width, top: high, bottom: low }] of Object.entries(CHARTS)) {
    for (const back of [false, true]) {
      for (let column = 0; column < width; column++) {
        for (let row = 0; row < SKIN_HEIGHT; row++) {
          let [sum, cover] = [0, 0];
          for (let i = 0; i < SAMPLES * SAMPLES; i++) {
            const [dx, dy] = [((i % SAMPLES) + 0.5) / SAMPLES, (Math.floor(i / SAMPLES) + 0.5) / SAMPLES];
            const around = clamp((column + dx - 1) / (width - 2)) * 2 * SPREAD - SPREAD;
            const angle = (around * Math.PI) / 2;
            const y = high - ((row + dy) / SKIN_HEIGHT) * (high - low);
            const drawn = paint({ region, back, side: Math.sin(angle), front: Math.cos(angle) * (back ? -1 : 1), y });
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
    for (const [middle, size, y] of [[x + width / 2, 44, 7.4], [x + width * 1.5, 62, 6.4]]) {
      context.font = `900 ${size}px "Liberation Sans", Arial, sans-serif`;
      context.fillText(number, middle, ((high - y) / (high - low)) * SKIN_HEIGHT, width * 0.42);
    }
  }
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.92 });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
