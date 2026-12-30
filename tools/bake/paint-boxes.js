/**
 * Pinta as caixas de creme dental do armário do quarto, em pé, uma por coluna. Roda dentro do
 * navegador (page.evaluate): por isso não usa nada de fora da função. As marcas são de brincadeira
 * e o desenho é todo por código, sem foto nem logotipo de verdade.
 * `ratio`: comprimento da caixa dividido pela largura.
 */
export async function paintBoxes({ brands, size, ratio }) {
  // Cada caixa é desenhada deitada, com H de altura, e depois girada.
  const H = 256;
  const W = H * ratio;
  const canvas = new OffscreenCanvas(size, size);
  const c = canvas.getContext('2d');
  const column = size / brands.length;

  const fade = (from, to, ...stops) => {
    const gradient = c.createLinearGradient(...from, ...to);
    stops.forEach(([at, color]) => gradient.addColorStop(at, color));
    return gradient;
  };
  const glow = (x, y, radius, color, clear) => {
    const gradient = c.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, clear);
    c.fillStyle = gradient;
    c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  };
  const shape = (color, path) => { c.fillStyle = color; c.fill(new Path2D(path)); };
  /** Texto centralizado, com `width` de comprimento, seja qual for a fonte instalada. */
  const text = (words, x, y, width, px, color, { style = '900', outline, thick = 0 } = {}) => {
    c.save();
    c.translate(x, y);
    c.font = `${style} ${px}px Arial, Helvetica, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.scale(width / c.measureText(words).width, 1);
    if (outline) {
      c.lineJoin = 'round';
      c.lineWidth = thick;
      c.strokeStyle = outline;
      c.strokeText(words, 0, 0);
    }
    c.fillStyle = color;
    c.fillText(words, 0, 0);
    c.restore();
  };
  const pill = (x, y, width, height, color, radius = height / 2) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x - width / 2, y - height / 2, width, height, radius);
    c.fill();
  };
  const sparkle = (x, y, r) => shape('#fff',
    `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`);
  /** Dente molar, com `s` de altura. */
  const tooth = (x, y, s) => {
    c.save();
    c.translate(x, y);
    c.scale(s / 100, s / 100);
    shape(fade([-40, 0], [40, 0], [0, '#fff'], [0.6, '#f4fbff'], [1, '#b4d3e6']),
      'M0 -38C14 -52 42 -48 42 -20C42 4 32 14 28 38C25 54 14 52 11 34C8 16 -8 16 -11 34C-14 52 -25 54 -28 38C-32 14 -42 4 -42 -20C-42 -48 -14 -52 0 -38Z');
    c.restore();
  };

  /** Sorteio com semente (o mesmo de sim/random.ts): refazer a arte dá sempre os mesmos riscos. */
  const seeded = (state) => () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** Marcas de uso: a caixa foi achada, achatada e virou porta. */
  const wear = (seed) => {
    const random = seeded(seed);
    const between = (from, to) => from + (to - from) * random();
    // Encardido, sobretudo no pé da porta (x = 0), onde os Reds passam
    c.fillStyle = fade([0, 0], [170, 0], [0, 'rgba(74,54,32,.5)'], [1, 'rgba(74,54,32,0)']);
    c.fillRect(0, 0, 170, H);
    for (let i = 0; i < 9; i++) {
      glow(between(0, W), between(0, H), between(35, 110), `rgba(84,62,36,${between(0.18, 0.38)})`, 'rgba(84,62,36,0)');
    }
    // Vincos do papelão: uma linha de sombra com outra de luz ao lado
    for (let i = 0; i < 2; i++) {
      const [x, lean] = [between(0.15, 0.9) * W, between(-60, 60)];
      for (const [shift, color] of [[0, 'rgba(25,20,30,.28)'], [3, 'rgba(255,255,255,.3)']]) {
        c.strokeStyle = color;
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(x + shift, 0);
        c.quadraticCurveTo(x + shift + lean * 0.2, H * 0.5, x + shift + lean, H);
        c.stroke();
      }
    }
    // Riscos, quase todos no sentido do comprimento
    c.lineCap = 'round';
    for (let i = 0; i < 24; i++) {
      const [x, y, length, turn] = [between(0, W), between(0, H), between(25, 120), between(-0.45, 0.45)];
      c.strokeStyle = random() < 0.65 ? `rgba(240,232,218,${between(0.35, 0.75)})` : `rgba(50,40,36,${between(0.25, 0.5)})`;
      c.lineWidth = between(2, 5);
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + length * 0.5, y + length * turn * 0.3, x + length, y + length * turn);
      c.stroke();
    }
    // Beiradas gastas até o papelão: lascas irregulares, maiores nas quinas
    const chip = (x, y, radius) => {
      c.beginPath();
      for (let i = 0; i < 9; i++) {
        const [angle, reach] = [(i / 9) * Math.PI * 2, radius * between(0.55, 1.1)];
        c.lineTo(x + Math.cos(angle) * reach * 1.7, y + Math.sin(angle) * reach);
      }
      c.closePath();
      c.fill();
    };
    c.fillStyle = '#a98a62';
    for (let i = 0; i < 26; i++) chip(between(0, W), random() < 0.5 ? 0 : H, between(5, 14));
    for (let i = 0; i < 8; i++) chip(random() < 0.5 ? 0 : W, between(0, H), between(4, 9));
    for (const x of [0, W]) for (const y of [0, H]) chip(x, y, between(16, 30));
  };

  const paint = {
    // Roxa, com um diamante
    'oral-r': () => {
      c.fillStyle = fade([0, 0], [W, H], [0, '#2b1f6b'], [0.45, '#5a3fa6'], [0.62, '#b9a6e6'], [1, '#efeafb']);
      c.fillRect(0, 0, W, H);
      glow(W * 0.6, H * 0.5, 200, 'rgba(255,255,255,.75)', 'rgba(255,255,255,0)');
      pill(235, 104, 400, 124, '#fff', 40);
      pill(235, 104, 384, 108, '#1d2f86', 34);
      text('Oral-R', 235, 108, 330, 104, '#fff');
      text('BRANQUEAMENTO', 235, 205, 390, 42, '#fff', { style: '700' });
      c.save();
      c.translate(568, 128);
      c.scale(1.25, 1.25);
      const gem = [
        ['#dfeaff', 'M-46 -62L46 -62L34 -28L-34 -28Z'], ['#7f9bf0', 'M-46 -62L-34 -28L-84 -22Z'],
        ['#a9c0ff', 'M46 -62L34 -28L84 -22Z'], ['#3f5fd0', 'M-84 -22L-34 -28L0 78Z'],
        ['#b9ccff', 'M-34 -28L34 -28L0 78Z'], ['#5674e0', 'M84 -22L34 -28L0 78Z'],
        ['#f7faff', 'M-34 -28L0 -62L10 -28Z'], ['#7d97ee', 'M-8 -28L14 -28L0 78Z'],
      ];
      for (const [color, path] of gem) shape(color, path);
      c.restore();
      sparkle(508, 58, 34);
      sparkle(640, 196, 22);
      text('3D RED', 800, 104, 225, 62, '#4b2a8c');
      shape('#3f9a5b', 'M700 206Q730 160 778 186Q752 226 700 206Z');
      shape('#5fbf79', 'M770 214Q800 180 836 200Q812 232 770 214Z');
      text('70 g', 884, 212, 70, 30, '#4b2a8c');
    },
    // Vermelha e branca, com um arco colorido
    cowgate: () => {
      c.fillStyle = fade([0, 0], [0, H], [0, '#fff'], [1, '#e3ebf2']);
      c.fillRect(0, 0, W, H);
      shape(fade([0, 0], [0, 180], [0, '#f0202c'], [1, '#c60f1d']), 'M0 0H610Q520 40 480 172H0Z');
      text('Cowgate', 246, 92, 430, 118, '#fff');
      pill(150, 214, 260, 48, '#1769bd', 8);
      text('WHITENING', 150, 216, 220, 32, '#fff');
      text('90 g', 350, 216, 76, 30, '#5a6672');
      c.lineWidth = 17;
      c.lineCap = 'round';
      ['#1d6fd0', '#27b3c9', '#6cc04a', '#f6c21c', '#f07a22', '#d33a8c'].forEach((color, i) => {
        c.strokeStyle = color;
        c.beginPath();
        c.arc(690, 128, 96, (i - 1.4) * 1.0, (i - 1.4) * 1.0 + 0.8);
        c.stroke();
      });
      text('Total', 690, 118, 142, 66, '#17468f');
      text('PROTEÇÃO', 690, 160, 118, 21, '#17468f');
      pill(868, 128, 124, 156, '#1769bd', 34);
      tooth(868, 130, 104);
    },
    // Branca, com uma onda azul e a ponta vermelha
    dentodyne: () => {
      c.fillStyle = fade([0, 0], [0, H], [0, '#fff'], [1, '#e6ecf3']);
      c.fillRect(0, 0, W, H);
      pill(112, 26, 260, 52, '#d8232f', 10);
      text('Nova Embalagem', 118, 27, 208, 27, '#fff', { style: '700' });
      text('DENTODYNE', 330, 122, 560, 100, '#16356f', { style: '700' });
      text('Dentes fortes e gengivas saudáveis', 330, 202, 510, 32, '#33507f', { style: '700' });
      shape('#d8232f', `M770 74H${W}V186H736Q762 130 770 74Z`);
      text('Original', 856, 131, 142, 42, '#fff', { style: '700' });
      shape(fade([620, 256], [760, 0], [0, '#0c3f94'], [0.6, '#2288d6'], [1, '#8fd2f5']),
        'M612 240Q700 200 716 110Q726 40 782 12Q748 60 744 124Q734 226 612 240Z');
      text('90 g', 880, 222, 76, 30, '#33507f');
    },
    // Azul e laranja, com um dente
    sorria: () => {
      c.fillStyle = fade([0, 0], [560, H], [0, '#0d8fd6'], [0.5, '#35c0ee'], [1, '#0a7cc4']);
      c.fillRect(0, 0, W, H);
      glow(120, 60, 170, 'rgba(255,255,255,.7)', 'rgba(255,255,255,0)');
      shape(fade([560, 0], [W, H], [0, '#f79a2c'], [1, '#e8590f']), `M640 0H${W}V${H}H470Q600 170 640 0Z`);
      shape('#e9f8ff', 'M640 0H660Q622 176 500 256H466Q600 170 640 0Z');
      c.save();
      c.translate(268, 122);
      c.rotate(-0.06);
      text('SORRIA', 0, 0, 450, 122, '#fff', { style: 'italic 900', outline: '#123a86', thick: 26 });
      c.restore();
      sparkle(66, 52, 40);
      text('50 g', 70, 224, 76, 30, '#fff');
      text('Ah!', 440, 214, 82, 56, '#fff', { style: 'italic 900', outline: '#0a7cc4', thick: 10 });
      tooth(648, 160, 118);
      sparkle(690, 104, 24);
      text('DENTES', 822, 58, 180, 46, '#fff');
      text('BRANCOS', 822, 106, 220, 52, '#fff');
      text('PROTEÇÃO ANTICÁRIE', 826, 180, 206, 25, '#fff', { style: '700' });
    },
  };

  brands.forEach((brand, i) => {
    c.save();
    c.beginPath();
    c.rect(i * column, 0, column, size);
    c.clip();
    // Deitada -> em pé, lida de baixo para cima
    c.setTransform(0, -size / W, column / H, 0, i * column, size);
    paint[brand]();
    wear(i + 21);
    // Quinas: um fio claro e a sombra da dobra do papelão
    c.lineWidth = 12;
    c.strokeStyle = 'rgba(20,20,45,.28)';
    c.strokeRect(0, 0, W, H);
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(255,255,255,.35)';
    c.strokeRect(9, 9, W - 18, H - 18);
    c.restore();
  });
  // A luz fria do quarto, mais fraca perto do piso, como nas salas
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = fade([0, 0], [0, size], [0, 'rgb(196,203,236)'], [1, 'rgb(146,152,186)']);
  c.fillRect(0, 0, size, size);
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.9 });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
