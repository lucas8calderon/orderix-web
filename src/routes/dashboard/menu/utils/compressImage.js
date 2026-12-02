const DEFAULT_OPTIONS = {
  maxWidth: 800,
  maxHeight: 800,
  quality: 0.8,
  minQuality: 0.5,
  // Alvo do arquivo final. Enquanto as fotos ficarem no banco (base64), cada KB entra em todo
  // cardápio aberto; 90 KB mantém a foto nítida no celular e o cardápio leve.
  maxOutputBytes: 90 * 1024,
  maxFileBytes: 8 * 1024 * 1024,
};

function loadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    image.src = dataUrl;
  });
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader.readAsDataURL(file);
  });
}

/** Bytes reais de uma data URL base64 (sem o cabeçalho). */
export function dataUrlBytes(dataUrl) {
  const comma = typeof dataUrl === 'string' ? dataUrl.indexOf(',') : -1;
  if (comma < 0) return 0;
  const body = dataUrl.length - comma - 1;
  const padding = dataUrl.endsWith('==') ? 2 : dataUrl.endsWith('=') ? 1 : 0;
  return Math.floor((body * 3) / 4) - padding;
}

/** WebP quando o navegador gera (quase todos); senão JPEG. */
function outputType(canvas) {
  try {
    return canvas.toDataURL('image/webp', 0.5).startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
  } catch (e) {
    return 'image/jpeg';
  }
}

function draw(image, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);
  return canvas;
}

/**
 * Redimensiona e comprime a foto no navegador antes de enviar: até 800 px, WebP (ou JPEG),
 * baixando a qualidade e depois o tamanho até caber em ~90 KB.
 */
export async function fileToCompressedDataUrl(file, options = {}) {
  const {
    maxWidth, maxHeight, quality, minQuality, maxOutputBytes, maxFileBytes,
  } = { ...DEFAULT_OPTIONS, ...options };

  if (!file) {
    throw new Error('Selecione uma imagem.');
  }
  if (!file.type?.startsWith('image/')) {
    throw new Error('O arquivo precisa ser uma imagem.');
  }
  if (file.size > maxFileBytes) {
    throw new Error('A imagem é grande demais. Escolha um arquivo de até 8 MB.');
  }

  const originalDataUrl = await readFileAsDataUrl(file);
  const image = await loadImage(originalDataUrl);
  let scale = Math.min(1, maxWidth / image.width, maxHeight / image.height);
  let best = null;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = draw(image, width, height);
    if (!canvas) return best || originalDataUrl;
    const type = outputType(canvas);
    for (let q = quality; q >= minQuality - 0.001; q -= 0.1) {
      const candidate = canvas.toDataURL(type, q);
      if (!best || dataUrlBytes(candidate) < dataUrlBytes(best)) best = candidate;
      if (dataUrlBytes(candidate) <= maxOutputBytes) return candidate;
    }
    scale *= 0.8;
  }
  return best;
}
