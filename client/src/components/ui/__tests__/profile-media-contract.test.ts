import { describe, expect, it } from "vitest";
import {
  deriveLegacyProfileFields,
  mergeLegacyMedia,
  validateProfileMedia,
} from "@shared/profile-media";

describe("profile media contract", () => {
  it("requires first media item to be an image", () => {
    const media = mergeLegacyMedia(
      [{ url: "https://example.com/swing.mp4", type: "video", order: 0 }],
      null,
      null,
    );

    const result = validateProfileMedia(media);
    expect(result.ok).toBe(false);
  });

  it("keeps backward compatibility with legacy photo arrays", () => {
    const media = mergeLegacyMedia(
      null,
      ["https://example.com/one.jpg", "https://example.com/two.jpg"],
      null,
    );
    const derived = deriveLegacyProfileFields(media);

    expect(media).toHaveLength(2);
    expect(derived.profilePicture).toBe("https://example.com/one.jpg");
    expect(derived.profilePhotos).toEqual([
      "https://example.com/one.jpg",
      "https://example.com/two.jpg",
    ]);
  });
});
