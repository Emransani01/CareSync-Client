import type { Metadata } from "next";

import { RequireAuth } from "@/components/auth/require-auth";
import { BookingEntry } from "@/features/appointments/components/booking-entry";

export const metadata: Metadata = { title: "Book an appointment" };

export default function AppointmentsPage() {
  return (
    <RequireAuth allowedRoles={["patient"]}>
      <BookingEntry />
    </RequireAuth>
  );
}
