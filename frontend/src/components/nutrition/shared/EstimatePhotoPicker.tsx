import { useRef, useState, type RefObject } from "react";
import { uploadMealPhoto } from "../../../lib/api";
import { MAX_ESTIMATE_PHOTOS } from "../../../lib/foodEstimate";
import { prepareMealPhotoBlob, withTimeout } from "../../../lib/mealPhoto";
import { MealPhotoView } from "./MealPhotoView";

export interface EstimatePhotoItem {
  path: string;
  displayUrl: string;
}

interface EstimatePhotoPickerProps {
  photos: EstimatePhotoItem[];
  onChange: (photos: EstimatePhotoItem[]) => void;
}

const UPLOAD_TIMEOUT_MS = 30_000;
const PROCESS_TIMEOUT_MS = 60_000;

export function EstimatePhotoPicker({ photos, onChange }: EstimatePhotoPickerProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const inFlightRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const atLimit = photos.length >= MAX_ESTIMATE_PHOTOS;

  const resetFileInputs = () => {
    resetInput(cameraInputRef);
    resetInput(uploadInputRef);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file || inFlightRef.current || atLimit) return;

    inFlightRef.current = true;
    setIsLoading(true);
    setError(null);
    try {
      const blob = await withTimeout(
        prepareMealPhotoBlob(file),
        PROCESS_TIMEOUT_MS,
        "Photo processing timed out. Try again or choose a different image.",
      );
      const { path } = await withTimeout(
        uploadMealPhoto(blob, file.name.replace(/\.[^.]+$/, ".jpg")),
        UPLOAD_TIMEOUT_MS,
        "Upload timed out. Check your connection and try again.",
      );
      onChange([...photos, { path, displayUrl: path }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add photo.");
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
      resetFileInputs();
    }
  };

  const removePhoto = (index: number) => {
    onChange(photos.filter((_, i) => i !== index));
  };

  const openCamera = () => {
    if (atLimit) return;
    resetInput(cameraInputRef);
    cameraInputRef.current?.click();
  };

  const openUpload = () => {
    if (atLimit) return;
    resetInput(uploadInputRef);
    uploadInputRef.current?.click();
  };

  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="whoop-eyebrow">Photos (optional)</h2>
        <span className="text-xs font-bold tabular-nums text-[#6b7380]">
          {photos.length}/{MAX_ESTIMATE_PHOTOS}
        </span>
      </div>

      {photos.length > 0 && (
        <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((photo, index) => (
            <div key={`${photo.path}-${index}`} className="relative">
              <MealPhotoView src={photo.displayUrl} alt={`Estimate photo ${index + 1}`} />
              <button
                type="button"
                disabled={isLoading}
                onClick={() => removePhoto(index)}
                className="absolute top-2 right-2 rounded-md border border-border-strong bg-black/80 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-white transition hover:bg-black disabled:opacity-50"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {!atLimit && (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={isLoading}
            onClick={openCamera}
            className="flex flex-col items-center gap-2 rounded-lg border border-border-strong bg-surface-raised px-3 py-5 text-xs font-bold uppercase tracking-[0.12em] text-[#d5dae2] transition hover:border-whoop-teal/50 hover:text-white disabled:opacity-50"
          >
            <CameraIcon />
            Take photo
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={openUpload}
            className="flex flex-col items-center gap-2 rounded-lg border border-border-strong bg-surface-raised px-3 py-5 text-xs font-bold uppercase tracking-[0.12em] text-[#d5dae2] transition hover:border-whoop-teal/50 hover:text-white disabled:opacity-50"
          >
            <UploadIcon />
            Upload photo
          </button>
        </div>
      )}

      {isLoading && <p className="mt-2 text-xs text-[#8e96a3]">Uploading photo…</p>}
      {error && <p className="mt-2 text-xs text-[#ff4d67]">{error}</p>}

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*,.heic,.heif"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
        }}
      />
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*,.heic,.heif"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
        }}
      />
    </section>
  );
}

function resetInput(ref: RefObject<HTMLInputElement | null>) {
  if (ref.current) ref.current.value = "";
}

function CameraIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 3v12M7 8l5-5 5 5M5 21h14" />
    </svg>
  );
}
