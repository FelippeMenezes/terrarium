// O que vai impresso no ateliê: o rótulo da lata de biscoito, o painel da máquina de costura, a folha da mesa de desenho, a
// placa de circuito e o desenho do traje. Roda dentro do Chrome. Como as vagas de textura da ferramenta acabaram, ele pinta nos espaços que sobraram
// na folha da sala de localização e da fábrica (`base`). Marcas de brincadeira.

/** `prints`: o lugar de cada pintura na folha, em pixels (ATELIER_PRINTS, em bake-rooms.mjs). */
export async function paintAtelier({ base, sheet, prints, drafting }) {
  const canvas = new OffscreenCanvas(sheet.width, sheet.height);
  const c = canvas.getContext('2d');
  c.drawImage(await createImageBitmap(new Blob([Uint8Array.fromBase64(base)])), 0, 0);
  const TAU = Math.PI * 2;
  const rect = (color, x, y, w, h, round = 0) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, round); c.fill(); };
  const disc = (color, x, y, r) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const ring = (color, width, x, y, r) => { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); };
  const line = (color, width, ...points) => {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.beginPath();
    points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y));
    c.stroke();
  };
  const shape = (color, ...points) => {
    c.fillStyle = color; c.beginPath();
    points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y));
    c.closePath(); c.fill();
  };
  /** Um texto apertado até caber em `room`. */
  const write = (text, x, y, size, room, color, font = '"Liberation Sans", Arial, sans-serif', style = 'bold') => {
    c.save();
    c.font = `${style} ${size}px ${font}`;
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = color;
    c.translate(x, y); c.scale(Math.min(1, room / c.measureText(text).width), 1); c.fillText(text, 0, 0);
    c.restore();
  };
  const SERIF = '"Liberation Serif", "Times New Roman", serif';

  const paint = {
    tin(w, h) {
      rect('#123a86', 0, 0, w, h);
      rect('#d9ab45', 0, 4, w, 4); rect('#d9ab45', 0, h - 8, w, 4);
      // Os biscoitos: rosquinha, pretzel e quadrado com açúcar
      for (const side of [-1, 1]) {
        const x = (d) => w / 2 + side * d;
        disc('#c98a3c', x(176), h / 2, 27); disc('#123a86', x(176), h / 2, 9); ring('#eac07a', 4, x(176), h / 2, 18);
        rect('#d69a4a', x(232) - 22, h / 2 - 22, 44, 44, 6);
        for (let i = 0; i < 9; i++) rect('#fbf1da', x(232) - 15 + (i % 3) * 13, h / 2 - 15 + Math.floor(i / 3) * 13, 5, 5);
      }
      write('ROYAL REDS', w / 2, h * 0.4, 50, 272, '#f6e3b0', SERIF);
      write('biscoitos amanteigados', w / 2, h * 0.75, 24, 262, '#ffffff', SERIF, 'italic');
    },
    machine(w, h) {
      rect('#e3dac3', 0, 0, w, h);
      rect('#b3141c', 0, h - 20, w, 8);
      write('SINGELA', w / 2, 48, 66, w * 0.86, '#b3141c', SERIF, 'bold italic');
      // Os pontos que ela faz
      const y = 102;
      line('#3a3430', 4, ...[...Array(9).keys()].map((i) => [40 + i * 11, y + (i % 2 ? 9 : -9)]));
      for (let i = 0; i < 5; i++) line('#3a3430', 4, [168 + i * 22, y], [180 + i * 22, y]);
      c.strokeStyle = '#3a3430'; c.lineWidth = 4;
      for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(312 + i * 22, y + 5, 11, Math.PI, 0); c.stroke(); }
    },
    // A folha da mesa de desenho: uma roupa começada, no lugar em que o Red passa o lápis, e duas prontas
    draft(w, h) {
      rect('#f6f2e6', 0, 0, w, h);
      // Folha quadriculada, bem clara
      c.fillStyle = 'rgba(90,130,170,0.16)';
      for (let i = 14; i < w; i += 14) c.fillRect(i, 0, 1.4, h);
      for (let i = 14; i < h; i += 14) c.fillRect(0, i, w, 1.4);
      const [INK, k] = ['#2a2f3a', w / (drafting.halfWidth * 2 - 3)];
      /** Um contorno, em unidades da folha, a partir do ponto (across, up). */
      const figure = (across, up, points, fill) => {
        const at = points.map(([x, y]) => [w / 2 + (across + x) * k, h / 2 - (up + y) * k]);
        if (fill) shape(fill, ...at);
        line(INK, 3, ...at, at[0]);
        return (x, y) => [w / 2 + (across + x) * k, h / 2 - (up + y) * k];
      };
      // A começada: um casaco, só no traço, com as linhas de construção
      const { across, up, outline } = drafting.drawing;
      const coat = (x, y) => [w / 2 + (across + x) * k, h / 2 - (up + y) * k];
      c.setLineDash([6, 6]);
      line('#7f95ad', 2, coat(0, 17), coat(0, -17)); line('#7f95ad', 2, coat(-15, 10), coat(15, 10)); line('#7f95ad', 2, coat(-15, -12), coat(15, -12));
      c.setLineDash([]);
      figure(across, up, outline);
      line(INK, 2, coat(0, 9), coat(0, -12));
      for (const y of [4, -1, -6]) disc(INK, ...coat(1.6, y), 2.6);
      // Um vestido vermelho de bolinhas
      const dress = figure(15, 1, [[-4, 14], [-2, 11], [2, 11], [4, 14], [5, 4], [11, -14], [-11, -14], [-5, 4]], '#d5323a');
      for (const [x, y] of [[-3, 7], [3, 7], [-4, -2], [1, 0], [5, -5], [-7, -9], [-1, -8], [7, -11], [2, -12]]) disc('#ffffff', ...dress(x, y), 3.6);
      line('#ffffff', 7, dress(-4.6, 4), dress(4.6, 4));
      // Um macacão azul, com a camiseta amarela por baixo
      figure(41, 1, [[-5, 14], [-10, 9], [-7, 5], [7, 5], [10, 9], [5, 14]], '#eab92d');
      const overalls = figure(41, 1, [[-4, 9], [4, 9], [6, 2], [7, -15], [1.4, -15], [0, -3], [-1.4, -15], [-7, -15], [-6, 2]], '#2f63b8');
      line('#2f63b8', 8, overalls(-3, 9), overalls(-3, 14)); line('#2f63b8', 8, overalls(3, 9), overalls(3, 14));
      rect('#244d92', overalls(-2.2, 6)[0], overalls(0, 6)[1], 4.4 * k, 3.4 * k, 3);
      // As cores escolhidas, no canto, e o título
      ['#c4161f', '#eab92d', '#2f63b8', '#2f8f57'].forEach((color, i) => { rect(color, 18, 62 + i * 42, 30, 30, 4); ring('rgba(0,0,0,0.25)', 1.5, 33, 77 + i * 42, 15); });
      write('NOVAS ROUPAS', w * 0.6, 38, 27, w * 0.5, '#b3141c');
    },
    // Placa de circuito de costurar: pétalas douradas, com furo, em volta
    pad(w, h) {
      rect('#14161c', 0, 0, w, h);
      const [x, y] = [w / 2, h / 2];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const [px, py] = [x + Math.cos(a) * w * 0.4, y + Math.sin(a) * h * 0.4];
        line('#6e5a24', 3, [x, y], [px, py]);
        disc('#dcb04a', px, py, w * 0.068); disc('#14161c', px, py, w * 0.028);
      }
      disc('#14161c', x, y, w * 0.25); ring('#dcb04a', 3, x, y, w * 0.24);
      rect('#2b2f38', x - w * 0.16, y + h * 0.1, w * 0.14, h * 0.1, 2); rect('#ff3030', x + w * 0.06, y + h * 0.12, w * 0.07, h * 0.05);
    },
    // O desenho do Uniforme de todo Red, a lápis de cor, com as medidas
    sketch(w, h) {
      rect('#f4efe2', 0, 0, w, h);
      for (let y = 78; y < h; y += 29) rect('#cfdbe4', 0, y, w, 2);
      const [INK, RED, WHITE, EDGE] = ['#2a2f3a', '#c4161f', '#ffffff', '#8d8a86'];
      write('UNIFORME', w / 2, 40, 40, w * 0.8, '#b3141c');
      const x = w * 0.42;
      shape(RED, [x - 46, 156], [x + 46, 156], [x + 30, 280], [x + 42, 422], [x + 8, 422], [x, 310], [x - 8, 422], [x - 42, 422], [x - 30, 280]);
      line(RED, 22, [x - 44, 168], [x - 80, 268]); line(RED, 22, [x + 44, 168], [x + 80, 268]);
      disc('#e8c9a4', x, 116, 34); disc('#e8c9a4', x - 84, 284, 11); disc('#e8c9a4', x + 84, 284, 11);
      // Uma listra branca de cada lado, nas mangas e nas pernas, o fecho e a gola
      for (const side of [-1, 1]) {
        line(WHITE, 7, [x + side * 51, 170], [x + side * 83, 262]);
        line(WHITE, 7, [x + side * 51, 170], [x + side * 42, 160], [x + side * 24, 158]);
        line(WHITE, 7, [x + side * 36, 186], [x + side * 27, 280], [x + side * 36, 416]);
      }
      line('#8f0f16', 3, [x, 160], [x, 290]); line('#8f0f16', 3, [x - 24, 166], [x + 24, 166]);
      for (const side of [-1, 1]) { rect(EDGE, x + side * 26 - 23, 418, 46, 28, 9); rect(WHITE, x + side * 26 - 21, 420, 42, 21, 8); }
      line(INK, 3, [w - 74, 82], [w - 74, 444]); line(INK, 3, [w - 88, 82], [w - 60, 82]); line(INK, 3, [w - 88, 444], [w - 60, 444]);
      c.save(); c.translate(w - 44, h * 0.53); c.rotate(-Math.PI / 2); write('10 cm', 0, 0, 32, 150, INK); c.restore();
      write('para todo Red', w * 0.42, 472, 26, w * 0.6, INK, SERIF, 'italic');
    },
  };
  for (const { name, x, y, width, height } of prints) {
    c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, width, height); c.clip();
    paint[name](width, height);
    c.restore();
  }
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
