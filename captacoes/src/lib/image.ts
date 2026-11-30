"use client";

import imageCompression from "browser-image-compression";

/**
 * Processa uma foto NO CLIENTE antes do upload (RF11 / RNF03).
 * Gera duas versões em WebP: a grande (detalhe) e o thumbnail (board).
 * Mantém o servidor leve, sem `sharp`, sem cota de Image Transformation.
 */
export interface ProcessedImage {
  full: File; // ~1600px
  thumb: File; // ~400px
}

const FULL = { maxWidthOrHeight: 1600, initialQuality: 0.8 };
const THUMB = { maxWidthOrHeight: 400, initialQuality: 0.7 };

export async function processImage(file: File): Promise<ProcessedImage> {
  const base = { useWebWorker: true, fileType: "image/webp" as const };
  const [full, thumb] = await Promise.all([
    imageCompression(file, { ...base, ...FULL }),
    imageCompression(file, { ...base, ...THUMB }),
  ]);

  const name = file.name.replace(/\.[^.]+$/, "");
  return {
    full: new File([full], `${name}.webp`, { type: "image/webp" }),
    thumb: new File([thumb], `${name}-thumb.webp`, { type: "image/webp" }),
  };
}

/**
 * Reduz um print para mandar à IA. 1568px no lado maior é o que o modelo usa
 * de fato (acima disso ele mesmo reduz), então não se perde leitura — e seis
 * prints cabem folgados no limite de 4,5 MB por requisição da Vercel.
 */
export async function prepararPrint(file: File): Promise<File> {
  const reduzido = await imageCompression(file, {
    maxWidthOrHeight: 1568,
    initialQuality: 0.85,
    fileType: "image/jpeg",
    useWebWorker: true,
  });
  const name = file.name.replace(/\.[^.]+$/, "") || "print";
  return new File([reduzido], `${name}.jpg`, { type: "image/jpeg" });
}
