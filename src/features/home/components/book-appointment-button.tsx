import { CalendarPlus } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";

interface BookAppointmentButtonProps {
  className?: string;
  label?: string;
  size?: "default" | "lg";
}

/**
 * Primary booking action. It routes to the verified specialist catalog, where
 * a doctor is chosen before the protected appointment flow.
 */
export function BookAppointmentButton({
  className,
  label = "Book an Appointment",
  size = "lg",
}: BookAppointmentButtonProps) {
  return (
    <ButtonLink href="/doctors" size={size} className={className}>
      <CalendarPlus aria-hidden="true" />
      {label}
    </ButtonLink>
  );
}
