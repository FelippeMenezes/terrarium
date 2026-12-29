// Gera os modelos 3D em public/models: residents.bin (corpos, cabeças, cabelos, pés e comida) e um
// arquivo por calçado, em shoes/. Todos com esqueleto e em duas qualidades. As outras roupas são
// imagens: ver bake-skins.mjs.
// Uso: npm run bake:models                      (tudo)
//      npm run bake:models -- residents         (só os corpos e as cabeças)
//      npm run bake:models -- sneakers flats    (só estes calçados)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { GARMENTS } from '../../src/game/garments.ts';
import { MATERIALS, POSITION_SCALE, VERTEX_BYTES } from '../../src/game/modelFormat.ts';
import { FACES, FIGURES, HAIRS, HEAD_ABOVE } from '../../src/game/poses.ts';
import { boneIndex, restJoints } from '../../src/game/skeleton.ts';
import { CLOTH_LIFT, LOOSE_MAX, REGIONS, skinHeight, skinPoint, TORSO_CHEST } from '../../src/game/skinLayout.ts';
import { CLOTHES_IDS, GENDERS, WARDROBE } from '../../src/sim/wardrobe.ts';
import { openBrowser, requireGpu } from './browser.mjs';
import { extractSurface, simplify } from './mesh.js';

const output = new URL('../../public/models/', import.meta.url);
const shader = await readFile(new URL('./shader.glsl', import.meta.url), 'utf8');
/** Triângulos do modelo de longe, em relação ao de perto. */
const LOW = 0.18;
/** Partes de shader.glsl. */
const PART = { HEAD: 0, BODY: 1, HAIR: 2, SHOES: 3, FOOD: 4, TRUNK: 5, LOOSE_TOP: 6, LOOSE_LEGS: 7 };
/** Ponto da skin que nenhuma roupa cobre: a mão. */
const NO_CLOTH = skinPoint('arm', false, 0, 2);
const NO_JOINTS = Array(51).fill(0);
const ARM_BONES = ['upperArmL', 'upperArmR', 'forearmL', 'forearmR'];
const LEG_BONES = ['thighL', 'thighR', 'shinL', 'shinR'];

const known = ['residents', ...CLOTHES_IDS.filter((id) => WARDROBE[id].slot === 'shoes')];
const wanted = process.argv.slice(2);
for (const name of wanted) if (!known.includes(name)) throw new Error(`Não conheço "${name}". Existem: ${known.join(', ')}`);
const names = wanted.length ? wanted : known;

const browser = await openBrowser();
let page;
try {
  page = await browser.newPage();
  requireGpu(await page.evaluate(prepareSampler, shader));
  await mkdir(new URL('shoes/', output), { recursive: true });
  for (const name of names) {
    const started = Date.now();
    const parts = name === 'residents' ? await bakeResidents() : await bakeShoes(name);
    const file = pack(parts);
    await writeFile(new URL(name === 'residents' ? 'residents.bin' : `shoes/${name}.bin`, output), file);
    const near = parts.reduce((sum, { high }) => sum + high.indices.length / 3, 0);
    console.log(`${name}: ${parts.length} peças, ${near} triângulos, ${Math.round(file.length / 1024)} kB, `
      + `${Math.round((Date.now() - started) / 1000)} s`);
  }
} finally {
  await browser.close();
}

async function bakeResidents() {
  const parts = [];
  for (const [id, figure] of Object.entries(FIGURES)) {
    const joints = restJoints(figure);
    const box = { min: [-24, 1.5, -9], max: [24, joints[2][1] + 4, 11], cell: 0.3 };
    const uniforms = bodyUniforms(id);
    const trunk = await sample(uniforms, { part: PART.TRUNK }, box);
    parts.push(await buildPart(`body-${id}`, uniforms, box, [
      { id: 'SKIN', triangles: 3000, bones: ['hip', 'chest', ...ARM_BONES, ...LEG_BONES] },
    ], PART.BODY, {
      limbs: limbsOf(joints, figure), trunk, skin: skinMap(joints, figure, trunk),
      loose: {
        torso: await sample(uniforms, { part: PART.LOOSE_TOP }, box),
        leg: await sample(uniforms, { part: PART.LOOSE_LEGS }, box),
      },
    }));
    parts.push(await buildFeet(`feet-${id}`, id, 'barefoot'));
  }
  for (const [name, face] of Object.entries(FACES)) {
    for (const gender of GENDERS) {
      const uniforms = {
        J: NO_JOINTS, uMale: gender === 'male', uKind: face.kind, uJaw: face.jaw,
        uHeadScale: face.head, uBrowTilt: face.browTilt,
      };
      const box = { min: [-5, -5.5, -5.5], max: [5, 6, 6], cell: 0.12 };
      parts.push(await buildPart(`head-${name}-${gender}`, uniforms, box, [
        { id: 'SKIN', as: 'FACE', triangles: 1500, bones: ['head'] },
        { id: 'EYE', triangles: 160, bones: ['head'] },
      ], PART.HEAD, { whole: { part: PART.HEAD, only: MATERIALS.SKIN } }));
    }
  }
  for (const [name, index] of Object.entries(HAIRS)) {
    // Sem a escala da cabeça: ela é aplicada no jogo, conforme a personalidade.
    const box = { min: [-18, -24, -21], max: [18, 20, 16], cell: 0.45 };
    parts.push(await buildPart(`hair-${name}`, { J: NO_JOINTS, uHair: index }, box, [
      { id: 'HAIR', triangles: name === 'curly' ? 1300 : 1000, bones: ['head'] },
    ], PART.HAIR));
  }
  parts.push(await buildPart('food', { J: NO_JOINTS }, { min: [-4.5, -3, -3.5], max: [4.5, 6, 6], cell: 0.25 }, [
    { id: 'BREAD', triangles: 160, bones: ['food'] },
    { id: 'LEAF', triangles: 60, bones: ['food'] },
    { id: 'MEAT', triangles: 60, bones: ['food'] },
  ], PART.FOOD));
  return parts;
}

/** O mesmo calçado, na medida de cada corpo em que serve. */
async function bakeShoes(name) {
  const { only } = WARDROBE[name];
  const parts = [];
  for (const id of Object.keys(FIGURES)) {
    if (!only || id.startsWith(`${only}-`)) parts.push(await buildFeet(id, id, GARMENTS[name].model));
  }
  return parts;
}

/** Os pés, com ou sem calçado. O corpo termina no tornozelo. */
function buildFeet(name, id, model) {
  const joints = restJoints(FIGURES[id]);
  const bones = ['footL', 'footR'];
  const layers = [
    { id: 'SKIN', triangles: 420, bones }, { id: 'CLOTH', triangles: 320, bones }, { id: 'SOLE', triangles: 110, bones },
  ].filter((layer) => (model === 'barefoot' ? layer.id === 'SKIN' : model !== 'sneaker' || layer.id !== 'SKIN'));
  const uniforms = { ...bodyUniforms(id), uShoe: { sneaker: 0, flat: 1, flipFlop: 2, barefoot: 3 }[model] };
  return buildPart(name, uniforms, { min: [-9, -0.4, -4], max: [9, 6, 10], cell: 0.18 }, layers, PART.SHOES, {
    limbs: limbsOf(joints, FIGURES[id]), whole: { part: PART.SHOES },
  });
}

function bodyUniforms(id) {
  const f = FIGURES[id];
  return {
    J: restJoints(f).flat(), uMale: id.startsWith('male-'), uHeadY: HEAD_ABOVE, uChest: f.chest, uWaist: f.waist,
    uHip: f.hip, uBelly: f.belly, uBust: f.bust, uArm: f.arm, uLeg: f.leg, uNeck: f.neck,
  };
}

/**
 * Lugar de cada ponto do corpo na skin (ver skinLayout.ts). `trunk`: o corpo sem os braços.
 * Devolve uma função que recebe um triângulo e diz a região, a frente ou as costas, e o lugar.
 */
function skinMap(j, f, trunk) {
  const [hip, chest] = [j[0][1], j[1][1]];
  /** Meia largura do tronco em cada altura, medida no próprio modelo. Do peito para cima, é fixa. */
  const widths = new Map();
  const widthAt = (y) => {
    const row = Math.round(Math.min(chest, y) * 4) / 4;
    if (!widths.has(row)) {
      let half = 1;
      for (let x = 1; x < 14; x += 0.1) for (const z of [-1.5, 0, 1.5]) if (trunk.at([x, row, z]) < 0) half = x;
      widths.set(row, half);
    }
    return widths.get(row);
  };
  const angle = (v) => Math.asin(Math.min(1, Math.max(-1, v))) / (Math.PI / 2);
  const armAxis = (p) => {
    const [from, to] = [j[3], j[5]];
    const d = to.map((v, i) => v - from[i]);
    const size = Math.hypot(...d);
    const v = [Math.abs(p[0]) - from[0], p[1] - from[1]];
    return { t: (v[0] * d[0] + v[1] * d[1]) / size ** 2, off: (v[0] * -d[1] + v[1] * d[0]) / size };
  };
  const place = {
    torso: (p) => [angle(p[0] / widthAt(p[1])),
      p[1] < hip ? p[1] - hip : p[1] < chest ? ((p[1] - hip) / (chest - hip)) * TORSO_CHEST : TORSO_CHEST + p[1] - chest],
    arm: (p) => {
      const { t, off } = armAxis(p);
      return [angle(off / (f.arm * (1.05 - 0.45 * Math.max(0, t)))), t];
    },
    leg: (p) => {
      const [top, ankle] = [j[9][1], j[11][1]];
      const t = (top - p[1]) / (top - ankle);
      return [angle((Math.abs(p[0]) - j[9][0]) / (f.leg * (1.1 - 0.5 * Math.max(0, t)))), t];
    },
  };
  return {
    regionOf(p) {
      const { t, off } = armAxis(p);
      // O ombro fica com o tronco: a cava de uma regata é desenhada em uma parte só da imagem.
      if (t > 0.16 && Math.abs(off) < 3.6 && trunk.at(p) > 0.12) return 'arm';
      return p[1] < hip - 7.8 ? 'leg' : 'torso';
    },
    heightOf: (region, p) => skinHeight(region, place[region](p)[1]),
    /** `normal` do vértice: se ele já passou para o outro lado, a imagem continua além da borda. */
    point(region, back, p, normal) {
      const [around, along] = place[region](p);
      const beyond = (normal[2] < 0) !== back && Math.abs(around) > 0.75;
      return skinPoint(region, back, beyond ? Math.sign(around) * 2 - around : around, along);
    },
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

/**
 * `whole`: o que esconde e faz sombra na peça; sem ele, só ela mesma.
 * `limbs` e `trunk` (o corpo sem os braços): ver weigh. `skin` e `loose`: só o corpo tem.
 */
async function buildPart(name, uniforms, box, layers, part, { limbs = {}, whole, trunk, skin, loose } = {}) {
  const around = whole && await sample(uniforms, whole, box);
  const levels = { high: { vertices: [], indices: [] }, low: { vertices: [], indices: [] } };
  for (const { id, as = id, triangles, bones } of layers) {
    const own = await sample(uniforms, { part, only: MATERIALS[id] }, box);
    const surface = extractSurface(own.field, own.size, box.min, box.cell);
    const hidden = surface.positions.map((p) => around && around.at(p) < -0.4);
    const seen = surface.triangles.filter((t) => !t.every((v) => hidden[v]));
    if (!seen.length) throw new Error(`${name}: ${id} saiu vazio`);
    // A sombra das dobras conta o que estiver mais perto: a própria peça ou o que há em volta.
    const shade = around ? { at: (p) => Math.min(own.at(p), around.at(p)) } : own;
    for (const [level, target] of [['high', triangles], ['low', triangles * LOW]]) {
      const mesh = simplify({ positions: surface.positions, triangles: seen }, target);
      append(levels[level], mesh, { own, shade, material: MATERIALS[as], bones, limbs, trunk, skin, loose, cell: box.cell });
    }
  }
  return { name, ...levels };
}

function append(level, { positions, triangles }, { own, shade, material, bones, limbs, trunk, skin, loose, cell }) {
  /** O que não depende da skin é igual para todos os triângulos em volta do vértice. */
  const shared = new Map();
  const vertexOf = (v) => {
    if (!shared.has(v)) {
      const p = positions[v];
      const slope = [0, 1, 2].map((i) => {
        const [a, b] = [[...p], [...p]];
        a[i] += cell;
        b[i] -= cell;
        return own.at(a) - own.at(b);
      });
      const size = Math.hypot(...slope) || 1;
      const normal = slope.map((s) => s / size);
      // A folga é do vértice, e não do pedaço da imagem: senão as costuras se abririam.
      const part = skin?.regionOf(p);
      const cloth = part ? { region: REGIONS[part], height: skin.heightOf(part, p), loose: looseness(part, p, normal, loose) } : { region: 0, height: 0, loose: 0 };
      shared.set(v, { p, normal, material, light: material === MATERIALS.FACE ? 0.5 + openness(p, normal, shade) / 2 : openness(p, normal, shade), ...cloth, ...weigh(p, bones, limbs, trunk) });
    }
    return shared.get(v);
  };
  const ids = new Map();
  for (const triangle of triangles) {
    const corners = triangle.map(vertexOf);
    let [region, back] = [null, false];
    if (skin) {
      const middle = [0, 1, 2].map((i) => corners.reduce((sum, { p }) => sum + p[i] / 3, 0));
      region = skin.regionOf(middle);
      back = corners.reduce((sum, { normal }) => sum + normal[2], 0) < 0;
    }
    triangle.forEach((v, i) => {
      // Na costura entre duas partes da imagem, o vértice existe uma vez em cada uma.
      const key = `${v} ${region} ${back}`;
      if (!ids.has(key)) {
        ids.set(key, level.vertices.length);
        const { p, normal } = corners[i];
        level.vertices.push({
          ...corners[i],
          uv: region ? skin.point(region, back, p, normal) : NO_CLOTH,
        });
      }
      level.indices.push(ids.get(key));
    });
  }
}

/** Quanto se anda para fora, a partir da pele, até chegar a um pano largo. */
function looseness(region, p, normal, { torso, leg }) {
  if (region === 'arm') return 0.9;
  const cloth = region === 'leg' ? leg : torso;
  const way = [normal[0], normal[1] * CLOTH_LIFT, normal[2]];
  let out = 0;
  while (out < LOOSE_MAX && cloth.at(p.map((v, i) => v + way[i] * out)) < 0) out += 0.1;
  return Math.max(0.5, out);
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
function weigh(p, bones, limbs, trunk) {
  if (bones.length === 1) return { a: boneIndex(bones[0]), b: boneIndex(bones[0]), weight: 1 };
  // Uma perna ou um braço nunca puxa a malha do outro lado do corpo.
  const other = p[0] < 0 ? 'L' : 'R';
  const outside = trunk ? trunk.at(p) : 0;
  // Abaixo da axila, a lateral do tronco não segue o braço, por mais perto que ele esteja.
  const flank = trunk && outside < 0.15 ? Math.min(1, Math.max(0, (limbs.upperArmL[0][1] - 2 - p[1]) / 3)) * 4 : 0;
  // E a mão, encostada na coxa, não segue a perna nem o quadril.
  const hand = outside > 0.25 && limbs.shinL && p[1] > limbs.shinL[0][1] + 1;
  const near = bones.filter((bone) => bone.at(-1) !== other && !(hand && /thigh|hip/.test(bone))).map((bone) => {
    const [from, to, radius] = limbs[bone];
    const d = to.map((v, i) => v - from[i]);
    const v = p.map((x, i) => x - from[i]);
    const t = Math.min(1, Math.max(0, (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)));
    return { bone, distance: Math.hypot(...v.map((x, i) => x - d[i] * t)) - radius + (/arm/i.test(bone) ? flank : 0) };
  }).sort((x, y) => x.distance - y.distance);
  if (near.length === 1) return { a: boneIndex(near[0].bone), b: boneIndex(near[0].bone), weight: 1 };
  const gap = Math.min(1, (near[1].distance - near[0].distance) / 2.5);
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
      vertices.forEach(({ p, normal, a, b, weight, light, material, region, height, loose, uv }, i) => {
        const at = i * VERTEX_BYTES;
        p.forEach((v, k) => data.writeInt16LE(Math.round(v * POSITION_SCALE), at + k * 2));
        data.writeUInt8(a, at + 6);
        data.writeUInt8(b, at + 7);
        normal.forEach((v, k) => data.writeInt8(Math.round(v * 127), at + 8 + k));
        data.writeUInt8(Math.round(weight * 255), at + 11);
        data.writeUInt8(Math.round(light * 255), at + 12);
        data.writeUInt8(material + region * 16, at + 13);
        data.writeUInt8(Math.round(height * 255), at + 14);
        data.writeUInt8(Math.round((loose / LOOSE_MAX) * 255), at + 15);
        uv.forEach((v, k) => data.writeUInt16LE(Math.round(v * 65535), at + 16 + k * 2));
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
      else if (Array.isArray(value)) gl[`uniform${value.length}f`](at(name), ...value);
      else if (typeof value === 'boolean' || ['uKind', 'uHair', 'uShoe'].includes(name)) gl.uniform1i(at(name), Number(value));
      else gl.uniform1f(at(name), value);
    }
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
