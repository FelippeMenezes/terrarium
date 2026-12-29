// As paredes da sala de gerar energia: placas-mãe, lado a lado, em tamanho real. Roda dentro do Chrome, e o shader das
// salas (rooms.glsl) aplica a imagem na parede. É tudo pintado, com sombra e tudo: não há relevo.
// As trilhas de verdade têm décimos de milímetro e sumiriam na textura: aqui são mais grossas, e em menor número.

/** `width` por placa e `height` da parede, em unidades do mundo; `cm`: quantas valem 1 cm; `count`: placas diferentes. */
export async function paintMotherboards({ width, height, cm, count }) {
  const scale = 4;
  const canvas = new OffscreenCanvas(width * count * scale, height * scale);
  const c = canvas.getContext('2d');
  c.scale(scale, scale);
  // Sempre a mesma sequência, para a arte não mudar a cada vez que é refeita
  let seed = 11;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const BOARD = '#2f7650';
  const TRACE = '#4d9a6c';
  const PRINT = 'rgba(226, 238, 226, 0.8)';

  const rect = (x, y, w, h, color, radius = 0) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, radius);
    c.fill();
  };
  const disc = (x, y, r, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  /** Pinta uma peça com a sombra dela na placa. */
  const raised = (draw, tall = 1.5) => {
    c.save();
    c.shadowColor = 'rgba(0, 18, 8, 0.65)';
    c.shadowBlur = tall * 2 * scale;
    c.shadowOffsetX = tall * 0.5 * scale;
    c.shadowOffsetY = tall * scale;
    draw();
    c.restore();
  };
  const label = (text, x, y, size, color = PRINT) => {
    c.font = `bold ${size}px "Liberation Sans", Arial, sans-serif`;
    c.fillStyle = color;
    c.fillText(text, x, y);
  };
  /** Feixe de trilhas paralelas: riscos cada vez mais finos, ora claros, ora da cor da placa. */
  const bundle = (points, lines, thick = 1.3) => {
    c.lineJoin = 'miter';
    for (let i = lines * 2 - 1; i > 0; i -= 2) {
      for (const [wide, color] of [[i, TRACE], [i - 1, BOARD]]) {
        if (wide <= 0) continue;
        c.strokeStyle = color;
        c.lineWidth = wide * thick;
        c.beginPath();
        points.forEach(([x, y]) => c.lineTo(x, y));
        c.stroke();
      }
    }
    // Os furos onde cada feixe termina
    for (const [x, y] of [points[0], points.at(-1)]) { disc(x, y, 1.7, '#c9b26a'); disc(x, y, 0.8, '#12301f'); }
  };
  /** Chip preto, com perninhas nos dois lados. */
  const chip = (x, y, w, h, text) => {
    for (let i = 2; i < w - 1.5; i += 2.6) rect(x + i, y - 1.6, 1.3, h + 3.2, '#b9bfc0');
    raised(() => rect(x, y, w, h, '#23272a', 0.8));
    disc(x + 2.6, y + h - 2.6, 0.9, '#5d6468');
    if (text) label(text, x + 3, y + h / 2 + 1, Math.min(5, h * 0.4), '#99a2a5');
  };
  /** Capacitor visto de cima: a lata, com a faixa do polo negativo. */
  const capacitor = (x, y, r = 0.4 * cm) => {
    raised(() => disc(x, y, r, '#aeb6b9'));
    c.fillStyle = '#363c44';
    c.beginPath();
    c.arc(x, y, r, 0.4, 2.2);
    c.fill();
    disc(x, y, r * 0.55, '#c9cfd1');
  };
  /** Bobina quadrada dos reguladores de tensão. */
  const choke = (x, y) => {
    raised(() => rect(x, y, cm, cm, '#5d6467', 1.2));
    label('R22', x + 1.2, y + cm * 0.62, 3.6, '#aab1b3');
  };
  const slot = (x, y, w, h, color) => {
    raised(() => rect(x, y, w, h, color, 1));
    const [long, thin] = [w > h, 1.5];
    rect(x + (long ? 2.5 : (w - thin) / 2), y + (long ? (h - thin) / 2 : 2.5), long ? w - 5 : thin, long ? thin : h - 5, '#101314');
  };
  /** Encaixe do processador: 4,5 cm, com a moldura de metal e os contatos dourados. */
  const socket = (x, y) => {
    const side = 4.5 * cm;
    raised(() => rect(x - 4, y - 4, side + 8, side + 8, '#8d9699', 2), 2);
    rect(x, y, side, side, '#aaa48f', 1);
    for (let i = 3; i < side - 2; i += 3) for (let j = 3; j < side - 2; j += 3) {
      if (Math.abs(i - side / 2) < 8 && Math.abs(j - side / 2) < 8) continue;
      rect(x + i, y + j, 1.5, 1.5, '#85692c');
    }
    // A alavanca
    raised(() => rect(x + side + 5.5, y - 2, 1.6, side + 6, '#d2d7d9', 0.8));
  };
  /** Dissipador de alumínio, com aletas. */
  const heatsink = (x, y, side) => {
    raised(() => rect(x, y, side, side, '#7f898c', 1), 2.5);
    for (let i = 1.5; i < side - 2; i += 4) rect(x + i, y + 1.5, 2, side - 3, '#b4bcbf');
  };
  /** Pilha de relógio CR2032, com 2 cm. */
  const battery = (x, y) => {
    raised(() => disc(x, y, 1.15 * cm, '#2b3033'));
    disc(x, y, cm, '#b7bec0');
    disc(x, y, cm * 0.86, '#cdd3d4');
    label('+', x - 3, y + 1, 10, '#7c8487');
    label('CR2032', x - 6.2, y + 5, 3.4, '#7c8487');
  };
  /** Resistores e capacitores minúsculos, em fila. */
  const crumbs = (x, y, total, down = false) => {
    for (let i = 0; i < total; i++) {
      const [px, py] = down ? [x, y + i * 4.4] : [x + i * 4.4, y];
      rect(px, py, 3, 1.8, '#d0d5d2');
      rect(px + 0.8, py, 1.4, 1.8, random() < 0.5 ? '#b08b5c' : '#2b2f31');
    }
  };

  for (let board = 0; board < count; board++) {
    c.save();
    c.translate(board * width, 0);
    c.beginPath();
    c.rect(0, 0, width, height);
    c.clip();
    rect(0, 0, width, height, BOARD);
    // Áreas de cobre por baixo do verniz
    for (let i = 0; i < 9; i++) {
      rect(random() * width, random() * height, 25 + random() * 50, 18 + random() * 40, random() < 0.5 ? 'rgba(12, 62, 36, 0.35)' : 'rgba(96, 168, 118, 0.18)', 3);
    }
    /** Metade das placas é espelhada: muda o desenho sem repetir a mesma vista. */
    const flip = board % 2 === 1;
    const at = (x, w = 0) => (flip ? width - x - w : x);
    const path = (points) => points.map(([x, y]) => [at(x), y]);
    const low = board > 1;

    // Trilhas: do processador à memória, ao chipset e às bordas
    bundle(path([[88, 62], [112, 62], [122, 72], [146, 72]]), 6);
    bundle(path([[88, 88], [104, 88], [116, 100], [146, 100]]), 5);
    bundle(path([[60, 96], [60, 112], [84, 136], [120, 136]]), 6);
    bundle(path([[36, 100], [36, 128], [22, 142], [22, 178]]), 4);
    bundle(path([[136, 160], [162, 160], [174, 148], [190, 148]]), 4);
    bundle(path([[12, 60], [12, 100], [24, 112], [48, 112]]), 3);
    bundle(path([[104, 14], [104, 34], [116, 46], [138, 46]]), 3);

    socket(at(46, 4.5 * cm), 52);
    // Memória: encaixes de 13,3 cm, em pé
    for (let i = 0; i < 4; i++) slot(at(150 + i * 9.5, 6), 20, 6, 13.3 * cm, i % 2 ? '#d9d3bd' : '#30363a');
    // Reguladores de tensão, em volta do processador
    for (let i = 0; i < 4; i++) { choke(at(44 + i * 12.5, cm), 28); capacitor(at(48.5 + i * 12.5), 18); }
    for (let i = 0; i < 4; i++) capacitor(at(30), 54 + i * 10.5);
    // Placas de expansão: encaixes de 8,9 cm, deitados
    slot(at(16, 8.9 * cm), 126 + (low ? 6 : 0), 8.9 * cm, 6.4, '#30363a');
    slot(at(16, 8.9 * cm), 146 + (low ? 6 : 0), 8.9 * cm, 6.4, '#d9d3bd');
    if (low) {
      chip(at(118, 24), 138, 24, 24, 'TRM');
      battery(at(116), 176);
      chip(at(14, 26), 172, 26, 11, 'RD-109');
    } else {
      heatsink(at(112, 3.3 * cm), 140, 3.3 * cm);
      battery(at(76), 172);
      chip(at(14, 34), 166, 34, 14, 'RED 22');
    }
    chip(at(108, 22), 108, 22, 12, 'BIOS');
    chip(at(8, 14), 30, 14, 18);
    crumbs(at(92, 22), 98, 5);
    crumbs(at(48, 35), 104, 8);
    crumbs(at(26, 2), 104, 5, true);
    crumbs(at(152, 26), 142, 6);
    label('REDBOARD', at(110, 32), 54, 6);
    label(`REV 1.0${board + 1}`, at(156, 22), 176, 4.6);
    label('CPU', at(48, 9), 49 - 2.4, 4.2);
    label('DDR', at(150, 9), 17, 4.4);

    // Furos dos parafusos, com o anel de cobre, e a beirada cortada da placa
    for (const [x, y] of [[8, 8], [width - 8, 8], [8, height - 9], [width - 8, height - 9], [at(98), 116]]) {
      disc(x, y, 3.9, '#d2bd77');
      raised(() => disc(x, y, 2.9, '#aab1b4'), 0.6);
      rect(x - 2, y - 0.4, 4, 0.8, '#4c5356');
      rect(x - 0.4, y - 2, 0.8, 4, '#4c5356');
    }
    rect(0, 0, 0.7, height, '#8fc4a0');
    rect(width - 0.9, 0, 0.9, height, '#0d2417');
    c.restore();
  }
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return bytes.toBase64();
}
