// Arquivos de arte, sempre baixados do próprio site: nada vem de outro endereço.

/** Baixa uma imagem e espera ela estar pronta para o uso. `url`: a partir da pasta do jogo. */
export async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = import.meta.env.BASE_URL + url;
  await image.decode();
  return image;
}

/** Baixa um arquivo de números, como os modelos 3D. */
export async function loadBinary(url: string): Promise<ArrayBuffer> {
  const response = await fetch(import.meta.env.BASE_URL + url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.arrayBuffer();
}
