import {
  getMyAppointment,
  listMyAppointments,
  type AppointmentDto,
  type AppointmentListQuery,
} from "@/lib/api/appointments";
import {
  fetchOperator,
  type OperatorListItem,
} from "@/lib/api/discovery";
import {
  listMyPayments,
  type PaymentDto,
} from "@/lib/api/payments";
import type { ApiPagination } from "@/lib/api/pagination";

export interface AppointmentWithOperator {
  appointment: AppointmentDto;
  operator: OperatorListItem | null;
}

export interface PaymentWithContext {
  payment: PaymentDto;
  appointment: AppointmentDto;
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/**
 * Loads the patient's appointments and enriches them with public operator
 * profiles. A missing operator profile degrades to null rather than failing
 * the whole list.
 */
export async function loadAppointmentsWithOperators(
  query: AppointmentListQuery,
  accessToken: string,
  signal: AbortSignal,
): Promise<{ items: AppointmentWithOperator[]; pagination: ApiPagination }> {
  const result = await listMyAppointments(query, accessToken, { signal });
  const uniqueOperatorIds = [...new Set(result.items.map((item) => item.operatorId))];
  const operators = await Promise.all(
    uniqueOperatorIds.map(async (operatorId) => {
      try {
        return await fetchOperator(operatorId, { signal });
      } catch (error) {
        if (isAbortError(error)) {
          throw error;
        }
        return null;
      }
    }),
  );
  const byId = new Map(
    operators
      .filter((operator): operator is OperatorListItem => operator !== null)
      .map((operator) => [operator.id, operator]),
  );
  return {
    items: result.items.map((appointment) => ({
      appointment,
      operator: byId.get(appointment.operatorId) ?? null,
    })),
    pagination: result.pagination,
  };
}

export interface PatientPaymentHistoryPage {
  items: PaymentWithContext[];
  pagination: ApiPagination;
}

/**
 * Loads one Server-paginated payment-history page and resolves the appointment
 * context needed for each receipt. Both endpoints enforce patient ownership
 * from the bearer token.
 */
export async function loadPatientPaymentHistoryPage(
  page: number,
  limit: number,
  accessToken: string,
  signal: AbortSignal,
): Promise<PatientPaymentHistoryPage> {
  const result = await listMyPayments({ page, limit }, accessToken, { signal });
  const appointmentIds = [
    ...new Set(result.items.map((payment) => payment.appointmentId)),
  ];
  const appointments = await Promise.all(
    appointmentIds.map((appointmentId) =>
      getMyAppointment(appointmentId, accessToken, { signal }),
    ),
  );
  const appointmentsById = new Map(
    appointments.map((appointment) => [appointment.id, appointment]),
  );
  return {
    items: result.items.map((payment) => {
      const appointment = appointmentsById.get(payment.appointmentId);
      if (!appointment) {
        throw new Error("A payment's appointment details could not be loaded.");
      }
      return { payment, appointment };
    }),
    pagination: result.pagination,
  };
}
