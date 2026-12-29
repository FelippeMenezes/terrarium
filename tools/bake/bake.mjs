// Fotografa os Reds 3D em public/characters. Só PCs sem placa de vídeo usam estas
// imagens; os outros usam os modelos de bake-models.mjs.
// Uso: npm run bake                 (todos)
//      npm run bake -- grumpy-bun   (só um)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import * as layout from '../../src/game/characters.ts';
import { BODIES, HAIRS, solve } from '../../src/game/poses.ts';
import { openBrowser, requireGpu } from './browser.mjs';

const here = (path) => new URL(path, import.meta.url);
const output = here('../../public/characters/');
const only = process.argv[2];

const read = (path) => readFile(here(path), 'utf8');
const renderer = await read('./renderer.js');
const shader = await read('./shader.glsl');

const browser = await openBrowser();
try {
  const page = await browser.newPage();
  await page.addScriptTag({
    type: 'module',
    content: `${renderer}\nObject.assign(window, { createRenderer });`,
  });
  await page.waitForFunction(() => 'createRenderer' in window);
  const gpu = await page.evaluate(([source, config]) => {
    window.renderer = window.createRenderer(source, config);
    return window.renderer.gpu;
  }, [shader, {
    frameWidth: layout.FRAME_WIDTH, frameHeight: layout.FRAME_HEIGHT, ground: layout.GROUND,
    pixels: layout.BAKED_RESOLUTION, columns: layout.SHEET_COLUMNS, frameCount: layout.FRAME_COUNT,
  }]);
  requireGpu(gpu);

  await mkdir(output, { recursive: true });
  const names = Object.keys(BODIES).flatMap((p) => Object.keys(HAIRS).map((h) => [p, h]));
  for (const [personality, hair] of names) {
    const name = `${personality}-${hair}`;
    if (only && only !== name) continue;
    const poses = Object.entries(layout.CLIPS).flatMap(([clip, { length }]) => (
      Array.from({ length }, (_, i) => {
        // Deitar de ladinho só tem os quadros que diferem de deitar de costas.
        const lie = layout.CLIPS.lie.length;
        const index = clip === 'lieSide' ? layout.SIDE_FROM + i : i;
        const pose = solve(clip, index / (clip === 'lieSide' ? lie : length), personality, hair);
        const lift = layout.isLying(clip) ? layout.lieLift(index / (lie - 1)) : 0;
        const raise = ([x, y, z]) => [x, y + lift, z];
        return {
          t: i / length, ...pose, joints: pose.joints.map(raise), uHeadPos: raise(pose.uHeadPos),
          // A sombra fica no chão do quadro, que ali já não é o colchão.
          shadow: pose.shadow && lift === 0,
        };
      })
    ));
    // Luz com leve compressão; máscara sem perda (qualidade 1), para as cores não vazarem.
    for (const [pass, suffix, quality] of [[0, 'shade', 0.9], [1, 'mask', 1]]) {
      const base64 = await page.evaluate(async ([p, n, q]) => {
        const blob = await window.renderer.sheet(p, n, q);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        return bytes.toBase64();
      }, [poses, pass, quality]);
      const data = Buffer.from(base64, 'base64');
      await writeFile(new URL(`${name}-${suffix}.webp`, output), data);
      console.log(`${name}-${suffix}.webp  ${Math.round(data.length / 1024)} kB`);
    }
  }
} finally {
  await browser.close();
}
