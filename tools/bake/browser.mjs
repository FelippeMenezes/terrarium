import { chromium } from 'playwright-core';

/** Abre um Chrome sem janela que usa a placa de vídeo. Por CPU, levaria horas. */
export const openBrowser = () =>
  chromium.launch({
    channel: 'chrome',
    args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'],
    ignoreDefaultArgs: ['--enable-unsafe-swiftshader'],
  });

export function requireGpu(gpu) {
  if (/swiftshader|llvmpipe/i.test(gpu)) throw new Error(`Placa de vídeo não encontrada: ${gpu}`);
  console.log(`Placa de vídeo: ${gpu}`);
}
