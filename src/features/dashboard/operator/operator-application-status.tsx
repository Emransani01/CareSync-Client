"use client";

import {
  useCallback,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { FileUp, Save, ShieldCheck, Upload } from "lucide-react";
import { toast } from "sonner";

import { InlineLoader } from "@/components/shared/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  deleteMyVerificationDocument,
  uploadMyVerificationDocument,
  ALLOWED_VERIFICATION_DOCUMENT_MIME_TYPES,
  VERIFICATION_DOCUMENT_MAX_BYTES,
  VERIFICATION_DOCUMENT_TYPES,
  type OperatorVerificationDocument,
  type VerificationDocumentMimeType,
} from "@/lib/api/operator-verification";
import {
  resubmitOperatorVerification,
  submitBmdcRegistration,
  submitProfileProvenance,
  PROFILE_PROVENANCE_FIELDS,
  PROFILE_PROVENANCE_SOURCE_TYPES,
  updateMyOperatorProfile,
  type BmdcConfirmationStatus,
  type OperatorOwnProfile,
  type ProfileProvenanceField,
} from "@/lib/api/operator-profile";
import { fetchDepartments } from "@/lib/api/discovery";
import { useApiResource } from "@/lib/hooks/use-api-resource";
import { errorMessageFor } from "@/lib/auth/form-errors";
import { formatDateTime } from "@/lib/format";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";
import { ConfirmButton } from "../components/confirm-button";

interface OperatorApplicationStatusProps {
  profile: OperatorOwnProfile;
  documents: OperatorVerificationDocument[];
  onChanged: () => void;
}

function statusClasses(status: OperatorOwnProfile["verificationStatus"]): string {
  switch (status) {
    case "verified":
      return "border-emerald-600/20 bg-emerald-50 text-emerald-800";
    case "rejected":
      return "border-rose-600/20 bg-rose-50 text-rose-800";
    default:
      return "border-amber-600/20 bg-amber-50 text-amber-800";
  }
}

function bmdcStatusLabel(status: BmdcConfirmationStatus): string {
  switch (status) {
    case "officially_confirmed":
      return "Authoritative evidence confirmed";
    case "internally_reviewed":
      return "Internally reviewed (not officially confirmed)";
    case "pending":
      return "Pending BM&DC review";
    case "rejected":
      return "BM&DC evidence rejected";
    default:
      return "Not submitted";
  }
}

type DirectoryListingState =
  | "demo"
  | "pending"
  | "approved"
  | "expired"
  | "rejected"
  | "not_reviewed";

function directoryListingState(
  profile: OperatorOwnProfile,
  nowMs: number = Date.now(),
): DirectoryListingState {
  if (profile.directoryRecordType === "demo") {
    return "demo";
  }
  if (profile.directoryReviewStatus === "approved") {
    const expiresAtMs = profile.directoryApprovalExpiresAt
      ? Date.parse(profile.directoryApprovalExpiresAt)
      : Number.NaN;
    return Number.isFinite(expiresAtMs) && expiresAtMs > nowMs
      ? "approved"
      : "expired";
  }
  if (profile.directoryReviewStatus === "rejected") {
    return "rejected";
  }
  if (profile.directoryReviewStatus === "pending") {
    return "pending";
  }
  return "not_reviewed";
}

const DIRECTORY_STATUS_LABELS: Record<DirectoryListingState, string> = {
  demo: "Not a real directory listing",
  pending: "Pending",
  approved: "Approved",
  expired: "Expired",
  rejected: "Rejected",
  not_reviewed: "Not reviewed",
};

function directoryStatusClasses(state: DirectoryListingState): string {
  switch (state) {
    case "approved":
      return "border-emerald-600/20 bg-emerald-50 text-emerald-800";
    case "rejected":
      return "border-rose-600/20 bg-rose-50 text-rose-800";
    case "expired":
      return "border-slate-400 bg-slate-100 text-slate-700";
    default:
      return "border-amber-600/20 bg-amber-50 text-amber-800";
  }
}

function directoryStatusDescription(state: DirectoryListingState): string {
  switch (state) {
    case "approved":
      return "Your real directory listing is approved for the public doctor directory while the approval is current and your account is active.";
    case "rejected":
      return "Admin did not approve public directory publication. Your listing is not publicly visible.";
    case "expired":
      return "Your directory approval has expired. Your listing is not publicly visible until an Admin reviews a refreshed source check.";
    case "pending":
      return "Your real directory listing is awaiting Admin directory review and is not publicly visible yet.";
    case "not_reviewed":
      return "This real directory record has not been reviewed for public publication and is not publicly visible.";
    default:
      return "This is a demo profile record, not a real doctor directory listing. It is not eligible for public directory publication.";
  }
}

const PROFILE_CLAIM_FIELD_LABELS: Record<ProfileProvenanceField, string> = {
  name: "Account name",
  professionalTitle: "Professional title",
  bio: "Professional bio",
  qualifications: "Qualification",
  experienceYears: "Years of experience",
  departmentId: "Primary department",
  specialtyDepartmentIds: "Additional specialty",
  clinicAffiliations: "Clinic affiliation",
};

function friendlyClaimLabel(
  field: ProfileProvenanceField,
  claimKey: string,
  profile: OperatorOwnProfile,
): string {
  switch (field) {
    case "departmentId":
      return `${PROFILE_CLAIM_FIELD_LABELS[field]}: ${
        profile.department?.id === claimKey
          ? profile.department.name
          : claimKey
      }`;
    case "specialtyDepartmentIds": {
      const specialty = profile.specialties.find((item) => item.id === claimKey);
      return `${PROFILE_CLAIM_FIELD_LABELS[field]}: ${specialty?.name ?? claimKey}`;
    }
    case "clinicAffiliations": {
      const clinic = profile.clinics.find((item) => item.id === claimKey);
      return `${PROFILE_CLAIM_FIELD_LABELS[field]}: ${clinic?.name ?? claimKey}`;
    }
    default:
      return `${PROFILE_CLAIM_FIELD_LABELS[field]}: ${claimKey}`;
  }
}

function formatReadinessClaim(
  entry: string,
  profile: OperatorOwnProfile,
): string {
  const separator = entry.indexOf(":");
  if (separator <= 0) {
    return entry;
  }
  const field = entry.slice(0, separator) as ProfileProvenanceField;
  if (!PROFILE_PROVENANCE_FIELDS.includes(field)) {
    return entry;
  }
  return friendlyClaimLabel(field, entry.slice(separator + 1), profile);
}

interface ProfileClaimOption {
  field: ProfileProvenanceField;
  claimKey: string;
  group: string;
  label: string;
}

const PROFILE_CLAIM_GROUPS = [
  "Account",
  "Primary department",
  "Professional profile",
  "Additional specialties",
  "Clinic affiliations",
] as const;

/**
 * Mirrors server `requiredProfileClaims` so every option sends the exact
 * canonical field and claim key accepted by provenance validation.
 */
function buildProfileClaimOptions(
  profile: OperatorOwnProfile,
): ProfileClaimOption[] {
  const options: ProfileClaimOption[] = [];
  const seen = new Set<string>();
  const add = (
    field: ProfileProvenanceField,
    claimKey: string,
    group: (typeof PROFILE_CLAIM_GROUPS)[number],
    label: string,
  ) => {
    if (claimKey.length === 0) {
      return;
    }
    const key = `${field}\u0000${claimKey}`;
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    options.push({ field, claimKey, group, label });
  };

  const accountName = profile.name.trim();
  add("name", accountName, "Account", `Account name: ${accountName}`);
  if (profile.department) {
    add(
      "departmentId",
      profile.department.id,
      "Primary department",
      `Primary department: ${profile.department.name}`,
    );
  }
  const professionalTitle = profile.professionalTitle?.trim() ?? "";
  add(
    "professionalTitle",
    professionalTitle,
    "Professional profile",
    `Professional title: ${professionalTitle}`,
  );
  const bio = profile.bio?.trim() ?? "";
  add("bio", bio, "Professional profile", `Professional bio: ${bio}`);
  for (const qualification of profile.qualifications) {
    add(
      "qualifications",
      qualification,
      "Professional profile",
      `Qualification: ${qualification}`,
    );
  }
  if (profile.experienceYears !== undefined) {
    add(
      "experienceYears",
      String(profile.experienceYears),
      "Professional profile",
      `Years of experience: ${profile.experienceYears}`,
    );
  }
  for (const specialty of profile.specialties) {
    if (specialty.id === profile.department?.id) {
      continue;
    }
    add(
      "specialtyDepartmentIds",
      specialty.id,
      "Additional specialties",
      `Additional specialty: ${specialty.name}`,
    );
  }
  for (const clinic of profile.clinics) {
    add(
      "clinicAffiliations",
      clinic.id,
      "Clinic affiliations",
      `Clinic affiliation: ${clinic.name}`,
    );
  }
  return options;
}

function directoryReadinessList(
  title: string,
  entries: string[],
  profile: OperatorOwnProfile,
): ReactNode {
  if (entries.length === 0) {
    return null;
  }
  return (
    <div>
      <p className="font-semibold text-slate-700">{title}</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        {entries.map((entry) => (
          <li key={entry} className="break-words">
            {formatReadinessClaim(entry, profile)}
          </li>
        ))}
      </ul>
    </div>
  );
}

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  medical_license: "Medical license",
  degree_certificate: "Degree certificate",
  government_id: "Government ID",
  clinic_affiliation_proof: "Clinic affiliation proof",
  other: "Other",
  bmdc_registration_certificate: "BM&DC registration certificate",
  bmdc_verification_letter: "BM&DC verification letter",
  bmdc_official_portal_record: "Official BM&DC portal record",
};

function missingApplicationItems(
  profile: OperatorOwnProfile,
  documents: OperatorVerificationDocument[],
): string[] {
  const missing: string[] = [];
  if (profile.qualifications.length === 0) {
    missing.push("Professional qualifications");
  }
  if (profile.experienceYears === undefined) {
    missing.push("Years of experience");
  }
  if (!profile.bio) {
    missing.push("Professional bio");
  }
  if (documents.length === 0) {
    missing.push("Verification document (medical license or certificate)");
  }
  return missing;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const separator = result.indexOf(",");
      resolve(separator >= 0 ? result.slice(separator + 1) : result);
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error("The file could not be read."));
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Operator-facing application status: verification state, submission date,
 * persisted rejection reason, missing information, next action, resubmission,
 * and private verification-document submission.
 */
export function OperatorApplicationStatus({
  profile,
  documents,
  onChanged,
}: OperatorApplicationStatusProps) {
  const authorized = useAuthorizedRequest();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [savingBmdc, setSavingBmdc] = useState(false);
  const [savingProvenance, setSavingProvenance] = useState(false);
  const resubmitRef = useRef(false);
  const savingProfileRef = useRef(false);
  const provenanceRef = useRef(false);
  const uploadRef = useRef(false);
  const bmdcRef = useRef(false);
  const deletingRef = useRef(false);
  const departmentsLoader = useCallback(
    (signal: AbortSignal) =>
      fetchDepartments({ page: 1, limit: 50 }, { signal }),
    [],
  );
  const departmentsResource = useApiResource(departmentsLoader);
  const missing = missingApplicationItems(profile, documents);
  const bmdc = profile.bmdcRegistration;
  const bmdcStatus = bmdc?.confirmationStatus ?? "not_submitted";
  const directoryState = directoryListingState(profile);
  const claimOptions = buildProfileClaimOptions(profile);

  const resubmit = async () => {
    if (resubmitRef.current) {
      return;
    }
    resubmitRef.current = true;
    setBusy(true);
    try {
      await authorized((token) => resubmitOperatorVerification(token));
      toast.success("Application resubmitted for review");
      onChanged();
    } catch (caught) {
      toast.error("Application could not be resubmitted", {
        description: errorMessageFor(caught),
      });
    } finally {
      resubmitRef.current = false;
      setBusy(false);
    }
  };

  const saveProfessionalInfo = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingProfileRef.current) {
      return;
    }
    const formData = new FormData(event.currentTarget);
    const qualifications = String(formData.get("qualifications") ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
    const yearsRaw = String(formData.get("experienceYears") ?? "").trim();
    if (
      yearsRaw.length > 0 &&
      (!/^\d+$/.test(yearsRaw) || Number(yearsRaw) > 80)
    ) {
      toast.error("Years of experience must be a whole number from 0 to 80.");
      return;
    }
    const bio = String(formData.get("bio") ?? "").trim();
    const professionalTitle = String(formData.get("professionalTitle") ?? "").trim();
    const specialtyDepartmentIds = departmentsResource.data
      ? formData.getAll("specialtyDepartmentIds").map(String)
      : profile.specialties
          .filter((specialty) => specialty.id !== profile.department?.id)
          .map((specialty) => specialty.id);

    savingProfileRef.current = true;
    setSavingProfile(true);
    try {
      await authorized((token) =>
        updateMyOperatorProfile(
          {
            qualifications,
            professionalTitle:
              professionalTitle.length > 0 ? professionalTitle : null,
            specialtyDepartmentIds,
            experienceYears: yearsRaw.length > 0 ? Number(yearsRaw) : null,
            bio: bio.length > 0 ? bio : null,
          },
          token,
        ),
      );
      toast.success("Professional information saved");
      onChanged();
    } catch (caught) {
      toast.error("Professional information could not be saved", {
        description: errorMessageFor(caught),
      });
    } finally {
      savingProfileRef.current = false;
      setSavingProfile(false);
    }
  };

  const submitProvenance = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (provenanceRef.current) {
      return;
    }
    const form = event.currentTarget;
    const formData = new FormData(form);
    const checkedAt = String(formData.get("checkedAt") ?? "");
    if (!checkedAt) {
      toast.error("Choose when the source was checked.");
      return;
    }
    const selectedIndex = Number(formData.get("claimOption"));
    const selectedClaim = Number.isInteger(selectedIndex)
      ? claimOptions[selectedIndex]
      : undefined;
    if (!selectedClaim) {
      toast.error("Choose a profile claim to support.");
      return;
    }
    provenanceRef.current = true;
    setSavingProvenance(true);
    try {
      await authorized((token) =>
        submitProfileProvenance(
          {
            field: selectedClaim.field,
            claimKey: selectedClaim.claimKey,
            sourceType: String(formData.get("sourceType") ?? "") as (typeof PROFILE_PROVENANCE_SOURCE_TYPES)[number],
            sourceUrl: String(formData.get("sourceUrl") ?? "").trim(),
            checkedAt: new Date(checkedAt).toISOString(),
            pageLocator: String(formData.get("pageLocator") ?? "").trim(),
          },
          token,
        ),
      );
      toast.success("Source reference submitted for CareSync review");
      form.reset();
      onChanged();
    } catch (caught) {
      toast.error("Source reference could not be submitted", {
        description: errorMessageFor(caught),
      });
    } finally {
      provenanceRef.current = false;
      setSavingProvenance(false);
    }
  };

  const upload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (uploadRef.current) {
      return;
    }
    const form = event.currentTarget;
    const formData = new FormData(form);
    const file = fileInputRef.current?.files?.[0];
    const documentType = String(formData.get("documentType") ?? "");
    const title = String(formData.get("title") ?? "").trim();

    if (!(file instanceof File) || file.size === 0) {
      toast.error("Choose a document file to upload.");
      return;
    }
    if (title.length === 0) {
      toast.error("A document title is required.");
      return;
    }
    if (file.size > VERIFICATION_DOCUMENT_MAX_BYTES) {
      toast.error("The document is too large", {
        description: "The maximum size is 2 MB.",
      });
      return;
    }
    if (
      !(ALLOWED_VERIFICATION_DOCUMENT_MIME_TYPES as readonly string[]).includes(
        file.type,
      )
    ) {
      toast.error("Unsupported document type", {
        description: "Use PDF, JPEG, PNG, or WebP.",
      });
      return;
    }

    uploadRef.current = true;
    setUploading(true);
    try {
      const contentBase64 = await readFileAsBase64(file);
      await authorized((token) =>
        uploadMyVerificationDocument(
          {
            documentType: documentType as (typeof VERIFICATION_DOCUMENT_TYPES)[number],
            title,
            fileName: file.name,
            mimeType: file.type as VerificationDocumentMimeType,
            contentBase64,
          },
          token,
        ),
      );
      toast.success("Verification document uploaded");
      form.reset();
      onChanged();
    } catch (caught) {
      toast.error("Document could not be uploaded", {
        description: errorMessageFor(caught),
      });
    } finally {
      uploadRef.current = false;
      setUploading(false);
    }
  };

  const saveBmdcRegistration = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (bmdcRef.current) {
      return;
    }
    const form = event.currentTarget;
    const formData = new FormData(form);
    const registrationNumber = String(
      formData.get("registrationNumber") ?? "",
    ).trim();
    if (registrationNumber.length < 4 || registrationNumber.length > 128) {
      toast.error(
        "BM&DC registration number must be between 4 and 128 characters.",
      );
      return;
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9\s\-_./]{2,126}[A-Za-z0-9]$/.test(registrationNumber)) {
      toast.error(
        "Use letters, digits, spaces, hyphens, slashes, dots, or underscores only.",
      );
      return;
    }

    bmdcRef.current = true;
    setSavingBmdc(true);
    try {
      await authorized((token) =>
        submitBmdcRegistration(registrationNumber, token),
      );
      toast.success("BM&DC registration number saved for review");
      form.reset();
      onChanged();
    } catch (caught) {
      toast.error("BM&DC registration could not be saved", {
        description: errorMessageFor(caught),
      });
    } finally {
      bmdcRef.current = false;
      setSavingBmdc(false);
    }
  };

  const remove = async (documentId: string) => {
    if (deletingRef.current) {
      return;
    }
    deletingRef.current = true;
    setDeletingId(documentId);
    try {
      await authorized((token) =>
        deleteMyVerificationDocument(documentId, token),
      );
      toast.success("Verification document deleted");
      onChanged();
    } catch (caught) {
      toast.error("Document could not be deleted", {
        description: errorMessageFor(caught),
      });
    } finally {
      deletingRef.current = false;
      setDeletingId(null);
    }
  };

  return (
    <section
      aria-labelledby="application-status-heading"
      className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-soft sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="application-status-heading"
            className="font-heading text-lg font-bold text-slate-900"
          >
            Application status
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Admin verification is the source of truth for your professional
            access.
          </p>
        </div>
        <Badge variant="outline" className={statusClasses(profile.verificationStatus)}>
          <ShieldCheck aria-hidden="true" />
          {profile.verificationStatus}
        </Badge>
      </div>

      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3">
          <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
            Department
          </dt>
          <dd className="mt-1 text-slate-800">
            {profile.department?.name ?? "Not assigned"}
          </dd>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3">
          <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
            Submitted
          </dt>
          <dd className="mt-1 text-slate-800">
            {profile.verificationSubmittedAt
              ? formatDateTime(profile.verificationSubmittedAt)
              : "Not submitted"}
          </dd>
        </div>
        <div className="rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3">
          <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
            Account
          </dt>
          <dd className="mt-1 text-slate-800">{profile.accountStatus}</dd>
        </div>
      </dl>

      {profile.verificationStatus === "rejected" ? (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
          <p className="text-xs font-semibold tracking-wide text-rose-700 uppercase">
            Rejection reason
          </p>
          <p className="mt-1 text-sm text-rose-900">
            {profile.verificationRejectionReason ??
              "No reason was recorded. Contact support for details."}
          </p>
        </div>
      ) : null}

      {profile.verificationStatus !== "verified" && missing.length > 0 ? (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-xs font-semibold tracking-wide text-amber-800 uppercase">
            Information to complete
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-amber-900">
            {missing.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="mt-4 text-sm text-slate-600">
        {profile.verificationStatus === "verified"
          ? "Your professional credentials are verified. Credential verification does not automatically publish your profile in the public doctor directory; directory publication is reviewed separately below."
          : profile.verificationStatus === "rejected"
            ? "Review the reason, update your information or documents, then resubmit for Admin review."
            : "Your application is awaiting Admin review. You can complete your information and documents meanwhile."}
      </p>

      {profile.verificationStatus === "rejected" ? (
        <div className="mt-3">
          <ConfirmButton
            label="Resubmit application"
            confirmLabel="Resubmit for review"
            description="The application returns to pending and the previous rejection is cleared."
            variant="default"
            loading={busy}
            onConfirm={() => void resubmit()}
          />
        </div>
      ) : null}

      <section
        aria-labelledby="directory-listing-heading"
        className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3
              id="directory-listing-heading"
              className="font-heading text-base font-bold text-slate-900"
            >
              Doctor directory listing
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {directoryStatusDescription(directoryState)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">
              {profile.directoryRecordType === "real" ? "Real record" : "Demo record"}
            </Badge>
            <Badge
              variant="outline"
              className={directoryStatusClasses(directoryState)}
            >
              {DIRECTORY_STATUS_LABELS[directoryState]}
            </Badge>
          </div>
        </div>

        {profile.directoryRecordType === "real" &&
        (directoryState === "approved" ||
          directoryState === "expired" ||
          profile.directoryApprovalExpiresAt !== undefined) ? (
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-100 bg-white px-4 py-3">
              <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
                {directoryState === "expired"
                  ? "Approval expiry"
                  : "Approval expires"}
              </dt>
              <dd className="mt-1 text-slate-800">
                {profile.directoryApprovalExpiresAt
                  ? formatDateTime(profile.directoryApprovalExpiresAt)
                  : "Not recorded"}
              </dd>
            </div>
            {profile.directoryReviewedAt ? (
              <div className="rounded-2xl border border-slate-100 bg-white px-4 py-3">
                <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
                  Last directory decision
                </dt>
                <dd className="mt-1 text-slate-800">
                  {formatDateTime(profile.directoryReviewedAt)}
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        {directoryState === "rejected" ? (
          <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
            <p className="text-xs font-semibold tracking-wide text-rose-700 uppercase">
              Directory review reason
            </p>
            <p className="mt-1 text-sm text-rose-900">
              {profile.directoryReviewReason ??
                "No reason was recorded. Contact support for details."}
            </p>
          </div>
        ) : null}

        {profile.directoryRecordType === "real" ? (
          <div className="mt-3 rounded-2xl border border-slate-100 bg-white px-4 py-3 text-xs text-slate-600">
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Directory readiness
            </p>
            {profile.directoryReadiness ? (
              <>
                <p className="mt-1 text-sm text-slate-700">
                  {profile.directoryReadiness.ready
                    ? "Ready for directory review: every required claim has current accepted source evidence."
                    : "Not ready for directory review: some required claims need source evidence."}
                </p>
                <div className="mt-2 grid gap-2">
                  {directoryReadinessList(
                    "Missing source evidence",
                    profile.directoryReadiness.missingClaims,
                    profile,
                  )}
                  {directoryReadinessList(
                    "Stale source evidence",
                    profile.directoryReadiness.staleClaims,
                    profile,
                  )}
                  {directoryReadinessList(
                    "Conflicting source evidence",
                    profile.directoryReadiness.conflictingClaims,
                    profile,
                  )}
                </div>
              </>
            ) : (
              <p className="mt-1 text-sm text-slate-700">
                Readiness details are not available yet.
              </p>
            )}
          </div>
        ) : null}
      </section>

      <form
        onSubmit={(event) => void saveProfessionalInfo(event)}
        className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-4"
        noValidate
      >
        <h3 className="font-heading text-base font-bold text-slate-900">
          Professional information
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="application-professional-title">
              Professional title (only if applicable)
            </Label>
            <Input
              id="application-professional-title"
              name="professionalTitle"
              defaultValue={profile.professionalTitle ?? ""}
              maxLength={80}
              disabled={savingProfile}
              placeholder="Enter a title you can support"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="application-qualifications">
              Qualifications (comma-separated)
            </Label>
            <Input
              id="application-qualifications"
              name="qualifications"
              defaultValue={profile.qualifications.join(", ")}
              disabled={savingProfile}
            />
          </div>
          <fieldset className="space-y-1.5 sm:col-span-2">
            <legend className="text-sm font-medium text-slate-700">
              Additional specialties (optional)
            </legend>
            <p className="text-xs text-slate-500">
              The primary department remains {profile.department?.name ?? "your current department"}. Select only other applicable departments.
            </p>
            {departmentsResource.isInitialLoading ? (
              <InlineLoader label="Loading departments…" />
            ) : null}
            {departmentsResource.isError ? (
              <p
                role="status"
                className="flex flex-wrap items-center gap-2 text-xs text-rose-600"
              >
                Departments could not be loaded.
                <button
                  type="button"
                  onClick={departmentsResource.reload}
                  className="font-semibold text-rose-700 underline underline-offset-2 hover:text-rose-800"
                >
                  Retry
                </button>
              </p>
            ) : null}
            <div className="grid gap-2 sm:grid-cols-2">
              {(departmentsResource.data?.items ?? [])
                .filter((department) => department.id !== profile.department?.id)
                .map((department) => (
                  <label key={department.id} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      name="specialtyDepartmentIds"
                      value={department.id}
                      defaultChecked={profile.specialties.some((item) => item.id === department.id && item.id !== profile.department?.id)}
                      disabled={savingProfile}
                      className="size-4 rounded border-slate-300 text-emerald-600"
                    />
                    {department.name}
                  </label>
                ))}
            </div>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor="application-experience">
              Years of experience
            </Label>
            <Input
              id="application-experience"
              name="experienceYears"
              type="number"
              min={0}
              max={80}
              defaultValue={profile.experienceYears ?? ""}
              disabled={savingProfile}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="application-bio">Professional bio</Label>
            <Textarea
              id="application-bio"
              name="bio"
              defaultValue={profile.bio ?? ""}
              disabled={savingProfile}
            />
          </div>
        </div>
        <Button type="submit" size="sm" className="mt-3" loading={savingProfile}>
          <Save aria-hidden="true" />
          {savingProfile ? "Saving." : "Save professional information"}
        </Button>
      </form>

      <section className="mt-6 border-t border-slate-100 pt-5" aria-labelledby="profile-provenance-heading">
        <h3 id="profile-provenance-heading" className="font-heading text-base font-bold text-slate-900">
          Profile source references
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          Add a current HTTPS page reference for an exact profile claim. A URL alone does not verify a claim; an Admin reviews each source separately. Do not upload private evidence or include personal data here.
        </p>
        {profile.profileProvenance.length > 0 ? (
          <ul className="mt-3 grid gap-2">
            {profile.profileProvenance.map((source) => (
              <li key={source.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs text-slate-600">
                <p className="font-semibold text-slate-800">
                  {friendlyClaimLabel(source.field, source.claimKey, profile)} · {source.reviewStatus}{source.isStale ? " · stale" : ""}
                </p>
                <p className="mt-1 break-all">{source.sourceUrl}</p>
                <p>{source.pageLocator} · checked {formatDateTime(source.checkedAt)}</p>
                {source.reviewReason ? <p className="mt-1">Review note: {source.reviewReason}</p> : null}
              </li>
            ))}
          </ul>
        ) : null}
        <form onSubmit={(event) => void submitProvenance(event)} className="mt-4 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="profile-source-claim">Profile claim to support</Label>
            <Select
              id="profile-source-claim"
              name="claimOption"
              required
              disabled={claimOptions.length === 0 || savingProvenance}
            >
              {PROFILE_CLAIM_GROUPS.map((group) => {
                const groupOptions = claimOptions
                  .map((option, index) => ({ option, index }))
                  .filter(({ option }) => option.group === group);
                if (groupOptions.length === 0) {
                  return null;
                }
                return (
                  <optgroup key={group} label={group}>
                    {groupOptions.map(({ option, index }) => (
                      <option
                        key={`${option.field}:${option.claimKey}`}
                        value={String(index)}
                      >
                        {option.label}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </Select>
            <p className="text-xs text-slate-500">
              Choose the exact claim from your saved profile. Save professional information first if a claim is missing.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-source-type">Source type</Label>
            <Select id="profile-source-type" name="sourceType" required>
              {PROFILE_PROVENANCE_SOURCE_TYPES.map((type) => <option key={type} value={type}>{type.replaceAll("_", " ")}</option>)}
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="profile-source-url">HTTPS source URL</Label>
            <Input id="profile-source-url" name="sourceUrl" type="url" required maxLength={2048} placeholder="https://…" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-source-checked-at">Source checked at</Label>
            <Input id="profile-source-checked-at" name="checkedAt" type="datetime-local" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="profile-source-locator">Page locator</Label>
            <Input id="profile-source-locator" name="pageLocator" required maxLength={300} placeholder="Profile section or page heading" />
          </div>
          <Button type="submit" size="sm" className="sm:col-span-2 sm:justify-self-start" loading={savingProvenance} disabled={claimOptions.length === 0}>
            {savingProvenance ? "Submitting source…" : "Submit source for review"}
          </Button>
        </form>
      </section>

      <div className="mt-6 border-t border-slate-100 pt-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-heading text-base font-bold text-slate-900">
              BM&DC registration review
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              CareSync is not BM&DC&apos;s official verification service. A
              registration number alone is not proof; public confirmation is
              shown only after an admin reviews authoritative BM&DC evidence.
            </p>
          </div>
          <Badge
            variant="outline"
            className={
              bmdcStatus === "officially_confirmed"
                ? "border-emerald-600/20 bg-emerald-50 text-emerald-800"
                : bmdcStatus === "rejected"
                  ? "border-rose-600/20 bg-rose-50 text-rose-800"
                  : "border-slate-300 bg-slate-50 text-slate-700"
            }
          >
            {bmdcStatusLabel(bmdcStatus)}
          </Badge>
        </div>

        {bmdc ? (
          <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {bmdc.normalizedNumber ? (
              <div className="rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3">
                <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
                  Normalized registration number
                </dt>
                <dd className="mt-1 break-all font-mono text-slate-800">
                  {bmdc.normalizedNumber}
                </dd>
              </div>
            ) : null}
            {bmdc.submittedOriginalNumber &&
            bmdc.submittedOriginalNumber !== bmdc.normalizedNumber ? (
              <div className="rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3">
                <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
                  Originally submitted
                </dt>
                <dd className="mt-1 break-all text-slate-800">
                  {bmdc.submittedOriginalNumber}
                </dd>
              </div>
            ) : null}
            {bmdc.evidenceSource ? (
              <div className="rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3">
                <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
                  Evidence source
                </dt>
                <dd className="mt-1 text-slate-800">{bmdc.evidenceSource}</dd>
              </div>
            ) : null}
            {bmdc.evidenceType ? (
              <div className="rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3">
                <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
                  Evidence type
                </dt>
                <dd className="mt-1 text-slate-800">{bmdc.evidenceType}</dd>
              </div>
            ) : null}
            {bmdc.reviewedDocumentCount !== undefined ? (
              <div className="rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3">
                <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
                  Reviewed documents
                </dt>
                <dd className="mt-1 text-slate-800">
                  {bmdc.reviewedDocumentCount}
                </dd>
              </div>
            ) : null}
            {bmdc.confirmedAt ? (
              <div className="rounded-2xl border border-slate-100 bg-slate-50/60 px-4 py-3">
                <dt className="text-[0.65rem] font-semibold tracking-wide text-slate-500 uppercase">
                  Evidence confirmed at
                </dt>
                <dd className="mt-1 text-slate-800">
                  {formatDateTime(bmdc.confirmedAt)}
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        {bmdc?.rejectionReason ? (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
            <p className="text-xs font-semibold tracking-wide text-rose-700 uppercase">
              BM&DC review reason
            </p>
            <p className="mt-1 text-sm text-rose-900">
              {bmdc.rejectionReason}
            </p>
          </div>
        ) : null}

        {bmdc && bmdc.reviewHistory.length > 0 ? (
          <div className="mt-4">
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Review history
            </p>
            <ol className="mt-2 grid gap-2">
              {bmdc.reviewHistory.map((entry, index) => (
                <li
                  key={`${entry.decidedAt}-${index}`}
                  className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs text-slate-600"
                >
                  <span className="font-semibold text-slate-800">
                    {entry.decision}
                  </span>{" "}
                  · {entry.evidenceSource} / {entry.evidenceType} ·{" "}
                  {entry.documentCount} document(s) ·{" "}
                  {formatDateTime(entry.decidedAt)}
                  {entry.reason ? ` · ${entry.reason}` : ""}
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        <form
          onSubmit={(event) => void saveBmdcRegistration(event)}
          className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4"
          noValidate
        >
          <Label htmlFor="bmdc-registration-number">
            BM&DC registration number
          </Label>
          <p className="mt-1 text-xs text-slate-500">
            Submit or correct your number. Equivalent spacing/case variants are
            normalized for duplicate checks; the original text is kept for audit.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <Input
              id="bmdc-registration-number"
              name="registrationNumber"
              className="max-w-sm"
              defaultValue={
                bmdc?.submittedOriginalNumber ?? bmdc?.normalizedNumber ?? ""
              }
              disabled={savingBmdc}
              placeholder="e.g. A-12345"
            />
            <Button type="submit" size="sm" loading={savingBmdc}>
              {savingBmdc ? "Saving…" : "Save BM&DC registration"}
            </Button>
          </div>
        </form>
      </div>

      <div className="mt-6 border-t border-slate-100 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-heading text-base font-bold text-slate-900">
            Verification documents
          </h3>
          <Badge variant="outline">{documents.length} submitted</Badge>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Private uploads for Admin review (PDF, JPEG, PNG or WebP; maximum 2
          MB). They are never exposed publicly.
        </p>

        {documents.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-slate-300 px-4 py-5 text-sm text-slate-500">
            No verification documents have been submitted yet.
          </p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {documents.map((document) => (
              <li
                key={document.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/60 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {document.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {DOCUMENT_TYPE_LABELS[document.documentType] ??
                      document.documentType}{" "}
                    · {document.mimeType} ·{" "}
                    {(document.sizeBytes / 1024).toFixed(1)} KB ·{" "}
                    {formatDateTime(document.createdAt)}
                  </p>
                </div>
                <ConfirmButton
                  label="Delete"
                  confirmLabel="Delete document"
                  description="The document is removed from your application."
                  loading={deletingId === document.id}
                  onConfirm={() => void remove(document.id)}
                />
              </li>
            ))}
          </ul>
        )}

        <form
          onSubmit={(event) => void upload(event)}
          className="mt-4 grid gap-3 sm:grid-cols-2"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="verification-document-type">Document type</Label>
            <Select
              id="verification-document-type"
              name="documentType"
              defaultValue="medical_license"
              disabled={uploading}
            >
              {VERIFICATION_DOCUMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {DOCUMENT_TYPE_LABELS[type] ?? type}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="verification-document-title">Title</Label>
            <Input
              id="verification-document-title"
              name="title"
              placeholder="BMDC medical license"
              disabled={uploading}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="verification-document-file">File</Label>
            <Input
              id="verification-document-file"
              name="file"
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_VERIFICATION_DOCUMENT_MIME_TYPES.join(",")}
              disabled={uploading}
            />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" loading={uploading}>
              {uploading ? (
                <FileUp aria-hidden="true" />
              ) : (
                <Upload aria-hidden="true" />
              )}
              {uploading ? "Uploading." : "Upload document"}
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}
