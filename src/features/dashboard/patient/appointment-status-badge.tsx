import { Badge } from "@/components/ui/badge";
import type { AppointmentStatus } from "@/lib/api/appointments";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<
  AppointmentStatus,
  { label: string; className: string }
> = {
  pending: {
    label: "Pending",
    className: "border-amber-600/20 bg-amber-50 text-amber-800",
  },
  confirmed: {
    label: "Confirmed",
    className: "border-sky-600/20 bg-sky-50 text-sky-800",
  },
  in_progress: {
    label: "In progress",
    className: "border-indigo-600/20 bg-indigo-50 text-indigo-800",
  },
  completed: {
    label: "Completed",
    className: "border-emerald-600/20 bg-emerald-50 text-emerald-800",
  },
  cancelled: {
    label: "Cancelled",
    className: "border-rose-600/20 bg-rose-50 text-rose-800",
  },
};

export function AppointmentStatusBadge({
  status,
  className,
}: {
  status: AppointmentStatus;
  className?: string;
}) {
  const style = STATUS_STYLES[status];
  return (
    <Badge variant="outline" className={cn(style.className, className)}>
      {style.label}
    </Badge>
  );
}
