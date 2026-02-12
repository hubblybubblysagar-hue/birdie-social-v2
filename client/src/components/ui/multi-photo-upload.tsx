import { useRef, useState, useEffect } from "react";
import { Camera, X, Plus } from "lucide-react";

interface MultiPhotoUploadProps {
  initialImages?: string[];
  onImagesChange: (base64Images: string[]) => void;
  maxPhotos?: number;
}

export function MultiPhotoUpload({ 
  initialImages = [], 
  onImagesChange,
  maxPhotos = 6 
}: MultiPhotoUploadProps) {
  const [photos, setPhotos] = useState<string[]>(initialImages);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const prevInitialImagesRef = useRef<string[]>([]);

  // Sync with initialImages when they change (e.g., after async data load)
  useEffect(() => {
    // Check if initialImages actually changed (not just a new array reference)
    const prevImages = prevInitialImagesRef.current;
    const imagesChanged = initialImages.length !== prevImages.length ||
      initialImages.some((img, i) => img !== prevImages[i]);
    
    if (imagesChanged && initialImages.length > 0) {
      setPhotos(initialImages);
    }
    
    prevInitialImagesRef.current = initialImages;
  }, [initialImages]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      const remainingSlots = maxPhotos - photos.length;
      const filesToProcess = files.slice(0, remainingSlots);

      // Warn about large files
      const largeFiles = files.filter(file => file.size > 5 * 1024 * 1024); // 5MB
      if (largeFiles.length > 0) {
        console.warn(`Large files detected (${largeFiles.length} files > 5MB). These will be compressed.`);
      }

      const processors = filesToProcess.map(file => {
        return new Promise<string>((resolve) => {
          // Compress image before converting to base64
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          const img = new Image();

          img.onload = () => {
            // Calculate new dimensions (max 800px on longest side for better compression)
            const maxDimension = 800;
            let { width, height } = img;

            if (width > height) {
              if (width > maxDimension) {
                height = (height * maxDimension) / width;
                width = maxDimension;
              }
            } else {
              if (height > maxDimension) {
                width = (width * maxDimension) / height;
                height = maxDimension;
              }
            }

            canvas.width = width;
            canvas.height = height;

            // Draw and compress with higher JPEG quality for better balance
            ctx?.drawImage(img, 0, 0, width, height);

            // Convert to base64 with quality compression (0.7 for smaller size)
            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.7);
            resolve(compressedBase64);
          };

          img.onerror = () => {
            // Fallback: use original file as base64 without compression
            const reader = new FileReader();
            reader.onload = (e) => {
              resolve(e.target?.result as string);
            };
            reader.readAsDataURL(file);
          };

          img.src = URL.createObjectURL(file);
        });
      });

      Promise.all(processors).then((base64Images) => {
        const newPhotos = [...photos, ...base64Images];
        setPhotos(newPhotos);
        onImagesChange(newPhotos);
      });
    }
  };

  const handleAddPhotoClick = () => {
    fileInputRef.current?.click();
  };

  const handleRemovePhoto = (index: number) => {
    const newPhotos = photos.filter((_, i) => i !== index);
    setPhotos(newPhotos);
    onImagesChange(newPhotos);
  };

  return (
    <div className="mb-6">
      <div className="text-center mb-3">
        <h3 className="text-sm font-semibold text-gray-700 mb-1">Profile Photos</h3>
        <p className="text-xs text-gray-500">
          Add up to {maxPhotos} photos. First photo will be your main profile picture.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {/* Existing photos */}
        {photos.map((photo, index) => (
          <div key={index} className="relative aspect-[3/4] rounded-lg overflow-hidden bg-gray-100 border-2 border-gray-200">
            <img 
              src={photo} 
              alt={`Profile ${index + 1}`} 
              className="w-full h-full object-cover"
            />
            {/* First photo badge */}
            {index === 0 && (
              <div className="absolute top-2 left-2 bg-primary text-white text-xs px-2 py-0.5 rounded-full font-medium">
                Main
              </div>
            )}
            {/* Remove button */}
            <button
              type="button"
              onClick={() => handleRemovePhoto(index)}
              className="absolute top-2 right-2 bg-black/60 hover:bg-black/80 text-white w-6 h-6 rounded-full flex items-center justify-center transition-colors"
              aria-label={`Remove photo ${index + 1}`}
            >
              <X className="h-4 w-4" />
            </button>
            {/* Order indicator */}
            <div className="absolute bottom-2 left-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded-full">
              {index + 1}
            </div>
          </div>
        ))}

        {/* Add photo button */}
        {photos.length < maxPhotos && (
          <button
            type="button"
            onClick={handleAddPhotoClick}
            className="aspect-[3/4] rounded-lg border-2 border-dashed border-gray-300 hover:border-primary bg-gray-50 hover:bg-gray-100 flex flex-col items-center justify-center transition-colors group"
            aria-label="Add photo"
          >
            <div className="w-10 h-10 rounded-full bg-gray-200 group-hover:bg-primary/10 flex items-center justify-center mb-2 transition-colors">
              <Plus className="h-5 w-5 text-gray-400 group-hover:text-primary transition-colors" />
            </div>
            <span className="text-xs text-gray-500 group-hover:text-primary transition-colors">
              Add Photo
            </span>
          </button>
        )}

        {/* Empty slots (for visual consistency) */}
        {Array.from({ length: Math.max(0, Math.min(2, maxPhotos - photos.length - 1)) }).map((_, index) => (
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
        accept="image/*"
        multiple
        onChange={handleFileChange}
      />

      {photos.length > 0 && (
        <div className="mt-3 text-center">
          <p className="text-xs text-gray-500">
            {photos.length} of {maxPhotos} photos • Drag to reorder (coming soon)
          </p>
        </div>
      )}
    </div>
  );
}

