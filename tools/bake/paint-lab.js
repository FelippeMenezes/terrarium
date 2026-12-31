// O que vai impresso nos objetos do laboratório de tecnologia. Roda dentro do Chrome, e o shader das salas (rooms.glsl, em
// labPrint) recorta cada parte desta folha. Marcas de brincadeira.

/** Os lugares são os mesmos de labColor, em pixels: a tela do telão, a frente da calculadora e a borracha. */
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

  // A calculadora, 584 de largura: a célula solar, o visor e 18 teclas. As teclas têm relevo no shader, nos mesmos lugares
  const S = 8, [left, top] = [0, 500];
  const [cw, ch] = [panel.halfWidth * 2 * S, panel.halfLong * 2 * S];
  const at = (x, z) => [left + (x + panel.halfWidth) * S, top + (z + panel.halfLong) * S];
  rect('#c9ced4', left, top, cw, ch);
  const [vx, vy] = at(-32, -20);
  rect('#20262c', vx - 6, vy - 6, 44 * S + 12, 14 * S + 12, 8);
  rect('#a9bd9c', vx, vy, 44 * S, 14 * S, 4);
  // 170 dividido por 10: quantas vezes um Red precisa crescer
  write('170÷10=17', vx + 43 * S, vy + 7.4 * S, 84, 41 * S, '#141a12', { align: 'right', family: '"Liberation Mono", monospace' });
  const [sx, sy] = at(16, -20);
  rect('#1a1420', sx, sy, 16 * S, 8 * S, 3);
  for (let i = 1; i < 4; i++) rect('#6b5560', sx + i * 4 * S - 2, sy, 3, 8 * S);
  write('REDCALC', sx, sy + 11.4 * S, 26, 16 * S, '#3a4148');
  '789÷√%456×MCM+1230-='.match(/MC|M\+|./g).forEach((sign, i) => {
    const [x, y] = at((i % 6 - 2.5) * 11.4, 2.5 + Math.floor(i / 6) * 8);
    const red = sign === '=';
    rect(red ? '#d3202c' : /\d/.test(sign) ? '#2b3138' : '#5a646e', x - 4.6 * S, y - 3.2 * S, 9.2 * S, 6.4 * S, 8);
    write(sign, x, y, 44, 60, '#ffffff', { align: 'center' });
  });

  // A borracha, 200 x 320
  rect('#b8242b', 620, 700, 200, 230);
  rect('#23508f', 620, 930, 200, 90);
  write('REDMAX', 720, 868, 50, 176, '#ffffff', { align: 'center' });

  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
