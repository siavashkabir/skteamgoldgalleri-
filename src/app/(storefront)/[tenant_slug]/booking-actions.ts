"use server";

import { getStoreBySlug } from "@/lib/storefront-data";
import { hasTenantModule } from "@/lib/tenant-modules";
import type { AdminActionState } from "@/app/admin/action-state";
import { createBookingRequest } from "@/lib/booking";

export async function createBooking(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const tenantSlug = readText(formData, "tenant_slug");
  const name = readText(formData, "name");
  const phone = readText(formData, "phone");
  const serviceId = readText(formData, "service_id");
  const bookingDate = readText(formData, "booking_date");
  const store = await getStoreBySlug(tenantSlug);
  if (
    !store ||
    (!hasTenantModule(store.enabledModules, "booking") &&
      !hasTenantModule(store.enabledModules, "tourism"))
  ) {
    return { error: "امکان ثبت درخواست در این فروشگاه فعال نیست." };
  }
  const result = await createBookingRequest({
    tenantId: store.id,
    tenantSlug: store.slug,
    name,
    phone,
    service: serviceId,
    date: bookingDate,
    source: "website",
  });
  if ("error" in result) return { error: result.error };
  return { success: "درخواست شما ثبت شد؛ فروشگاه برای هماهنگی با شما تماس می‌گیرد." };
}

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}
