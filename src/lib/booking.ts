import "server-only";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";

export type BookingInput = {
  tenantId: string;
  tenantSlug: string;
  name: string;
  phone: string;
  service: string;
  date: string;
  time?: string;
  notes?: string;
  source?: "website" | "ai_chat";
  conversationId?: string;
};

export async function createBookingRequest(input: BookingInput) {
  if (
    input.name.length < 2 ||
    input.name.length > 120 ||
    input.phone.length < 5 ||
    input.phone.length > 40 ||
    input.service.length > 160 ||
    (input.notes?.length ?? 0) > 2000 ||
    !isValidDate(input.date) ||
    (input.time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(input.time))
  ) {
    return { error: "اطلاعات رزرو معتبر نیست." } as const;
  }
  const id = crypto.randomUUID();
  try {
    await db.execute({
      sql: `INSERT INTO bookings
              (id, tenant_id, name, phone, service_id, booking_date,
               booking_time, notes, source, conversation_id, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      args: [
        id,
        input.tenantId,
        input.name,
        input.phone,
        input.service || null,
        input.date,
        input.time || null,
        input.notes || null,
        input.source ?? "website",
        input.conversationId ?? null,
      ],
    });
  } catch (error) {
    if (
      input.conversationId &&
      error instanceof Error &&
      /unique/i.test(error.message)
    ) {
      return {
        error: "برای این گفتگو قبلاً یک درخواست رزرو ثبت شده است.",
      } as const;
    }
    throw error;
  }
  revalidatePath(`/${input.tenantSlug}`);
  revalidatePath("/admin/bookings");
  return { id } as const;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    date >= today
  );
}
