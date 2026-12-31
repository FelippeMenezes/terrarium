// Prepara o som dos passos em piso de madeira, um arquivo por calçado: public/sounds/steps-<calçado>.wav. Roda só no Node.
// Uso: npm run bake:sounds                (todos)
//      npm run bake:sounds -- sneakers    (só estes calçados)
//
// Parte de gravações de verdade, de uma pisada só cada uma: recordings/<calçado>.wav. São de GiocoSound, no
// Freesound, com licença CC0 (uso livre, sem crédito obrigatório):
//   flats       "Footstep_Wood_Heel_3"  https://freesound.org/people/giocosound/sounds/421148/
//   flip-flops  "Footstep_Wood_Toe_1"   https://freesound.org/people/giocosound/sounds/421153/
//   sneakers    "Footstep_Wood_Toe_2"   https://freesound.org/people/giocosound/sounds/421152/
// Tocada sempre igual, uma pisada soaria como uma máquina. Por isso saem daqui STEP_VARIANTS versões de cada, que mudam
// pouco no tom, no brilho e na rapidez com que somem. A primeira é a gravação como veio.
//
// Para trocar um som, ponha no lugar outro .wav de 16 ou 24 bits que comece na pisada, e rode de novo.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { SHOES, STEP_SLOT, STEP_VARIANTS, stepFile } from '../../src/game/sound/stepFormat.ts';

/** Amostras por segundo do arquivo do jogo. Guarda sons de até 16 kHz. */
const RATE = 32000;
const LENGTH = Math.round(STEP_SLOT * RATE);
/** O ponto mais alto de cada pisada, de 0 a 1. */
const PEAK = 0.85;
/** Uma linha por versão. `tone`: 1 = o original, mais = agudo. `bright`: brilho somado ou tirado. `dry`: some mais depressa. */
const VERSIONS = [
  { tone: 1, bright: 0, dry: 0 }, { tone: 0.95, bright: 0.15, dry: 3 },
  { tone: 1.04, bright: -0.2, dry: 0 }, { tone: 0.98, bright: -0.3, dry: 5 },
  { tone: 1.07, bright: 0.1, dry: 2 }, { tone: 0.93, bright: 0, dry: 4 },
  { tone: 1.02, bright: 0.25, dry: 6 }, { tone: 0.97, bright: -0.1, dry: 1 },
];
if (VERSIONS.length !== STEP_VARIANTS) throw new Error(`Faltam versões: ${VERSIONS.length} de ${STEP_VARIANTS}`);

/** Lê um .wav de 16 ou 24 bits e junta os canais em um só: quem escolhe o lado é o jogo. */
function read(file) {
  let format;
  for (let at = 12; at + 8 <= file.length;) {
    const name = file.toString('latin1', at, at + 4);
    const size = file.readUInt32LE(at + 4);
    const body = at + 8;
    if (name === 'fmt ') {
      format = { kind: file.readUInt16LE(body), channels: file.readUInt16LE(body + 2), rate: file.readUInt32LE(body + 4), bits: file.readUInt16LE(body + 14) };
      if (format.kind !== 1 || ![16, 24].includes(format.bits)) throw new Error('A gravação precisa ser um .wav de 16 ou 24 bits, sem compressão');
    }
    if (name === 'data' && format) {
      const { channels, rate, bits } = format;
      const bytes = bits / 8;
      const count = Math.floor(Math.min(size, file.length - body) / bytes / channels);
      const samples = Float64Array.from({ length: count }, (_, i) => {
        let sum = 0;
        for (let c = 0; c < channels; c++) sum += file.readIntLE(body + (i * channels + c) * bytes, bytes) / 2 ** (bits - 1);
        return sum / channels;
      });
      return { samples, rate };
    }
    at = body + size + (size % 2);
  }
  throw new Error('Não achei o som dentro do .wav');
}

/**
 * O valor da gravação entre duas amostras, por sinc com janela. Ao diminuir a quantidade de amostras, os agudos que não
 * cabem mais são tirados (`cutoff`); sem isso, eles voltariam como um chiado metálico.
 */
function sampleAt(samples, position, cutoff) {
  const reach = 24 / cutoff;
  let sum = 0;
  for (let i = Math.max(0, Math.ceil(position - reach)); i <= Math.min(samples.length - 1, position + reach); i++) {
    const x = (position - i) * cutoff;
    const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
    sum += samples[i] * sinc * (0.5 + 0.5 * Math.cos((Math.PI * (position - i)) / reach)) * cutoff;
  }
  return sum;
}

/** Uma versão da pisada, com o tamanho exato do pedaço dela no arquivo. */
function version({ samples, rate }, { tone, bright, dry }) {
  const stride = (rate / RATE) * tone;
  const cutoff = Math.min(1, 1 / stride) * 0.95;
  let low = 0;
  const step = Float64Array.from({ length: LENGTH }, (_, i) => {
    const value = sampleAt(samples, i * stride, cutoff);
    // O que passa rápido demais por este filtro (uns 1500 Hz) é o brilho
    low += (value - low) * 0.26;
    // Some por completo antes do fim do pedaço, senão ele acabaria em um estalo
    const end = Math.min(1, (LENGTH - 1 - i) / (LENGTH * 0.25));
    return (value + (value - low) * bright) * Math.exp((-i / RATE) * dry) * end;
  });
  const top = step.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  return step.map((v) => (v / top) * PEAK);
}

/** Embrulha as amostras em um .wav mono, de 16 bits. */
function wav(samples) {
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + samples.length * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20); // sem compressão
  data.writeUInt16LE(1, 22); // mono
  data.writeUInt32LE(RATE, 24);
  data.writeUInt32LE(RATE * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => data.writeInt16LE(Math.round(v * 32767), 44 + i * 2));
  return data;
}

const wanted = process.argv.slice(2);
const unknown = wanted.filter((name) => !SHOES.includes(name));
if (unknown.length) throw new Error(`Não existe: ${unknown.join(', ')}. Use: ${SHOES.join(', ')}`);

await mkdir(new URL('../../public/sounds/', import.meta.url), { recursive: true });
for (const shoe of wanted.length ? wanted : SHOES) {
  const recording = read(await readFile(new URL(`recordings/${shoe}.wav`, import.meta.url)));
  const file = wav(VERSIONS.flatMap((change) => [...version(recording, change)]));
  await writeFile(new URL(`../../public/${stepFile(shoe)}`, import.meta.url), file);
  console.log(`${stepFile(shoe)}: ${STEP_VARIANTS} pisadas, ${(file.length / 1024).toFixed(0)} kB`);
}
