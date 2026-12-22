import {
  listMyAppointments,
  type AppointmentDto,
  type AppointmentListQuery,
} from "@/lib/api/appointments";
import {
  fetchOperator,
  type OperatorListItem,
} from "@/lib/api/discovery";
import {
  listPaymentsForAppointment,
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

/**
 * There is no global patient-payment endpoint, so payment history is assembled
 * from the patient's own appointments and each appointment's payment list.
 */
export async function loadPaymentsForAppointments(
  appointments: readonly AppointmentDto[],
  accessToken: string,
  signal: AbortSignal,
): Promise<PaymentWithContext[]> {
  const grouped = await Promise.all(
    appointments.map(async (appointment) => {
      const payments = await listPaymentsForAppointment(
        appointment.id,
        accessToken,
        { signal },
      );
      return payments.map((payment) => ({ payment, appointment }));
    }),
  );
  return grouped
    .flat()
    .sort((left, right) =>
      right.payment.createdAt.localeCompare(left.payment.createdAt),
    );
}
