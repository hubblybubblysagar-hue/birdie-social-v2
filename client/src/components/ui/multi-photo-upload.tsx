import { useRef, useState, useEffect } from "react";
import { X, Plus, Video } from "lucide-react";
import {
  PROFILE_IMAGE_MAX_SIZE_BYTES,
  PROFILE_VIDEO_MAX_DURATION_SEC,
  PROFILE_VIDEO_MAX_SIZE_BYTES,
  type ProfileMediaItem,
} from "@shared/profile-media";
import { profileMediaBucket, supabase } from "@/lib/supabase";

interface MultiPhotoUploadProps {
  initialMedia?: ProfileMediaItem[];
  onMediaChange: (media: ProfileMediaItem[]) => void;
  maxPhotos?: number;
}

const SUPPORTED_IMAGE_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const SUPPORTED_VIDEO_TYPES = new Set(["video/mp4", "video/quicktime", "video/webm"]);

function getFileKind(file: File): "image" | "video" | null {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  return null;
}

function generateStoragePath(file: File): string {
  const extension = file.name.split(".").pop()?.toLowerCase() || "bin";
  const uuid =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `profiles/${new Date().toISOString().slice(0, 10)}/${uuid}.${extension}`;
}

async function getVideoDurationSec(file: File): Promise<number> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const duration = await new Promise<number>((resolve, reject) => {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => resolve(Number(video.duration) || 0);
      video.onerror = () => reject(new Error("Could not read video metadata."));
      video.src = objectUrl;
    });
    return duration;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function MultiPhotoUpload({
  initialMedia = [],
  onMediaChange,
  maxPhotos = 6,
}: MultiPhotoUploadProps) {
  const [media, setMedia] = useState<ProfileMediaItem[]>(initialMedia);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const prevInitialMediaRef = useRef<ProfileMediaItem[]>([]);

  useEffect(() => {
    const prevMedia = prevInitialMediaRef.current;
    const mediaChanged = initialMedia.length !== prevMedia.length
      || initialMedia.some((item, index) => {
        const prev = prevMedia[index];
        return !prev || prev.url !== item.url || prev.type !== item.type || prev.order !== item.order;
      });

    if (mediaChanged) {
      setMedia(initialMedia);
    }
    prevInitialMediaRef.current = initialMedia;
  }, [initialMedia]);

  const uploadFile = async (file: File, order: number): Promise<ProfileMediaItem> => {
    if (!supabase) {
      throw new Error("Media upload is unavailable until Supabase is configured.");
    }

    const kind = getFileKind(file);
    if (!kind) throw new Error(`${file.name}: unsupported file type.`);

    if (kind === "image" && !SUPPORTED_IMAGE_TYPES.has(file.type.toLowerCase())) {
      throw new Error(`${file.name}: image type is not supported.`);
    }
    if (kind === "video" && !SUPPORTED_VIDEO_TYPES.has(file.type.toLowerCase())) {
      throw new Error(`${file.name}: video type is not supported.`);
    }
    if (kind === "image" && file.size > PROFILE_IMAGE_MAX_SIZE_BYTES) {
      throw new Error(`${file.name}: image is too large (max 8MB).`);
    }
    if (kind === "video" && file.size > PROFILE_VIDEO_MAX_SIZE_BYTES) {
      throw new Error(`${file.name}: video is too large (max 30MB).`);
    }

    let durationSec: number | undefined;
    if (kind === "video") {
      durationSec = await getVideoDurationSec(file);
      if (durationSec > PROFILE_VIDEO_MAX_DURATION_SEC) {
        throw new Error(`${file.name}: video must be ${PROFILE_VIDEO_MAX_DURATION_SEC} seconds or shorter.`);
      }
    }

    const path = generateStoragePath(file);
    const { error: uploadError } = await supabase.storage
      .from(profileMediaBucket)
      .upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type,
      });

    if (uploadError) {
      throw new Error(`${file.name}: ${uploadError.message}`);
    }

    const { data: publicUrlData } = supabase.storage.from(profileMediaBucket).getPublicUrl(path);
    return {
      url: publicUrlData.publicUrl,
      type: kind,
      order,
      ...(durationSec ? { durationSec } : {}),
    };
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const filesInput = e.target.files;
    if (!filesInput) return;

    const files = Array.from(filesInput);
    const remainingSlots = maxPhotos - media.length;
    const filesToProcess = files.slice(0, remainingSlots);

    if (media.length === 0 && filesToProcess.length > 0) {
      const firstKind = getFileKind(filesToProcess[0]);
      if (firstKind !== "image") {
        setErrorMessage("Your first profile media must be a photo.");
        e.target.value = "";
        return;
      }
    }

    const run = async () => {
      setIsUploading(true);
      setErrorMessage("");
      try {
        const uploadedItems: ProfileMediaItem[] = [];
        for (const file of filesToProcess) {
          const nextOrder = media.length + uploadedItems.length;
          const uploaded = await uploadFile(file, nextOrder);
          uploadedItems.push(uploaded);
        }

        const updatedMedia = [...media, ...uploadedItems].map((item, index) => ({ ...item, order: index }));
        setMedia(updatedMedia);
        onMediaChange(updatedMedia);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to upload profile media.";
        setErrorMessage(message);
      } finally {
        setIsUploading(false);
        e.target.value = "";
      }
    };

    void run();
  };

  const handleAddPhotoClick = () => {
    fileInputRef.current?.click();
  };

  const handleRemoveMedia = (index: number) => {
    if (index === 0 && media.length > 1 && media[1].type !== "image") {
      setErrorMessage("First media must stay an image. Add another image before removing the main photo.");
      return;
    }

    const updatedMedia = media
      .filter((_, currentIndex) => currentIndex !== index)
      .map((item, newIndex) => ({ ...item, order: newIndex }));
    setMedia(updatedMedia);
    setErrorMessage("");
    onMediaChange(updatedMedia);
  };

  return (
    <div className="mb-6">
      <div className="text-center mb-3">
        <h3 className="text-sm font-semibold text-gray-700 mb-1">Profile Media</h3>
        <p className="text-xs text-gray-500">
          Add up to {maxPhotos} items. The first item must be a photo and becomes your main profile picture.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {media.map((item, index) => (
          <div key={index} className="relative aspect-[3/4] rounded-lg overflow-hidden bg-gray-100 border-2 border-gray-200">
            {item.type === "video" ? (
              <video
                src={item.url}
                className="w-full h-full object-cover"
                muted
                playsInline
                preload="metadata"
              />
            ) : (
              <img
                src={item.url}
                alt={`Profile ${index + 1}`}
                className="w-full h-full object-cover"
              />
            )}
            {index === 0 && (
              <div className="absolute top-2 left-2 bg-primary text-white text-xs px-2 py-0.5 rounded-full font-medium">
                Main
              </div>
            )}
            {item.type === "video" && (
              <div className="absolute top-2 left-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1">
                <Video className="h-3 w-3" />
                Video
              </div>
            )}
            <button
              type="button"
              onClick={() => handleRemoveMedia(index)}
              className="absolute top-2 right-2 bg-black/60 hover:bg-black/80 text-white w-6 h-6 rounded-full flex items-center justify-center transition-colors"
              aria-label={`Remove media ${index + 1}`}
            >
              <X className="h-4 w-4" />
            </button>
            <div className="absolute bottom-2 left-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded-full">
              {index + 1}
            </div>
          </div>
        ))}

        {media.length < maxPhotos && (
          <button
            type="button"
            onClick={handleAddPhotoClick}
            disabled={isUploading}
            className="aspect-[3/4] rounded-lg border-2 border-dashed border-gray-300 hover:border-primary bg-gray-50 hover:bg-gray-100 flex flex-col items-center justify-center transition-colors group disabled:opacity-60"
            aria-label="Add media"
          >
            <div className="w-10 h-10 rounded-full bg-gray-200 group-hover:bg-primary/10 flex items-center justify-center mb-2 transition-colors">
              <Plus className="h-5 w-5 text-gray-400 group-hover:text-primary transition-colors" />
            </div>
            <span className="text-xs text-gray-500 group-hover:text-primary transition-colors">
              {isUploading ? "Uploading..." : "Add Media"}
            </span>
          </button>
        )}

        {Array.from({ length: Math.max(0, Math.min(2, maxPhotos - media.length - 1)) }).map((_, index) => (
          <div
            key={`empty-${index}`}
            className="aspect-[3/4] rounded-lg border-2 border-dashed border-gray-200 bg-gray-50"
          />
        ))}
      </div>

      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/jpeg,image/jpg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
        multiple
        onChange={handleFileChange}
      />

      {errorMessage && (
        <div className="mt-3 text-center">
          <p className="text-xs text-red-600">{errorMessage}</p>
        </div>
      )}

      {media.length > 0 && (
        <div className="mt-3 text-center">
          <p className="text-xs text-gray-500">
            {media.length} of {maxPhotos} items
          </p>
        </div>
      )}

      <div className="mt-2 text-center">
        <p className="text-[11px] text-gray-500">
          Videos up to {PROFILE_VIDEO_MAX_DURATION_SEC}s and 30MB. Tap card video later to unmute.
        </p>
      </div>
    </div>
  );
}

