// A frente do relógio da cozinha: o aro dourado com parafusos e o mostrador preto. Os ponteiros não aparecem, a pedido do
// dono: é um relógio parado, só de enfeite. Roda dentro do Chrome, e o shader das salas (rooms.glsl) a aplica na caixa.

/** `dial`: raio do mostrador em relação ao da caixa. */
export async function paintWatch({ dial }) {
  const size = 512;
  const canvas = new OffscreenCanvas(size, size);
  const c = canvas.getContext('2d');
  const R = size / 2;
  const face = R * dial;
  const disc = (x, y, r, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  /** Desenha algo na beirada de um círculo, já virado para o centro. `turn`: de 0 a 1, a partir das 12 horas. */
  const around = (x, y, turn, draw) => {
    c.save();
    c.translate(x, y);
    c.rotate(turn * Math.PI * 2);
    draw();
    c.restore();
  };
  const gold = c.createLinearGradient(0, 0, size, size);
  [[0, '#ffdc8c'], [0.35, '#d9a548'], [0.6, '#f5c568'], [1, '#b98534']].forEach(([at, color]) => gold.addColorStop(at, color));
  c.fillStyle = gold;
  c.fillRect(0, 0, size, size);
  for (let i = 0; i < 8; i++) {
    around(R, R, i / 8, () => {
      const y = -(R + face) / 2;
      disc(0, y, 13, '#6e4b18');
      disc(0, y, 9, '#e8c684');
      c.fillStyle = '#6e4b18';
      c.fillRect(-8, y - 1.5, 16, 3);
    });
  }

  disc(R, R, face + 5, '#4d3410');
  disc(R, R, face, '#101113');
  disc(R, R, face * 0.72, '#17191c');
  for (let i = 0; i < 60; i++) {
    around(R, R, i / 60, () => {
      c.fillStyle = '#c9c4b8';
      if (i % 5) c.fillRect(-1, -face * 0.97, 2, face * 0.06);
      else c.fillRect(-7, -face * 0.93, 14, face * 0.17);
    });
  }
  // Os três mostradores pequenos
  const small = face * 0.27;
  const write = (text, x, y, height, color) => {
    c.font = `bold ${height}px "Liberation Sans", Arial, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(text, x, y);
  };
  for (const [x, y, labels] of [
    [R - face * 0.42, R + face * 0.06, ['24', '6', '12', '18']],
    [R + face * 0.42, R + face * 0.06, ['DOM', 'TER', 'QUI', 'SÁB']],
    [R, R + face * 0.46, ['60', '15', '30', '45']],
  ]) {
    disc(x, y, small, '#a88443');
    disc(x, y, small - 3, '#0b0c0d');
    for (let i = 0; i < 12; i++) {
      around(x, y, i / 12, () => {
        c.fillStyle = '#c9c4b8';
        c.fillRect(-1, -small * 0.92, 2, small * 0.16);
      });
    }
    labels.forEach((label, i) => {
      const turn = (i / 4) * Math.PI * 2;
      write(label, x + Math.sin(turn) * small * 0.54, y - Math.cos(turn) * small * 0.56, small * 0.3, '#d8d3c6');
    });
  }
  // Marca de brincadeira
  write('CHILLIREDS', R, R - face * 0.46, face * 0.15, '#e6bd6a');
  write('MULTI MOVEMENT', R, R - face * 0.32, face * 0.075, '#d8d3c6');

  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
