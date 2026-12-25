"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Camera, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";

import { FormField } from "@/components/auth/form-field";
import { useAuth } from "@/components/providers/auth-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api/client";
import {
  apiFieldErrors,
  errorMessageFor,
  zodFieldErrors,
  type FieldErrors,
} from "@/lib/auth/form-errors";
import { roleLabel } from "@/lib/auth/roles";
import {
  PROFILE_BIO_MAX_LENGTH,
  profileFormSchema,
} from "@/lib/profile/schemas";

/**
 * Editable self-service profile. Personal fields go through PATCH /auth/me;
 * image uploads go through the Server's validated ImgBB endpoint. Both require
 * the in-memory Bearer token from the auth provider.
 */
export function ProfileForm() {
  const { user, updateProfile, uploadAvatar } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const savingRef = useRef(false);
  const uploadingRef = useRef(false);
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? "");
  const [pending, setPending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  if (!user) {
    return null;
  }

  const resetFields = () => {
    setName(user.name);
    setPhone(user.phone ?? "");
    setBio(user.bio ?? "");
    setAvatarUrl(user.avatarUrl ?? "");
    setFieldErrors({});
    setFormError(null);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Allow selecting the same file again after a failed upload.
    event.target.value = "";
    if (!file || uploadingRef.current || savingRef.current) {
      return;
    }
    uploadingRef.current = true;
    setUploading(true);
    try {
      const uploadedUrl = await uploadAvatar(file);
      setAvatarUrl(uploadedUrl);
      toast.success("Profile image uploaded", {
        description: "The new image is saved to your profile.",
      });
    } catch (error) {
      toast.error("Profile image upload failed", {
        description: errorMessageFor(error),
      });
    } finally {
      uploadingRef.current = false;
      setUploading(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingRef.current || uploadingRef.current) {
      return;
    }
    setFormError(null);
    setFieldErrors({});
    const parsed = profileFormSchema.safeParse({
      name,
      phone,
      bio,
      avatarUrl,
    });
    if (!parsed.success) {
      setFieldErrors(zodFieldErrors(parsed.error));
      return;
    }

    savingRef.current = true;
    setPending(true);
    try {
      await updateProfile({
        name: parsed.data.name,
        phone: parsed.data.phone.length > 0 ? parsed.data.phone : null,
        bio: parsed.data.bio.length > 0 ? parsed.data.bio : null,
        avatarUrl:
          parsed.data.avatarUrl.length > 0 ? parsed.data.avatarUrl : null,
      });
      toast.success("Profile updated", {
        description: "Your changes have been saved.",
      });
    } catch (error) {
      if (error instanceof ApiError) {
        setFieldErrors(apiFieldErrors(error));
      }
      const message = errorMessageFor(error);
      setFormError(message);
      toast.error("Profile update failed", { description: message });
    } finally {
      savingRef.current = false;
      setPending(false);
    }
  };

  const busy = pending || uploading;

  return (
    <section
      aria-labelledby="profile-heading"
      className="mx-auto max-w-2xl rounded-[2rem] border border-slate-200/80 bg-white p-6 shadow-card sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1
            id="profile-heading"
            className="font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
          >
            Profile settings
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Update the personal information shown across CareSync.
          </p>
        </div>
        <Badge variant="soft">{roleLabel(user.role)}</Badge>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-4 rounded-3xl border border-slate-100 bg-slate-50/60 p-4">
        <Avatar
          name={user.name}
          src={avatarUrl.length > 0 ? avatarUrl : undefined}
          className="size-16 text-lg"
        />
        <div className="min-w-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            loading={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Camera aria-hidden="true" />
            {uploading ? "Uploading…" : "Upload image"}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => void handleFileChange(event)}
          />
          <p className="mt-2 text-xs text-slate-500">
            JPEG, PNG, or WebP · maximum 5 MB. The image is hosted through
            CareSync&apos;s secure upload service.
          </p>
        </div>
      </div>

      <form
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
        className="mt-6 space-y-4"
      >
        {formError ? (
          <p
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {formError}
          </p>
        ) : null}

        <FormField
          id="profile-name"
          label="Full name"
          error={fieldErrors.name}
          required
        >
          <Input
            id="profile-name"
            name="name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={
              fieldErrors.name ? "profile-name-error" : undefined
            }
          />
        </FormField>

        <FormField
          id="profile-email"
          label="Email address"
          hint="Email changes are not available here."
        >
          <Input
            id="profile-email"
            name="email"
            type="email"
            value={user.email}
            readOnly
            aria-describedby="profile-email-hint"
            className="bg-slate-100 text-slate-500"
          />
        </FormField>

        <FormField
          id="profile-phone"
          label="Phone number"
          error={fieldErrors.phone}
          hint="Optional. 7–15 digits; spaces, dashes, parentheses, and a leading + are allowed."
        >
          <Input
            id="profile-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.phone)}
            aria-describedby={
              fieldErrors.phone ? "profile-phone-error" : "profile-phone-hint"
            }
          />
        </FormField>

        <FormField
          id="profile-bio"
          label="Bio"
          error={fieldErrors.bio}
          hint={`${bio.length}/${PROFILE_BIO_MAX_LENGTH} characters`}
        >
          <Textarea
            id="profile-bio"
            name="bio"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            disabled={pending}
            maxLength={PROFILE_BIO_MAX_LENGTH}
            aria-invalid={Boolean(fieldErrors.bio)}
            aria-describedby={
              fieldErrors.bio ? "profile-bio-error" : "profile-bio-hint"
            }
          />
        </FormField>

        <FormField
          id="profile-avatar-url"
          label="Profile image URL"
          error={fieldErrors.avatarUrl}
          hint="Optional public http(s) image URL. Uploading an image fills this in automatically."
        >
          <Input
            id="profile-avatar-url"
            name="avatarUrl"
            type="url"
            inputMode="url"
            value={avatarUrl}
            onChange={(event) => setAvatarUrl(event.target.value)}
            disabled={pending}
            aria-invalid={Boolean(fieldErrors.avatarUrl)}
            aria-describedby={
              fieldErrors.avatarUrl
                ? "profile-avatar-url-error"
                : "profile-avatar-url-hint"
            }
          />
        </FormField>

        <div className="flex flex-wrap gap-3 pt-2">
          <Button type="submit" disabled={busy} loading={pending}>
            <Save aria-hidden="true" />
            {pending ? "Saving…" : "Save changes"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={resetFields}
            disabled={busy}
          >
            <RotateCcw aria-hidden="true" />
            Reset
          </Button>
        </div>
      </form>
    </section>
  );
}
