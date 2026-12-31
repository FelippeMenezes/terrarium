// O que vai impresso nos objetos do ambiente clínico. Roda dentro do Chrome, e o shader das salas (rooms.glsl, em
// clinicPrint) recorta cada parte desta folha. Marcas de brincadeira.

/** Os lugares são os mesmos de clinicPrint, em pixels: a tela do relógio, os rótulos dos dois frascos e as três cartelas (`blisters`). */
export async function paintClinic({ width, height, blisters }) {
  const canvas = new OffscreenCanvas(width, height);
  const c = canvas.getContext('2d');
  const rect = (color, x, y, w, h, round = 0) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, round);
    c.fill();
  };
  /** Um texto apertado até caber em `room`. */
  const write = (text, x, y, size, room, color, { style = 'bold', align = 'left' } = {}) => {
    c.save();
    c.font = `${style} ${size}px "Liberation Sans", Arial, sans-serif`;
    c.textBaseline = 'middle';
    c.textAlign = align;
    c.fillStyle = color;
    c.translate(x, y);
    c.scale(Math.min(1, room / c.measureText(text).width), 1);
    c.fillText(text, 0, 0);
    c.restore();
  };
  const [BLUE, RED, INK] = ['#0f5fa8', '#c81e2b', '#1d2733'];

  // A tela do relógio, 300 x 350: a hora, os batimentos, a respiração e os botões
  rect('#05070a', 0, 0, 300, 350);
  write('SINAIS VITAIS', 24, 32, 20, 150, '#8fa0ad');
  write('10:00', 264, 78, 70, 190, '#ffffff', { align: 'right' });
  c.lineWidth = 6;
  c.lineJoin = 'round';
  const trace = (color, y, step, points) => {
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(18, y);
    for (let x = 18; x + step <= 284; x += step) for (const [dx, dy] of points) c.lineTo(x + dx * step, y + dy);
    c.stroke();
  };
  trace('#ff4058', 164, 66, [[0.3, 0], [0.42, -36], [0.56, 22], [0.68, 0], [1, 0]]);
  trace('#2fd6c3', 236, 88, [[0.25, -14], [0.5, 0], [0.75, 14], [1, 0]]);
  ['#ff4058', '#2fd6c3', '#4d8dff', '#ffc22e'].forEach((color, i) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(48 + i * 68, 306, 22, 0, Math.PI * 2);
    c.fill();
  });

  // O rótulo do pote de vitaminas, 300 x 300: o canto vermelho, o nome, o arco-íris e as letras miúdas
  c.save();
  c.beginPath();
  c.rect(320, 0, 300, 300);
  c.clip();
  rect('#fbfbfa', 320, 0, 300, 300);
  c.fillStyle = '#d3141f';
  c.beginPath();
  c.moveTo(320, 0);
  c.lineTo(424, 0);
  c.lineTo(320, 112);
  c.fill();
  c.save();
  c.translate(352, 40);
  c.rotate(-0.82);
  write('NOVA', 0, -11, 23, 90, '#ffe23a', { align: 'center' });
  write('FÓRMULA', 0, 13, 21, 96, '#ffe23a', { align: 'center' });
  c.restore();
  write('Suplemento de', 590, 42, 23, 180, INK, { align: 'right' });
  write('vitaminas e minerais', 590, 70, 23, 166, INK, { align: 'right' });
  write('Multivitamínico', 470, 132, 70, 238, '#0b0b0d', { align: 'center' });
  const rainbow = c.createLinearGradient(326, 0, 614, 0);
  ['#1c3f94', '#1f9ad6', '#1f9d49', '#f4e21c', '#f08a1d', '#d9202a'].forEach((color, i, all) => rainbow.addColorStop(i / (all.length - 1), color));
  rect(rainbow, 326, 174, 288, 30);
  write('De A a Zinco', 470, 228, 32, 200, '#1c3f94', { align: 'center' });
  write('Contém 20 comprimidos', 352, 262, 21, 220, INK);
  write('Colorido artificialmente', 352, 285, 21, 220, INK);
  c.restore();

  // O do antibiótico, 300 x 300
  rect('#f3f3f1', 640, 0, 300, 300);
  write('Antibiótico', 676, 58, 62, 230, '#17191c');
  write('250 mg / 5 mL', 676, 112, 38, 222, BLUE);
  rect('#8c9296', 676, 142, 228, 3);
  write('USO ORAL', 676, 172, 28, 200, INK, { style: '' });
  write('USO PEDIÁTRICO', 676, 204, 28, 230, INK, { style: '' });
  write('60 mL', 676, 246, 32, 120, BLUE);
  rect(BLUE, 640, 274, 300, 14);

  /** Uma cartela no canto (`left`, `top`) da folha, com `wide` pixels de largura: o fundo, os comprimidos e, por cima, a embalagem. */
  const blister = ({ halfWidth, halfTall, tablet, tablets }, left, top, wide, { foil, pill, edge, score = false }, print, sleeve = () => {}) => {
    const s = wide / halfWidth / 2;
    const tall = halfTall * 2 * s;
    c.save();
    c.beginPath();
    c.rect(left, top, wide, tall);
    c.clip();
    c.translate(left, top);
    rect(foil, 0, 0, wide, tall);
    // A trama miúda do alumínio
    c.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    c.lineWidth = 1;
    for (let at = -tall; at < wide; at += 7) {
      c.beginPath();
      c.moveTo(at, 0);
      c.lineTo(at + tall, tall);
      c.stroke();
    }
    print(wide, tall);
    tablets.forEach(({ x, y, used }, i) => {
      const [cx, cy, r] = [(x + halfWidth) * s, (halfTall - y) * s, tablet * s];
      const disc = (color, size, dx = 0, dy = 0) => {
        c.fillStyle = color;
        c.beginPath();
        c.arc(cx + dx, cy + dy, size, 0, Math.PI * 2);
        c.fill();
      };
      disc('rgba(0, 0, 0, 0.35)', r * 1.12, r * 0.06, r * 0.1);
      if (used) {
        // A bolha amassada e o alumínio rasgado, por onde o comprimido saiu
        disc(edge, r * 1.05);
        disc('rgba(255, 255, 255, 0.28)', r * 0.96);
        const tear = (color, size) => {
          c.fillStyle = color;
          c.beginPath();
          for (let k = 0; k < 11; k++) {
            const a = (k / 11) * Math.PI * 2 + i;
            const far = r * size * (k % 2 ? 0.62 : 1);
            c.lineTo(cx + Math.cos(a) * far, cy + Math.sin(a) * far);
          }
          c.fill();
        };
        tear('#d9dde0', 0.92);
        tear('#1a1412', 0.7);
        return;
      }
      disc(edge, r * 1.05);
      const dome = c.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
      pill.forEach((color, k) => dome.addColorStop(k / (pill.length - 1), color));
      disc(dome, r * 0.92);
      if (score) {
        c.strokeStyle = 'rgba(110, 40, 0, 0.75)';
        c.lineWidth = r * 0.12;
        c.beginPath();
        c.moveTo(cx - r * 0.72, cy - r * 0.4);
        c.lineTo(cx + r * 0.72, cy + r * 0.4);
        c.stroke();
      }
    });
    sleeve(wide, tall);
    c.restore();
  };
  const [antipyretic, painkiller, opioid] = blisters;

  // Analgésico: âmbar, com o nome repetido em vermelho nos vãos entre as fileiras: atrás dos comprimidos, não se leria
  blister(painkiller, 0, 360, 160, { foil: '#e0912a', pill: ['#fff0a0', '#ffd83a', '#e8a90c'], edge: '#8c4508' }, (wide, tall) => {
    const down = painkiller.tablets[0].y - painkiller.tablets[2].y;
    for (let i = 0; i < 5; i++) write('Analgésico', wide / 2, tall / 2 + ((i - 1.5) * down * wide) / painkiller.halfWidth / 2, 35, 152, '#9c0606', { align: 'center' });
  });

  // Antitérmico: verde, com a embalagem por cima da fileira de baixo. Fica em pé, de lado, atrás da maca: o nome cabe na parte que aparece
  blister(antipyretic, 180, 360, 480, { foil: '#0a5a2c', pill: ['#5fd07c', '#17934a', '#0a6a33'], edge: '#063f1e' }, () => {}, (wide, tall) => {
    const high = tall * 0.42;
    const green = c.createLinearGradient(0, high, 0, tall);
    green.addColorStop(0, '#0b3d22');
    green.addColorStop(1, '#0d7a3d');
    rect(green, 0, high, wide, tall - high);
    ['#ffffff', '#8fd694', '#2fa35a'].forEach((color, i) => rect(color, 0, high + 5 + i * 5, 340, 3));
    write('Antitérmico', 18, high + 48, 46, 190, '#ffffff');
    write('dipirona', 18, high + 96, 30, 116, '#7fd492', { style: '' });
    write('500 mg', 142, high + 96, 32, 100, '#ffffff');
    rect('#0b0f0c', 250, high + 80, 104, 30, 15);
    write('Dor e Febre', 302, high + 96, 19, 90, '#ffffff', { align: 'center' });
    rect('#ffffff', 376, high + 14, 88, 92, 4);
    for (let i = 0; i < 20; i++) if ((i * 7) % 5 !== 2) rect('#101312', 383 + i * 3.8, high + 20, 1.6 + (i * 3) % 3, 80);
  });

  // Opioide: roxo, com comprimidos alaranjados de vinco no meio. O contorno oval é do shader
  blister(opioid, 680, 360, 240, { foil: '#7426c4', pill: ['#ffc05a', '#f98d1e', '#d9640a'], edge: '#4b1290', score: true }, (wide, tall) => {
    write('Opioide', wide / 2, tall / 2, 50, 172, '#ffffff', { align: 'center' });
  });

  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
