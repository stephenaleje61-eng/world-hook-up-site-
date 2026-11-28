import React, { useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { uploadImageToImageKit } from '../lib/imagekit';

interface ImageUploaderProps {
  label?: string;
  folder?: string;
  authMode?: 'admin' | 'visitor';
  currentUrl?: string;
  onUploaded: (url: string) => void;
  allowCamera?: boolean;
  compact?: boolean;
  iconOnly?: boolean;
}

export function ImageUploader({
  label = 'Upload Picture',
  folder = '/world-hookup-fun-chat',
  authMode = 'admin',
  currentUrl,
  onUploaded,
  allowCamera = true,
  compact = false,
  iconOnly = false,
}: ImageUploaderProps) {
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setProgress(0);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const result = await uploadImageToImageKit({
        file,
        folder,
        authMode,
        onProgress: setProgress,
      });
      onUploaded(result.url);
      if (!iconOnly) setStatusMessage('Picture uploaded successfully.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Upload failed, try again.');
    } finally {
      setUploading(false);
    }
  };

  if (iconOnly) {
    return (
      <div className="relative flex items-center">
        <button
          type="button"
          disabled={uploading}
          onClick={() => galleryRef.current?.click()}
          title={errorMessage || label}
          aria-label={label}
          className="p-2.5 rounded-xl bg-[#271F36] hover:bg-[#322845] border border-white/10 text-[#B9B0C5] hover:text-white transition-colors disabled:opacity-50 min-h-[42px] min-w-[42px] flex items-center justify-center"
        >
          {uploading ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#FF3D8D]" />
          ) : (
            <ImagePlus className="w-4 h-4 text-[#FF3D8D]" />
          )}
        </button>
        <input
          ref={galleryRef}
          type="file"
          accept="image/jpeg,image/jpg,image/png,image/webp"
          className="hidden"
          onChange={handleFileChange}
        />
        {errorMessage && (
          <div className="absolute bottom-full left-0 mb-2 w-60 p-2 rounded-lg bg-[#100D16] border border-rose-500/40 text-[11px] text-rose-300 z-20">
            {errorMessage}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {currentUrl && !compact && (
          <img
            src={currentUrl}
            alt="Uploaded preview"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-xl object-cover border border-white/15 shrink-0"
          />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={() => galleryRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#271F36] hover:bg-[#322845] border border-white/10 text-sm font-medium text-white transition-colors disabled:opacity-50 min-h-[44px]"
          >
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#FF3D8D]" />
            ) : (
              <ImagePlus className="w-4 h-4 text-[#FF3D8D]" />
            )}
            <span>{uploading ? `Uploading ${progress}%` : label}</span>
          </button>

          {allowCamera && (
            <button
              type="button"
              disabled={uploading}
              onClick={() => cameraRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#271F36] hover:bg-[#322845] border border-white/10 text-sm font-medium text-[#B9B0C5] hover:text-white transition-colors disabled:opacity-50 min-h-[44px]"
            >
              <Camera className="w-4 h-4 text-[#852DFF]" />
              <span>Camera</span>
            </button>
          )}
        </div>
      </div>

      <input
        ref={galleryRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        className="hidden"
        onChange={handleFileChange}
      />

      {allowCamera && (
        <input
          ref={cameraRef}
          type="file"
          accept="image/jpeg,image/jpg,image/png,image/webp"
          capture="user"
          className="hidden"
          onChange={handleFileChange}
        />
      )}

      {uploading && (
        <div className="w-full bg-[#100D16] rounded-full h-2 overflow-hidden border border-white/10">
          <div
            className="h-full bg-gradient-to-r from-[#FF3D8D] to-[#852DFF] transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {statusMessage && (
        <p className="flex items-center gap-1.5 text-xs text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{statusMessage}</span>
        </p>
      )}

      {errorMessage && (
        <p className="flex items-center gap-1.5 text-xs text-rose-400">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </p>
      )}
    </div>
  );
}
