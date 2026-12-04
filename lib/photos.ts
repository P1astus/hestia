import { randomUUID } from "node:crypto";
import { HttpError, notFound } from "./errors";
import { redisClient } from "./store";

/**
 * Repair photos, stored apart from the main state so the state JSON stays small.
 * Redis on Vercel (30-day expiry), an in-memory map locally. The ticket keeps only ids.
 */
const PREFIX = "hestia:photo:";
const TTL_SECONDS = 30 * 24 * 60 * 60;
const MEMORY_LIMIT = 200;
const memory = new Map<string, string>();

const unavailable = () => new HttpError(503, {
  en: "Photos can't be saved right now. Please try again.",
  pl: "Nie można teraz zapisać zdjęć. Spróbuj ponownie.",
});

export async function savePhotos(dataUrls: string[]): Promise<string[]> {
  const redis = redisClient();
  const ids = dataUrls.map(() => `ph_${randomUUID()}`);
  if (!redis) {
    ids.forEach((id, i) => memory.set(id, dataUrls[i]));
    while (memory.size > MEMORY_LIMIT) memory.delete(memory.keys().next().value!);
    return ids;
  }
  await Promise.all(ids.map((id, i) => redis.set(PREFIX + id, dataUrls[i], { ex: TTL_SECONDS })))
    .catch(() => { throw unavailable(); });
  return ids;
}

/** Returns the stored image as bytes plus its content type. */
export async function readPhoto(id: string): Promise<{ type: string; bytes: Buffer }> {
  if (!/^ph_[0-9a-f-]{36}$/.test(id)) throw notFound({ en: "Photo not found", pl: "Nie znaleziono zdjęcia." });
  const redis = redisClient();
  const dataUrl = redis
    ? await redis.get<string>(PREFIX + id).catch(() => { throw unavailable(); })
    : memory.get(id);
  const match = dataUrl?.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!match) throw notFound({ en: "Photo not found", pl: "Nie znaleziono zdjęcia." });
  return { type: match[1], bytes: Buffer.from(match[2], "base64") };
}

/** Data URLs for ids, skipping any that are missing (for sending to the model). */
export async function photoDataUrls(ids: string[]): Promise<string[]> {
  const found = await Promise.all(ids.map((id) => readPhoto(id).then(
    ({ type, bytes }) => `data:${type};base64,${bytes.toString("base64")}`, () => null)));
  return found.filter((x): x is string => x !== null);
}
