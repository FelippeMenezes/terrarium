// A caixa de fósforos da bancada do buffet, a partir de uma foto do dono, com marca de brincadeira. De cima para baixo:
// o rótulo, a lateral de riscar o fósforo e a ponta, onde se vê a gaveta. Roda dentro do Chrome, e o shader das salas
// (rooms.glsl) aplica cada parte na sua face.

/** Largura, fundura e altura da caixa na folha, em pixels. */
export async function paintMatchboxes({ width, deep, tall }) {
  const [YELLOW, RED, INK] = ['#f6e02c', '#cf1f26', '#17120f'];
  /** Onde acaba a faixa vermelha, que dá a volta na caixa. */
  const band = width * 0.25;
  const canvas = new OffscreenCanvas(width, deep + tall * 2);
  const c = canvas.getContext('2d');
  const paper = (height) => {
    c.fillStyle = YELLOW;
    c.fillRect(0, 0, width, height);
    c.fillStyle = RED;
    c.fillRect(0, 0, band, height);
  };
  /** Um texto centrado em `x`, apertado até caber em `room`. */
  const write = (text, x, y, size, room, color, font = '"Liberation Sans", Arial, sans-serif') => {
    c.save();
    c.font = `bold ${size}px ${font}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.translate(x, y);
    c.scale(Math.min(1, room / c.measureText(text).width), 1);
    c.fillText(text, 0, 0);
    c.restore();
  };

  paper(deep);
  const serif = '"Liberation Serif", Georgia, serif';
  write('200', band / 2, deep * 0.55, 96, band * 0.8, '#fffaf0', serif);
  write('FÓSFOROS DE', band / 2, deep * 0.75, 30, band * 0.84, '#fffaf0', serif);
  write('SEGURANÇA', band / 2, deep * 0.86, 30, band * 0.84, '#fffaf0', serif);
  // A chama: uma argola que se abre em labareda para a direita
  const middle = (band + width) / 2;
  c.strokeStyle = RED;
  c.fillStyle = RED;
  c.lineWidth = 30;
  c.beginPath();
  c.arc(middle - 34, deep * 0.36, 44, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.moveTo(middle - 92, deep * 0.33);
  c.bezierCurveTo(middle - 70, deep * 0.02, middle + 40, deep * 0.16, middle + 96, deep * 0.05);
  c.bezierCurveTo(middle + 92, deep * 0.24, middle + 30, deep * 0.3, middle + 14, deep * 0.36);
  c.bezierCurveTo(middle - 6, deep * 0.2, middle - 60, deep * 0.18, middle - 92, deep * 0.33);
  c.fill();
  write('COZINHA', middle + 150, deep * 0.48, 26, 130, INK);
  write('UNO LUX', middle, deep * 0.72, 124, (width - band) * 0.86, INK);

  // O lado comprido, o que se vê do vidro: a lixa quase preta, com uma beirada do papel em cima e embaixo
  c.translate(0, deep);
  paper(tall);
  c.fillStyle = '#38251f';
  c.fillRect(0, tall * 0.13, width, tall * 0.74);
  for (let n = 0; n < 26; n++) {
    // Riscos espalhados sem sorteio, para a arte sair sempre igual
    const x = (n * 197) % width;
    c.strokeStyle = n % 3 ? '#5d443b' : '#1d120f';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x, tall * (0.25 + ((n * 7) % 10) * 0.05));
    c.lineTo(x + 70, tall * (0.22 + ((n * 3) % 10) * 0.055));
    c.stroke();
  }
  // A ponta: a gaveta de papelão claro dentro da capa
  c.translate(0, tall);
  c.fillStyle = YELLOW;
  c.fillRect(0, 0, width, tall);
  c.fillStyle = '#4d3a28';
  c.fillRect(14, 12, width - 28, tall - 24);
  c.fillStyle = '#e6cfa6';
  c.fillRect(22, 24, width - 44, tall - 40);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
