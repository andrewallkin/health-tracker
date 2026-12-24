import { useRef, useState, type RefObject } from "react";
import { uploadMealPhoto } from "../../../lib/api";
import { prepareMealPhotoBlob, withTimeout } from "../../../lib/mealPhoto";
import { MealPhotoView } from "./MealPhotoView";

interface MealPhotoPickerProps {
  label?: string;
  imageUrl?: string;
  onChange: (imageUrl: string | undefined) => void;
}

const UPLOAD_TIMEOUT_MS = 30_000;
const PROCESS_TIMEOUT_MS = 60_000;

export function MealPhotoPicker({
  label = "Photo (optional)",
  imageUrl,
  onChange,
}: MealPhotoPickerProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const inFlightRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const resetFileInputs = () => {
    resetInput(cameraInputRef);
    resetInput(uploadInputRef);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file || inFlightRef.current) return;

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
      onChange(path);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add photo.");
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
      resetFileInputs();
    }
  };

  const openCamera = () => {
    resetInput(cameraInputRef);
    cameraInputRef.current?.click();
  };

  const openUpload = () => {
    resetInput(uploadInputRef);
    uploadInputRef.current?.click();
  };

  const handleRemove = () => {
    onChange(undefined);
    resetFileInputs();
  };

  return (
    <section>
      <h2 className="whoop-eyebrow mb-3">{label}</h2>

      {imageUrl ? (
        <div className="relative">
          <MealPhotoView src={imageUrl} alt="Meal preview" />
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/60 backdrop-blur-sm">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-white">
                Uploading photo…
              </p>
            </div>
          )}
          <div className="absolute top-3 right-3 z-10 flex gap-2">
            <button
              type="button"
              disabled={isLoading}
              onClick={openUpload}
              className="rounded-md border border-border-strong bg-black/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-white transition hover:bg-black disabled:opacity-50"
            >
              Change
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={handleRemove}
              className="rounded-md border border-border-strong bg-black/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-white transition hover:bg-black disabled:opacity-50"
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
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

      {!imageUrl && isLoading && <p className="mt-2 text-xs text-[#8e96a3]">Uploading photo…</p>}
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
