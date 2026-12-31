// O que vai impresso nos móveis do depósito. Roda dentro do Chrome, e o shader das salas (rooms.glsl) aplica cada parte.

/**
 * A tampa da lata de sardinha, em pé: desenhada deitada, como na loja, e virada de lado. A partir de uma foto do dono, com
 * marca de brincadeira e um peixe de chapéu de cozinheiro no lugar da figura da marca. `width` e `height`: já em pé, em pixels.
 */
export async function paintTin({ width, height }) {
  const canvas = new OffscreenCanvas(width, height);
  const c = canvas.getContext('2d');
  c.translate(width, 0);
  c.rotate(Math.PI / 2);
  // Daqui para baixo, a lata está deitada, em uma régua de 658 por 420
  c.scale(height / 658, width / 420);
  const [RED, BLUE, WHITE] = ['#c9121c', '#12409c', '#ffffff'];
  const shape = (color, draw) => {
    c.fillStyle = color;
    c.beginPath();
    draw();
    c.fill();
  };
  const oval = (color, x, y, rx, ry, turn = 0) => shape(color, () => c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2));
  /** Um texto encostado à esquerda, apertado até caber em `room`. */
  const write = (text, x, y, size, room, color = WHITE, style = 'bold') => {
    c.save();
    c.font = `${style} ${size}px "Liberation Sans", Arial, sans-serif`;
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.translate(x, y);
    c.scale(Math.min(1, room / c.measureText(text).width), 1);
    c.fillText(text, 0, 0);
    c.restore();
  };

  // A beirada de metal e o vermelho
  c.fillStyle = '#b9bcbd';
  c.fillRect(0, 0, 658, 420);
  c.beginPath();
  c.roundRect(13, 13, 632, 394, 102);
  c.clip();
  c.fillStyle = RED;
  c.fillRect(0, 0, 658, 420);

  // A onda azul, com um fio branco embaixo
  const wave = (down) => {
    c.moveTo(0, 0);
    c.lineTo(450, 0);
    c.bezierCurveTo(472, 90 + down, 440, 178 + down, 372, 186 + down);
    c.bezierCurveTo(290, 196 + down, 130, 176 + down, 0, 212 + down);
  };
  shape(WHITE, () => wave(9));
  shape(BLUE, () => wave(0));
  write('Peixes', 70, 72, 92, 252);
  write('da Costa', 58, 142, 74, 262);

  // O peixe cozinheiro: rabo, corpo, barriga, olho, boca e o chapéu
  shape(WHITE, () => { c.moveTo(352, 122); c.lineTo(328, 98); c.lineTo(332, 152); });
  oval(WHITE, 388, 124, 42, 27);
  oval('#8fb4e8', 384, 135, 30, 11);
  oval(BLUE, 406, 114, 5, 5);
  c.strokeStyle = BLUE;
  c.lineWidth = 4;
  c.beginPath();
  c.arc(425, 121, 12, Math.PI * 0.4, Math.PI * 0.85);
  c.stroke();
  shape(WHITE, () => c.roundRect(374, 72, 44, 28, 4));
  for (const [x, y] of [[374, 62], [396, 52], [418, 62]]) oval(WHITE, x, y, 17, 17);
  c.fillStyle = BLUE;
  c.fillRect(374, 91, 44, 4);

  // O tomate, com o cabinho
  oval('#8e0d10', 518, 82, 52, 46);
  oval('#e2321c', 515, 78, 48, 42);
  oval('#ff8a6a', 497, 62, 13, 8, -0.6);
  for (let i = 0; i < 5; i++) oval('#3f8f2c', 520 + Math.cos(i * 1.257) * 13, 46 + Math.sin(i * 1.257) * 6, 13, 4, i * 1.257);

  // O prato e três sardinhas no molho
  oval('#a00d15', 520, 252, 168, 100, -0.12);
  oval('#f4f1ea', 520, 242, 166, 98, -0.12);
  oval('#d9d3c6', 522, 240, 134, 74, -0.12);
  oval('#c23a12', 522, 244, 126, 66, -0.12);
  for (const [x, y] of [[530, 196], [506, 236], [540, 276]]) {
    c.save();
    c.translate(x, y);
    c.rotate(-0.2);
    // Corpo que afina até o rabo, com a pele prateada aparecendo por baixo do molho
    const body = (down) => {
      c.moveTo(-108, down);
      c.bezierCurveTo(-92, -32 + down, 20, -34 + down, 78, -5 + down);
      c.lineTo(112, -22 + down);
      c.lineTo(102, 1 + down);
      c.lineTo(112, 22 + down);
      c.lineTo(78, 7 + down);
      c.bezierCurveTo(20, 32 + down, -92, 28 + down, -108, down);
    };
    shape('#74210a', () => body(6));
    shape('#cf5a22', () => body(0));
    shape('#c3ccd2', () => { c.moveTo(-88, -10); c.bezierCurveTo(-60, -27, 20, -26, 74, -3); c.bezierCurveTo(20, -9, -50, -10, -88, -10); });
    shape('#5d7486', () => { c.moveTo(-70, -17); c.bezierCurveTo(-40, -26, 20, -24, 60, -9); c.bezierCurveTo(20, -18, -30, -19, -70, -17); });
    // A guelra
    c.strokeStyle = '#74210a';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(-92, 0, 24, -0.75, 0.75);
    c.stroke();
    c.restore();
  }
  // Manjericão
  for (const [x, y, turn] of [[548, 312, 0.5], [592, 308, -0.5], [570, 290, 1.5]]) {
    oval('#2f6b1f', x, y, 27, 13, turn);
    oval('#5aa23a', x, y - 2, 21, 8, turn);
  }

  write('Sardinhas', 50, 240, 58, 262, WHITE, 'italic bold');
  write('com molho de', 52, 284, 34, 200);
  write('Tomate', 150, 322, 46, 160, '#ffe9a8');
  write('RICO EM', 96, 361, 20, 90);
  write('ÔMEGA 3', 96, 384, 26, 120);
  c.fillStyle = WHITE;
  c.fillRect(228, 352, 3, 44);
  write('PESO LÍQUIDO 125 g', 244, 361, 22, 220);
  write('SARDINHAS COM MOLHO DE TOMATE', 244, 384, 20, 300);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}

/**
 * As fitas do rotulador, uma por linha, e, na última linha, as letras dos dias da semana dos porta-comprimidos.
 * `labels`: STORAGE_LABELS. Cada linha tem a largura inteira da folha: o shader a encolhe até o comprimento da fita.
 */
export async function paintLabels({ labels, width, row, tall }) {
  const canvas = new OffscreenCanvas(width, row * (labels.length + 1));
  const c = canvas.getContext('2d');
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  labels.forEach(({ text, half }, i) => {
    c.save();
    c.translate(0, i * row);
    // Em unidades do jogo, para a letra sair do mesmo tamanho em todas as fitas
    c.scale(width / (half * 2), row / tall);
    c.fillStyle = '#f4f3ee';
    c.fillRect(0, 0, half * 2, tall);
    c.fillStyle = '#15161a';
    c.font = 'bold 10px "Liberation Sans", Arial, sans-serif';
    c.fillText(text, half, tall * 0.54, half * 2 - 7);
    c.restore();
  });
  c.fillStyle = '#fff';
  c.font = `bold ${row * 0.8}px "Liberation Sans", Arial, sans-serif`;
  ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].forEach((day, i) => c.fillText(day, (i + 0.5) * width / 7, row * (labels.length + 0.54)));
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
