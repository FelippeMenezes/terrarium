// O que vai impresso na academia: o nome dela, no palito de picolé, o cartaz e o rótulo do pote de suplemento. Roda dentro do Chrome. Pinta nos
// espaços que sobraram na folha da sala de localização (`base`), como paint-atelier.js. Marcas de brincadeira.

/** `prints`: o lugar de cada pintura na folha, em pixels (GYM_PRINTS, em bake-rooms.mjs). */
export async function paintGym({ base, sheet, prints }) {
  const canvas = new OffscreenCanvas(sheet.width, sheet.height);
  const c = canvas.getContext('2d');
  c.drawImage(await createImageBitmap(new Blob([Uint8Array.fromBase64(base)])), 0, 0);
  const rect = (color, x, y, w, h, round = 0) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, round); c.fill(); };
  const disc = (color, x, y, r) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  const line = (color, width, ...points) => {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.beginPath();
    points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y));
    c.stroke();
  };
  /** Um texto apertado até caber em `room`. */
  const write = (text, x, y, size, room, color, style = '900') => {
    c.save();
    c.font = `${style} ${size}px "Liberation Sans", Arial, sans-serif`;
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = color;
    c.translate(x, y); c.scale(Math.min(1, room / c.measureText(text).width), 1); c.fillText(text, 0, 0);
    c.restore();
  };
  const paint = {
    // Escrito a canetinha, na madeira
    sign(w, h) {
      rect('#dcb780', 0, 0, w, h);
      for (let i = 0; i < 7; i++) rect('rgba(150,100,50,0.16)', 0, 5 + i * 10, w, 2);
      // Entre os dois elásticos que prendem o palito
      write('REDFORT', w / 2, h * 0.53, 54, w * 0.56, '#b3141c');
    },
    poster(w, h) {
      rect('#f4c21f', 0, 0, w, h);
      rect('#1c1d21', 0, 0, w, 20); rect('#1c1d21', 0, h - 20, w, 20);
      write('SEM DOR,', w / 2, 62, 46, w * 0.84, '#1c1d21');
      write('SEM VALOR', w / 2, 110, 46, w * 0.84, '#b3141c');
      // Um Red erguendo uma tampinha de cada lado
      const [x, y, RED, SKIN] = [w / 2, 234, '#c4161f', '#e3b48c'];
      line('#3a3c42', 7, [x - 98, y - 62], [x + 98, y - 62]);
      for (const side of [-1, 1]) {
        rect('#1c1d21', x + side * 86 - 9, y - 96, 18, 68, 5); rect('#1c1d21', x + side * 106 - 7, y - 84, 14, 44, 5);
        line(RED, 24, [x + side * 22, y - 2], [x + side * 56, y - 14], [x + side * 50, y - 44]);
        disc(SKIN, x + side * 50, y - 60, 12);
        line(RED, 24, [x + side * 12, y + 44], [x + side * 22, y + 76]);
      }
      rect(RED, x - 32, y - 16, 64, 70, 18);
      disc(SKIN, x, y - 42, 25);
      line('#1c1d21', 4, [x - 15, y - 50], [x - 5, y - 46]); line('#1c1d21', 4, [x + 15, y - 50], [x + 5, y - 46]);
      rect('#ffffff', x - 11, y - 36, 22, 9, 3);
    },
    // Dá a volta no pote: o nome, no meio, fica virado para a frente
    tub(w, h) {
      rect('#1b1c22', 0, 0, w, h);
      rect('#c4161f', 0, 0, w, 16); rect('#c4161f', 0, h - 16, w, 16);
      write('WHEY RED', w / 2, 56, 52, 190, '#ffffff');
      write('sabor bife', w / 2, 100, 26, 170, '#f4c21f', 'italic 700');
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
