export interface AvatarCropArea {
  sx: number;
  sy: number;
  size: number;
}

export const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const AVATAR_ACCEPT_ATTR = ALLOWED_AVATAR_TYPES.join(',');

/**
 * Valida se o arquivo selecionado é uma imagem suportada.
 */
export function validateAvatarFile(file: File): void {
  if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
    throw new Error('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
  }
}

/**
 * Recorta a área selecionada de um elemento de imagem para um quadrado JPEG
 * pronto para envio seguro via JSON para a API.
 */
export function cropImageToDataUrl(
  image: HTMLImageElement,
  crop: AvatarCropArea,
  outputSize = 256,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = outputSize;
  canvas.height = outputSize;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Navegador sem suporte para processamento de imagem.');
  }

  // Evita fundo preto ao converter PNGs transparentes para JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outputSize, outputSize);

  const natW = image.naturalWidth || image.width;
  const natH = image.naturalHeight || image.height;

  const maxSide = Math.min(natW, natH);
  const clampedSize = Math.max(1, Math.min(crop.size, maxSide));
  const clampedSx = Math.max(0, Math.min(crop.sx, natW - clampedSize));
  const clampedSy = Math.max(0, Math.min(crop.sy, natH - clampedSize));

  ctx.drawImage(
    image,
    clampedSx,
    clampedSy,
    clampedSize,
    clampedSize,
    0,
    0,
    outputSize,
    outputSize,
  );

  return canvas.toDataURL('image/jpeg', 0.85);
}

/**
 * Redimensiona uma imagem selecionada pelo usuário para um quadrado JPEG (256x256)
 * pronto para envio seguro via JSON para a API.
 */
export async function resizeImageToDataUrl(file: File, maxSize = 256): Promise<string> {
  validateAvatarFile(file);

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
      el.src = objectUrl;
    });

    const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = ((img.naturalWidth || img.width) - side) / 2;
    const sy = ((img.naturalHeight || img.height) - side) / 2;

    return cropImageToDataUrl(img, { sx, sy, size: side }, maxSize);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
