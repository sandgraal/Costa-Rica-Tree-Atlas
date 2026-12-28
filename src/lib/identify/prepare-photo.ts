import { MAX_UPLOAD_BYTES } from "./types";

/** Pl@ntNet scales the shorter side down to this, so more pixels are wasted. */
const SHORT_SIDE = 1280;
const LONG_SIDE = 2560;
const QUALITIES = [0.9, 0.75, 0.6];

export function targetSize(width: number, height: number) {
  const scale = Math.min(
    1,
    SHORT_SIDE / Math.min(width, height),
    LONG_SIDE / Math.max(width, height)
  );
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Redraw a photo as a smaller JPEG in the browser.
 *
 * Phone photos exceed the upload limit, and they carry the GPS position they
 * were taken at. Redrawing fixes both: a canvas keeps pixels, not metadata.
 * Throws when the browser cannot read the file as an image.
 */
export async function preparePhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });

  try {
    const { width, height } = targetSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is not available");
    // JPEG has no transparency; without this, clear areas turn black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);

    for (const quality of QUALITIES) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality)
      );
      if (blob && blob.size <= MAX_UPLOAD_BYTES) return blob;
    }
    throw new Error("Photo could not be reduced to the upload limit");
  } finally {
    bitmap.close();
  }
}
