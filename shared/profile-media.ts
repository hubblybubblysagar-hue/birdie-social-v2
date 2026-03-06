import { z } from "zod";

export const PROFILE_MEDIA_MAX_ITEMS = 6;
export const PROFILE_VIDEO_MAX_DURATION_SEC = 30;
export const PROFILE_IMAGE_MAX_SIZE_BYTES = 8 * 1024 * 1024;
export const PROFILE_VIDEO_MAX_SIZE_BYTES = 30 * 1024 * 1024;

export const profileMediaTypeSchema = z.enum(["image", "video"]);
export type ProfileMediaType = z.infer<typeof profileMediaTypeSchema>;

export const profileMediaItemSchema = z.object({
  url: z.string().min(1),
  type: profileMediaTypeSchema,
  posterUrl: z.string().min(1).optional().nullable(),
  durationSec: z.number().positive().max(5 * 60).optional().nullable(),
  order: z.number().int().nonnegative(),
});

export const profileMediaArraySchema = z.array(profileMediaItemSchema).max(PROFILE_MEDIA_MAX_ITEMS);
export type ProfileMediaItem = z.infer<typeof profileMediaItemSchema>;

function isLikelyVideoUrl(url: string): boolean {
  return /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(url);
}

function isLikelyImageUrl(url: string): boolean {
  return /\.(jpg|jpeg|png|webp|gif|heic|heif)(\?|#|$)/i.test(url);
}

function mediaTypeFromUrl(url: string): ProfileMediaType {
  const normalized = url.trim().toLowerCase();
  if (normalized.startsWith("data:image/")) return "image";
  if (normalized.startsWith("data:video/")) return "video";
  if (isLikelyVideoUrl(normalized)) return "video";
  if (isLikelyImageUrl(normalized)) return "image";
  return "image";
}

export function normalizeProfileMedia(value: unknown): ProfileMediaItem[] {
  if (!Array.isArray(value)) return [];

  const normalized: ProfileMediaItem[] = [];
  for (const entry of value) {
    if (typeof entry === "string") {
      const url = entry.trim();
      if (!url) continue;
      normalized.push({
        url,
        type: mediaTypeFromUrl(url),
        order: normalized.length,
      });
      continue;
    }

    const parsed = profileMediaItemSchema.safeParse(entry);
    if (parsed.success) {
      normalized.push({
        ...parsed.data,
        order: normalized.length,
      });
    }
  }

  return normalized.slice(0, PROFILE_MEDIA_MAX_ITEMS);
}

export function mergeLegacyMedia(
  profileMedia: unknown,
  profilePhotos: unknown,
  profilePicture: unknown,
): ProfileMediaItem[] {
  const structured = normalizeProfileMedia(profileMedia);
  if (structured.length > 0) return structured;

  const fromPhotos = normalizeProfileMedia(profilePhotos);
  if (fromPhotos.length > 0) return fromPhotos;

  if (typeof profilePicture === "string" && profilePicture.trim().length > 0) {
    return [
      {
        url: profilePicture.trim(),
        type: mediaTypeFromUrl(profilePicture.trim()),
        order: 0,
      },
    ];
  }

  return [];
}

export function validateProfileMedia(media: ProfileMediaItem[]): { ok: true } | { ok: false; message: string } {
  if (media.length === 0) return { ok: true };
  if (media[0].type !== "image") {
    return { ok: false, message: "The first profile media item must be an image." };
  }
  return { ok: true };
}

export function deriveLegacyProfileFields(media: ProfileMediaItem[]): {
  profilePicture: string | null;
  profilePhotos: string[];
} {
  const safeMedia = normalizeProfileMedia(media);
  const profilePicture = safeMedia.length > 0 ? safeMedia[0].url : null;
  return {
    profilePicture,
    profilePhotos: safeMedia.map((item) => item.url),
  };
}
