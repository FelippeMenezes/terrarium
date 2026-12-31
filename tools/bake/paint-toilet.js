// O banheiro químico da sala de água: uma caixa de leite de 1 litro, em pé, com uma porta recortada na ponta virada para o
// vidro. Marca de brincadeira. Roda dentro do Chrome, e o shader das salas (rooms.glsl) aplica cada parte na sua face.

/**
 * `wide`, `tall` e `deep`: a caixa, em unidades do mundo. `door`: meia largura, altura e altura do degrau. Na folha, a
 * frente fica à esquerda e o lado comprido, à direita.
 */
export async function paintToilet({ wide, tall, deep, door }) {
  const scale = 10;
  const [BLUE, DEEP, RED, MILK, INK] = ['#1f62c4', '#123f8c', '#d3202a', '#f6f5ef', '#14233f'];
  const canvas = new OffscreenCanvas((wide + deep) * scale, tall * scale);
  const c = canvas.getContext('2d');
  c.scale(scale, scale);
  /** Um texto centrado, com a largura pedida. */
  const write = (text, x, y, width, color, font = 'bold', family = '"Liberation Sans", Arial, sans-serif') => {
    c.save();
    c.font = `${font} 20px ${family}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.translate(x, y);
    const fit = width / c.measureText(text).width;
    c.scale(fit, fit);
    c.fillStyle = color;
    c.fillText(text, 0, 0);
    c.restore();
  };
  const rect = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  /** Leite branco em cima e azul embaixo, com uma onda entre os dois que segue de uma face para a outra. */
  const carton = (w, from) => {
    rect(0, 0, w, tall, BLUE);
    const wave = (x) => 36 + 3.2 * Math.sin((x + from) * 0.13) + 1.4 * Math.sin((x + from) * 0.31);
    for (const [drop, color] of [[2.2, DEEP], [0, MILK]]) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, 0);
      for (let x = 0; x <= w; x += 0.5) c.lineTo(x, wave(x) + drop);
      c.lineTo(w, 0);
      c.fill();
    }
    rect(0, 0, w, 4, RED);
  };
  /** Fita crepe, um pouco torta. */
  const tape = (x, y, w, h, turn) => {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    rect(-w / 2, -h / 2, w, h, '#dcc48c');
    for (let i = 1; i < w; i += 1.3) rect(-w / 2 + i, -h / 2, 0.25, h, 'rgba(120, 90, 40, .25)');
    c.restore();
  };

  // A frente
  carton(wide, 0);
  const middle = wide / 2;
  write('PARMARED', middle, 14, wide * 0.84, RED, 'italic bold');
  write('LEITE INTEGRAL', middle, 23, wide * 0.72, INK);
  // A plaquinha, um pedaço de papel preso com fita
  rect(middle - 21, 28, 42, 12.5, '#fffdf4');
  c.strokeStyle = 'rgba(0, 0, 0, .3)';
  c.lineWidth = 0.4;
  c.strokeRect(middle - 21, 28, 42, 12.5);
  write('BANHEIRO', middle, 34.8, 36, '#1d2a63');
  tape(middle - 21, 29, 8, 3.4, -0.6);
  tape(middle + 21, 29, 8, 3.4, 0.6);
  // A porta: o mesmo papel da caixa, com o vão escuro do corte em volta
  const [left, high] = [middle - door.half, tall - door.step - door.height];
  c.strokeStyle = '#0a1c3d';
  c.lineWidth = 1.5;
  c.strokeRect(left, high, door.half * 2, door.height);
  // Por onde entra ar: três cortes no alto, com o papelão claro à mostra na beirada
  for (let i = 0; i < 3; i++) {
    rect(middle - 11, high + 6 + i * 4.4, 22, 1.9, '#071630');
    rect(middle - 11, high + 7.9 + i * 4.4, 22, 0.6, '#cdb58c');
  }
  // Um Red de cada lado da barra, como nas placas de banheiro
  for (const [side, skirt] of [[-1, false], [1, true]]) {
    const [x, y] = [middle + side * 6.5, high + 25];
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(x, y, 2.5, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    if (skirt) { c.moveTo(x, y + 2.6); c.lineTo(x + 5, y + 12.5); c.lineTo(x - 5, y + 12.5); c.fill(); }
    else c.fillRect(x - 3, y + 3.2, 6, 9.3);
    c.fillRect(x - 2.2, y + 12, 1.8, 7);
    c.fillRect(x + 0.4, y + 12, 1.8, 7);
  }
  rect(middle - 0.35, high + 22.5, 0.7, 21.5, '#ffffff');
  // O aviso de livre, ao lado do puxador, que é uma cabeça de alfinete e tem forma própria
  rect(middle + 5.2, high + 47.5, 12, 5, '#1f9d4d');
  write('LIVRE', middle + 11.2, high + 50.2, 9.6, '#ffffff');
  // As dobradiças são de fita
  for (const y of [high + 10, high + door.height - 12]) tape(left, y, 9, 5, 0.05);

  // O lado comprido
  c.translate(wide, 0);
  carton(deep, wide);
  write('PARMARED', deep / 2, 14, deep * 0.8, RED, 'italic bold');
  write('LEITE UHT INTEGRAL', deep / 2, 26, deep * 0.6, INK);
  // Tabela nutricional e código de barras
  rect(8, 62, 40, 46, MILK);
  write('INFORMAÇÃO NUTRICIONAL', 28, 66, 36, INK);
  ['Energia', 'Proteínas', 'Gorduras', 'Cálcio', 'Sódio'].forEach((name, i) => {
    rect(10, 69.5 + i * 7.4, 36, 0.4, INK);
    c.fillStyle = INK;
    c.font = '4px "Liberation Sans", Arial, sans-serif';
    c.textAlign = 'left';
    c.fillText(name, 11, 75 + i * 7.4);
    c.textAlign = 'right';
    c.fillText(['114 kcal', '6 g', '6 g', '210 mg', '130 mg'][i], 45, 75 + i * 7.4);
  });
  rect(54, 112, 22, 18, MILK);
  for (let x = 0, i = 0; x < 18; i++) {
    const bar = 0.4 + ((i * 7) % 4) * 0.22;
    rect(56 + x, 114, bar, 14, INK);
    x += bar + 0.4 + ((i * 5) % 3) * 0.25;
  }
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
