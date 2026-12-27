import "server-only";
import sharp from "sharp";

// A phone photo as a small JPEG in base64, turned upright and without its
// location. null: there was none. "bad": not a picture that can be read.
export async function taskPhoto(file: FormDataEntryValue | null): Promise<string | null | "bad"> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (file.size > 8_000_000) return "bad";
  try {
    const bytes = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000 }).rotate().resize(1200, 1200, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#fff" }).jpeg({ quality: 68 }).toBuffer();
    const text = bytes.toString("base64");
    return text.length <= 700_000 ? text : "bad";
  } catch {
    return "bad";
  }
}
