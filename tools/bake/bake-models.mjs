// Gera os modelos 3D dos bonecos em public/models/residents.bin: corpo de cada
// personalidade, cabeças, cabelos e objetos, com esqueleto e em duas qualidades.
// Uso: npm run bake:models
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { BODIES, HAIRS } from '../../src/game/poses.ts';
import { boneIndex, restJoints } from '../../src/game/skeleton.ts';
import { MATERIALS, POSITION_SCALE, VERTEX_BYTES } from '../../src/game/modelFormat.ts';
import { openBrowser, requireGpu } from './browser.mjs';
import { extractSurface, normalOf, simplify } from './mesh.js';

const output = new URL('../../public/models/', import.meta.url);
const shader = await readFile(new URL('./shader.glsl', import.meta.url), 'utf8');
/** Triângulos do modelo de longe, em relação ao de perto. */
const LOW = 0.18;
/** Números dos materiais em shader.glsl. */
const SHADER_ID = {
  SKIN: 1, HAIR: 2, SHIRT: 3, PANTS: 4, SHOE: 5, EYE: 6, BREAD: 8, LEAF: 9, MEAT: 10, PILLOW: 11,
  SOLE: 12, BROW: 13,
};
const ZERO = [0, 0, 0];
const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1];

const browser = await openBrowser();
let page;
try {
  page = await browser.newPage();
  requireGpu(await page.evaluate(prepareSampler, shader));
  const parts = [];
  const started = Date.now();

  for (const [name, body] of Object.entries(BODIES)) {
    const joints = restJoints(name);
    const uniforms = { ...bodyUniforms(body), J: joints.flat() };
    const box = { min: [-26, -1, -20], max: [26, body.hipY + body.torso + 10, 20], cell: 0.55 };
    const whole = await sample(uniforms, { part: 2 }, box);
    const limbs = limbsOf(joints, body);
    parts.push(await buildPart(`body-${name}`, uniforms, box, whole, [
      { id: 'SHIRT', triangles: 800, bones: ['hip', 'chest', 'upperArmL', 'upperArmR', 'forearmL', 'forearmR'] },
      { id: 'PANTS', triangles: 460, bones: ['hip', 'thighL', 'thighR', 'shinL', 'shinR'] },
      { id: 'SHOE', triangles: 180, bones: ['footL', 'footR'] },
      { id: 'SOLE', triangles: 80, bones: ['footL', 'footR'] },
      { id: 'SKIN', triangles: 520, bones: ['chest', 'upperArmL', 'upperArmR', 'forearmL', 'forearmR'] },
    ], limbs, 2));

    const headBox = { min: [-15, -14, -14], max: [15, 14, 15], cell: 0.4 };
    const head = { ...uniforms, uEyeOpen: 1, uHair: 0 };
    // O cabelo muda de modelo para modelo, e por isso não entra na conta do que fica escondido.
    const face = await sample(head, { part: 1, only: 1 }, headBox);
    parts.push(await buildPart(`head-${name}`, head, headBox, face, [
      { id: 'SKIN', as: 'FACE', triangles: 620, bones: ['head'] },
      { id: 'EYE', triangles: 160, bones: ['head'] },
      { id: 'BROW', triangles: 60, bones: ['head'] },
    ], limbs, 1));
  }
  for (const [name, index] of Object.entries(HAIRS)) {
    // Sem a escala da cabeça: ela é aplicada no jogo, conforme a personalidade.
    const uniforms = { ...bodyUniforms(BODIES.social), uHeadScale: [1, 1, 1], uHair: index, uEyeOpen: 1, J: Array(51).fill(0) };
    const box = { min: [-18, -24, -21], max: [18, 20, 16], cell: 0.45 };
    const whole = await sample(uniforms, { part: 1, only: 2 }, box);
    parts.push(await buildPart(`hair-${name}`, uniforms, box, whole, [
      { id: 'HAIR', triangles: name === 'curly' ? 1300 : 1000, bones: ['head'] },
    ], {}, 1));
  }
  const food = { ...bodyUniforms(BODIES.social), uFood: true, J: Array(51).fill(0) };
  const foodBox = { min: [-7, -4, -5], max: [7, 9, 9], cell: 0.4 };
  parts.push(await buildPart('food', food, foodBox, null, [
    { id: 'BREAD', triangles: 160, bones: ['food'] },
    { id: 'LEAF', triangles: 60, bones: ['food'] },
    { id: 'MEAT', triangles: 60, bones: ['food'] },
  ], {}, 2));
  const bed = { ...bodyUniforms(BODIES.lazy), uBelly: 5, uSleep: true, J: Array(51).fill(0) };
  const bedBox = { min: [-33, -1.5, -14], max: [33, 20, 14], cell: 0.6 };
  parts.push(await buildPart('bed', bed, bedBox, await sample(bed, { part: 2 }, bedBox), [
    { id: 'SHIRT', as: 'BLANKET', triangles: 420, bones: ['blanket'] },
    { id: 'SKIN', triangles: 60, bones: ['blanket'] },
    { id: 'PILLOW', triangles: 160, bones: ['pillow'] },
  ], {}, 2));

  await mkdir(output, { recursive: true });
  const file = pack(parts);
  await writeFile(new URL('residents.bin', output), file);
  const near = parts.reduce((sum, { high }) => sum + high.indices.length / 3, 0);
  console.log(`${parts.length} peças, ${near} triângulos, ${Math.round(file.length / 1024)} kB, `
    + `${Math.round((Date.now() - started) / 1000)} s`);
} finally {
  await browser.close();
}

function bodyUniforms(b) {
  return {
    uKind: b.kind, uChest: b.chest, uHip: b.hip, uBelly: b.belly, uArm: b.arm, uLeg: b.leg,
    uJaw: b.jaw, uHeadScale: b.head, uBrowY: b.browY, uBrowTilt: b.browTilt, uHair: 0,
    uEyeOpen: 1, uBreath: 0, uHeadPos: ZERO, uBody: IDENTITY, uHead: IDENTITY,
    uSleep: false, uFood: false,
  };
}

/** Linha central e grossura de cada osso na pose de descanso. */
function limbsOf(j, b) {
  const up = (p, d) => [p[0], p[1] + d, p[2]];
  const limbs = {
    hip: [up(j[0], -4), up(j[0], 3), b.hip], chest: [up(j[1], -2), up(j[2], 0), b.chest],
  };
  for (const [side, arm, leg, toe] of [['L', 3, 9, 15], ['R', 6, 12, 16]]) {
    limbs[`upperArm${side}`] = [j[arm], j[arm + 1], b.arm * 1.3];
    limbs[`forearm${side}`] = [j[arm + 1], j[arm + 2], b.arm];
    limbs[`thigh${side}`] = [j[leg], j[leg + 1], b.leg];
    limbs[`shin${side}`] = [j[leg + 1], j[leg + 2], b.leg];
    limbs[`foot${side}`] = [j[leg + 2], j[toe], 3];
  }
  return limbs;
}

async function sample(uniforms, { part, only = 0 }, { min, max, cell }) {
  const size = min.map((v, i) => Math.ceil((max[i] - v) / cell) + 1);
  const base64 = await page.evaluate(
    (job) => window.sampleField(job), { uniforms, part, only, origin: min, size, cell },
  );
  const bytes = Buffer.from(base64, 'base64');
  const field = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  const [nx, ny, nz] = size;
  const cellOf = (v, n) => Math.min(n - 2, Math.max(0, Math.floor(v)));
  /** Distância em um ponto qualquer, a partir das 8 amostras em volta. */
  const at = (p) => {
    const g = p.map((v, i) => (v - min[i]) / cell);
    const [x, y, z] = [cellOf(g[0], nx), cellOf(g[1], ny), cellOf(g[2], nz)];
    const f = [g[0] - x, g[1] - y, g[2] - z].map((v) => Math.min(1, Math.max(0, v)));
    let sum = 0;
    for (let k = 0; k < 8; k++) {
      const [i, j, l] = [k & 1, (k >> 1) & 1, k >> 2];
      sum += field[x + i + nx * (y + j + ny * (z + l))]
        * (i ? f[0] : 1 - f[0]) * (j ? f[1] : 1 - f[1]) * (l ? f[2] : 1 - f[2]);
    }
    return sum;
  };
  return { field, size, at };
}

async function buildPart(name, uniforms, box, whole, layers, limbs, part) {
  const levels = { high: { vertices: [], indices: [] }, low: { vertices: [], indices: [] } };
  for (const { id, as = id, triangles, bones } of layers) {
    const own = await sample(uniforms, { part, only: SHADER_ID[id] }, box);
    const surface = extractSurface(own.field, own.size, box.min, box.cell);
    // Tira o que fica enterrado dentro de outro material, como o braço dentro da manga.
    const hidden = surface.positions.map((p) => whole && whole.at(p) < -1.1);
    const seen = surface.triangles.filter((t) => !t.every((v) => hidden[v]));
    if (!seen.length) throw new Error(`${name}: ${id} saiu vazio`);
    for (const [level, target] of [['high', triangles], ['low', triangles * LOW]]) {
      const mesh = simplify({ positions: surface.positions, triangles: seen }, target);
      append(levels[level], mesh, own, whole ?? own, MATERIALS[as], bones, limbs);
    }
  }
  return { name, ...levels };
}

function append(level, { positions, triangles }, own, whole, material, bones, limbs) {
  const ids = new Map();
  for (const v of triangles.flat()) {
    if (!ids.has(v)) {
      const p = positions[v];
      ids.set(v, level.vertices.length);
      const h = 0.45;
      const slope = [0, 1, 2].map((i) => {
        const [a, b] = [[...p], [...p]];
        a[i] += h;
        b[i] -= h;
        return own.at(a) - own.at(b);
      });
      const size = Math.hypot(...slope) || 1;
      const normal = slope.map((s) => s / size);
      level.vertices.push({
        p, normal, material, light: openness(p, normal, whole), ...weigh(p, bones, limbs),
      });
    }
    level.indices.push(ids.get(v));
  }
}

/** Quanto de luz ambiente chega: menor nas dobras e entre as partes do corpo. */
function openness(p, n, { at }) {
  let [shade, weight] = [0, 1];
  for (let i = 1; i <= 5; i++) {
    const h = i * 1.1;
    shade += (h - Math.min(h, at(p.map((v, k) => v + n[k] * h)))) * weight;
    weight *= 0.65;
  }
  return Math.min(1, Math.max(0, 1 - shade * 0.13));
}

/** Os dois ossos mais próximos e o peso do primeiro. */
function weigh(p, bones, limbs) {
  if (bones.length === 1) return { a: boneIndex(bones[0]), b: boneIndex(bones[0]), weight: 1 };
  const near = bones.map((bone) => {
    const [from, to, radius] = limbs[bone];
    const d = to.map((v, i) => v - from[i]);
    const v = p.map((x, i) => x - from[i]);
    const t = Math.min(1, Math.max(0, (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)));
    return { bone, distance: Math.hypot(...v.map((x, i) => x - d[i] * t)) - radius };
  }).sort((x, y) => x.distance - y.distance);
  const gap = Math.min(1, (near[1].distance - near[0].distance) / 3.5);
  return { a: boneIndex(near[0].bone), b: boneIndex(near[1].bone), weight: 0.5 + gap * 0.5 };
}

/** Cabeçalho JSON (tamanho em Uint32, múltiplo de 4), depois vértices e índices em sequência. */
function pack(parts) {
  const header = [];
  const chunks = [];
  for (const { name, high, low } of parts) {
    for (const [suffix, { vertices, indices }] of [['', high], ['-low', low]]) {
      header.push({ name: name + suffix, vertices: vertices.length, indices: indices.length });
      const data = Buffer.alloc(vertices.length * VERTEX_BYTES + Math.ceil(indices.length / 2) * 4);
      vertices.forEach(({ p, normal, a, b, weight, light, material }, i) => {
        const at = i * VERTEX_BYTES;
        p.forEach((v, k) => data.writeInt16LE(Math.round(v * POSITION_SCALE), at + k * 2));
        data.writeUInt8(a, at + 6);
        data.writeUInt8(b, at + 7);
        normal.forEach((v, k) => data.writeInt8(Math.round(v * 127), at + 8 + k));
        data.writeUInt8(Math.round(weight * 255), at + 11);
        data.writeUInt8(Math.round(light * 255), at + 12);
        data.writeUInt8(material, at + 13);
      });
      indices.forEach((v, i) => data.writeUInt16LE(v, vertices.length * VERTEX_BYTES + i * 2));
      chunks.push(data);
    }
  }
  let json = JSON.stringify(header);
  while (Buffer.byteLength(json) % 4) json += ' ';
  const size = Buffer.alloc(4);
  size.writeUInt32LE(Buffer.byteLength(json));
  return Buffer.concat([size, Buffer.from(json), ...chunks]);
}

/** Roda na página: prepara a placa para amostrar o modelo em uma grade 3D. */
function prepareSampler(source) {
  const gl = new OffscreenCanvas(4, 4).getContext('webgl2');
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('A placa não grava em ponto flutuante');
  const program = gl.createProgram();
  const vertex = `#version 300 es
    void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;
  for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, source]]) {
    const part = gl.createShader(type);
    gl.shaderSource(part, text);
    gl.compileShader(part);
    if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(part));
    gl.attachShader(program, part);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  const at = (name) => gl.getUniformLocation(program, name);

  window.sampleField = ({ uniforms, part, only, origin, size: [nx, ny, nz], cell }) => {
    for (const [name, value] of Object.entries(uniforms)) {
      if (name === 'J') gl.uniform3fv(at('J'), value);
      else if (name === 'uBody' || name === 'uHead') gl.uniformMatrix3fv(at(name), false, value);
      else if (Array.isArray(value)) gl.uniform3f(at(name), ...value);
      else if (typeof value === 'boolean' || name === 'uKind' || name === 'uHair') gl.uniform1i(at(name), Number(value));
      else gl.uniform1f(at(name), value);
    }
    gl.uniform1i(at('uMode'), 1);
    gl.uniform1i(at('uPart'), part);
    gl.uniform1f(at('uOnly'), only);
    gl.uniform3f(at('uOrigin'), ...origin);
    gl.uniform1f(at('uCell'), cell);
    const texture = gl.createTexture();
    const buffer = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, nx, ny);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, nx, ny);
    const field = new Float32Array(nx * ny * nz);
    const slice = new Float32Array(nx * ny * 4);
    for (let z = 0; z < nz; z++) {
      gl.uniform1f(at('uSlice'), z);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.readPixels(0, 0, nx, ny, gl.RGBA, gl.FLOAT, slice);
      for (let i = 0; i < nx * ny; i++) field[i + nx * ny * z] = slice[i * 4];
    }
    gl.deleteFramebuffer(buffer);
    gl.deleteTexture(texture);
    if (gl.getError()) throw new Error('Falha ao amostrar o modelo');
    return new Uint8Array(field.buffer).toBase64();
  };
  return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
}
