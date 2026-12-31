// O que vai impresso no carregador de pilhas da sala de gerar energia, visto de frente. Roda dentro do Chrome,
// e o shader das salas (rooms.glsl) aplica por cima da forma. Transparente = o plástico preto do carregador.

/** As medidas são as de CHARGER e BATTERY (sim/furniture/powerRoom.ts). */
export async function paintCharger({ charger, battery }) {
  const scale = 16;
  const width = charger.halfWidth * 2;
  const canvas = new OffscreenCanvas(width * scale, Math.round(charger.height * scale));
  const context = canvas.getContext('2d');
  // Mesma régua do jogo: x a partir do meio, e altura a partir do chão (aqui, negativa)
  context.scale(scale, scale);
  context.translate(charger.halfWidth, charger.height);
  /** Texto com a largura pedida, encostado à esquerda e centralizado na altura. */
  const write = (text, x, y, wide, color, font) => {
    context.font = `${font} 10px "Liberation Sans", Arial, sans-serif`;
    context.textBaseline = 'middle';
    const size = wide / context.measureText(text).width;
    context.save();
    context.translate(x, y);
    context.scale(size, size);
    context.fillStyle = color;
    context.fillText(text, 0, 0);
    context.restore();
  };

  // O adesivo brilhante com as instruções, a marca e a emenda da tampa
  context.fillStyle = '#25272b';
  context.beginPath();
  context.roundRect(-26, -95, 52, 17, 1.5);
  context.fill();
  write('PARA PILHAS AA E AAA', -18, -89.4, 36, '#b9bdc2', 'bold');
  write('DESLIGAMENTO AUTOMÁTICO', -22, -83.4, 44, '#b9bdc2', 'bold');
  write(charger.brand, -25, -70, 40, '#d9dde1', 'bold');
  context.fillStyle = '#000';
  context.fillRect(-charger.halfWidth, -62.5, width, 0.8);

  const { radius, length, bottom } = battery;
  const top = bottom + length;
  const copper = bottom + length * 0.7;
  for (const x of battery.at) {
    context.fillStyle = '#101113';
    context.fillRect(x - radius, -copper, radius * 2, length * 0.7);
    context.fillStyle = '#c9783f';
    context.fillRect(x - radius, -top, radius * 2, top - copper);
    // O polo positivo, de metal
    context.fillStyle = '#d5d8da';
    context.fillRect(x - radius, -top - 4, radius * 2, 4);
    context.fillStyle = '#1b1310';
    context.fillRect(x - 2, -copper - 6.4, 4, 0.9);
    context.fillRect(x - 0.45, -copper - 7.95, 0.9, 4);
    context.save();
    // De cima para baixo, como na pilha de verdade
    context.translate(x, -copper);
    context.rotate(Math.PI / 2);
    write(charger.brand, 1.5, -1.1, length * 0.63, '#ffffff', 'bold');
    write('RECARREGÁVEL', 1.5, 3.2, length * 0.45, '#8fd14a', 'bold');
    context.restore();
  }
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer()).toBase64();
}
