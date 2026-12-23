"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ImageUp, UserRound, X } from "lucide-react";
import { toast } from "sonner";

import { FormField } from "@/components/auth/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PROFILE_IMAGE_MAX_BYTES,
  PROFILE_IMAGE_MIME_TYPES,
} from "@/lib/api/uploads";
import { isValidHttpUrl } from "@/lib/auth/schemas";

interface ProfileImageFieldProps {
  id: string;
  avatarUrl: string;
  onAvatarUrlChange: (value: string) => void;
  selectedFile: File | null;
  onSelectFile: (file: File | null) => void;
  error?: string;
  disabled?: boolean;
}

/**
 * Optional profile image for registration: a public URL plus a device file
 * selector. The file is only previewed here; the authenticated upload happens
 * after account creation through the existing ImgBB endpoint.
 *
 * The preview uses `object-contain` so faces are never cropped by a fixed
 * square container, and a data-URL preview is never submitted as the avatar.
 */
export function ProfileImageField({
  id,
  avatarUrl,
  onAvatarUrlChange,
  selectedFile,
  onSelectFile,
  error,
  disabled = false,
}: ProfileImageFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Keyed by file so a stale reader result can never be shown for a newer
  // selection (or after removal) without a synchronous state reset.
  const [filePreview, setFilePreview] = useState<{
    file: File;
    url: string;
  } | null>(null);

  useEffect(() => {
    if (!selectedFile) {
      return;
    }
    let active = true;
    const reader = new FileReader();
    reader.onload = () => {
      if (active && typeof reader.result === "string") {
        setFilePreview({ file: selectedFile, url: reader.result });
      }
    };
    reader.onerror = () => {
      if (active) {
        setFilePreview(null);
      }
    };
    reader.readAsDataURL(selectedFile);
    return () => {
      active = false;
    };
  }, [selectedFile]);

  const urlPreview = isValidHttpUrl(avatarUrl) ? avatarUrl : undefined;
  const selectedFilePreview =
    filePreview && filePreview.file === selectedFile
      ? filePreview.url
      : undefined;
  // A selected file takes precedence; removing it restores the URL preview.
  const previewSrc = selectedFilePreview ?? urlPreview;

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Allow selecting the same file again after a change/remove.
    event.target.value = "";
    if (!file) {
      return;
    }
    if (!(PROFILE_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
      toast.error("Unsupported image type", {
        description: "Choose a JPEG, PNG, or WebP image.",
      });
      return;
    }
    if (file.size > PROFILE_IMAGE_MAX_BYTES) {
      toast.error("Image is too large", {
        description: "The image must be 5 MB or smaller.",
      });
      return;
    }
    onSelectFile(file);
  };

  return (
    <FormField
      id={id}
      label="Profile Image URL (Optional)"
      error={error}
      hint="A public http(s) image URL; you can update it later."
    >
      <div className="flex flex-col gap-3 lg:gap-2">
        <div className="flex items-start gap-3">
          <div
            aria-hidden="true"
            className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-1 lg:size-10"
          >
            {previewSrc ? (
              // Arbitrary user hosts and local previews cannot be allowlisted in
              // next.config, so a plain img matches the existing Avatar pattern.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewSrc}
                alt=""
                className="h-full w-full object-contain"
              />
            ) : (
              <UserRound className="size-6 text-slate-400" />
            )}
          </div>

          <Input
            id={id}
            name="avatarUrl"
            type="url"
            inputMode="url"
            autoComplete="url"
            placeholder="https://example.com/avatar.png"
            value={avatarUrl}
            onChange={(event) => onAvatarUrlChange(event.target.value)}
            disabled={disabled}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : `${id}-hint`}
            className="min-w-0 flex-1"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="lg:h-7 lg:px-2.5"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
          >
            <ImageUp aria-hidden="true" />
            {selectedFile ? "Change image" : "Upload from device"}
          </Button>
          {selectedFile ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="lg:h-7 lg:px-2.5"
              disabled={disabled}
              onClick={() => onSelectFile(null)}
            >
              <X aria-hidden="true" />
              Remove
            </Button>
          ) : null}
          <span className="min-w-0 truncate text-xs text-slate-500">
            {selectedFile
              ? selectedFile.name
              : "JPEG, PNG or WebP; maximum 5 MB."}
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept={PROFILE_IMAGE_MIME_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          disabled={disabled}
          onChange={handleFileChange}
        />
      </div>
    </FormField>
  );
}
