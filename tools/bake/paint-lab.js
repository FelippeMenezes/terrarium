// O que vai impresso nos objetos do laboratório de tecnologia. Roda dentro do Chrome, e o shader das salas (rooms.glsl, em
// labPrint) recorta cada parte desta folha. Marcas de brincadeira.

/** Os lugares são os mesmos de labColor, em pixels: a tela do telão, a frente da calculadora e o colar dos tripés. */
export async function paintLab({ width, height, phone, panel }) {
  const canvas = new OffscreenCanvas(width, height);
  const c = canvas.getContext('2d');
  const rect = (color, x, y, w, h, round = 0) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, round);
    c.fill();
  };
  /** Um texto apertado até caber em `room`. */
  const write = (text, x, y, size, room, color, { align = 'left', family = '"Liberation Sans", Arial, sans-serif' } = {}) => {
    c.save();
    c.font = `bold ${size}px ${family}`;
    c.textBaseline = 'middle';
    c.textAlign = align;
    c.fillStyle = color;
    c.translate(x, y);
    c.scale(Math.min(1, room / c.measureText(text).width), 1);
    c.fillText(text, 0, 0);
    c.restore();
  };
  const [CYAN, DIM, RED] = ['#5fe3ff', '#1c5a78', '#ff4a52'];

  // O telão, 1000 x 480: um Red, uma pessoa do tamanho normal e as tentativas de fazê-lo crescer
  const [W, T] = [1000, Math.round((1000 * phone.halfTall) / phone.halfWidth)];
  rect('#04121f', 0, 0, W, T);
  c.lineWidth = 2;
  c.strokeStyle = '#0a2c44';
  for (let x = 40; x < W; x += 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, T); c.stroke(); }
  for (let y = 40; y < T; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  write('REDLAB AI', 40, 50, 52, 340, '#ffffff');
  write('PROJETO TAMANHO NORMAL', 960, 50, 36, 560, CYAN, { align: 'right' });
  /** Uma pessoa em linhas, com os pés em (x, y). */
  const person = (x, y, tall, color, line) => {
    const u = tall / 10;
    c.strokeStyle = color;
    c.lineWidth = line;
    c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    c.arc(x, y - 8.8 * u, 1.1 * u, 0, Math.PI * 2);
    c.moveTo(x - 1.6 * u, y - 7 * u);
    c.lineTo(x + 1.6 * u, y - 7 * u);
    c.lineTo(x + 1 * u, y - 4 * u);
    c.lineTo(x - 1 * u, y - 4 * u);
    c.closePath();
    for (const side of [-1, 1]) {
      c.moveTo(x + side * 1.6 * u, y - 7 * u);
      c.lineTo(x + side * 2.4 * u, y - 3.8 * u);
      c.moveTo(x + side * 0.7 * u, y - 4 * u);
      c.lineTo(x + side * 1 * u, y);
    }
    c.stroke();
  };
  const ground = T - 56;
  person(90, ground, 80, RED, 7);
  person(320, ground, 300, CYAN, 8);
  // A seta de um ao outro
  c.fillStyle = '#ffffff';
  c.fillRect(140, ground - 48, 56, 12);
  c.beginPath();
  c.moveTo(192, ground - 66);
  c.lineTo(226, ground - 42);
  c.lineTo(192, ground - 18);
  c.fill();
  write('10 cm', 90, T - 26, 40, 130, RED, { align: 'center' });
  write('170 cm', 320, T - 26, 40, 160, CYAN, { align: 'center' });
  // O tamanho em cada tentativa: sobe um pouco, e sempre volta
  rect('#062036', 460, 110, 500, 200, 10);
  c.strokeStyle = '#7dff9a';
  c.lineWidth = 7;
  c.beginPath();
  [280, 240, 282, 210, 284, 180, 280, 150, 284, 132, 284].forEach((y, i) => (i ? c.lineTo(480 + i * 46, y) : c.moveTo(480, y)));
  c.stroke();
  write('TENTATIVA 248', 460, 358, 44, 330, '#ffffff');
  rect(RED, 800, 328, 160, 60, 10);
  write('FALHOU', 880, 359, 36, 140, '#ffffff', { align: 'center' });
  rect(DIM, 460, 412, 500, 24, 12);
  rect(CYAN, 460, 412, 70, 24, 12);

  // A calculadora, uns 993 de largura: o visor, a célula solar e 30 teclas. As teclas têm relevo no shader, nos mesmos lugares
  const S = 8, [left, top] = [0, 500];
  const [cw, ch] = [panel.halfWidth * 2 * S, panel.halfLong * 2 * S];
  const at = (x, z) => [left + (x + panel.halfWidth) * S, top + (z + panel.halfLong) * S];
  rect('#c9ced4', left, top, cw, ch);
  const [vx, vy] = at(-57, -20);
  rect('#20262c', vx - 6, vy - 6, 74 * S + 12, 14 * S + 12, 8);
  rect('#a9bd9c', vx, vy, 74 * S, 14 * S, 4);
  // 10 cm vezes 17: quantas vezes um Red precisa crescer para chegar a 170 cm
  write('10×17=170', vx + 72 * S, vy + 7.4 * S, 104, 70 * S, '#141a12', { align: 'right', family: '"Liberation Mono", monospace' });
  const [sx, sy] = at(25, -20);
  rect('#1a1420', sx, sy, 32 * S, 8 * S, 3);
  for (let i = 1; i < 8; i++) rect('#6b5560', sx + i * 4 * S - 2, sy, 3, 8 * S);
  write('REDCALC', sx, sy + 11.6 * S, 46, 32 * S, '#3a4148');
  'MC √ x² 7 8 9 ÷ ( ) C MR % 1/x 4 5 6 × sen cos ± M+ π 0 1 2 3 - + , ='.split(' ').forEach((sign, i) => {
    const [x, y] = at((i % 10 - 4.5) * 11.8, 2.5 + Math.floor(i / 10) * 8);
    const red = sign === '=';
    rect(red ? '#d3202c' : /^\d$/.test(sign) ? '#2b3138' : '#5a646e', x - 4.6 * S, y - 3.2 * S, 9.2 * S, 6.4 * S, 8);
    write(sign, x, y, 44, 60, '#ffffff', { align: 'center' });
  });

  // O colar dos tripés, 480 x 140
  rect('#5b6067', 0, 880, 480, 140);
  write('REDPOINT', 240, 952, 84, 330, '#ffffff', { align: 'center' });

  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
