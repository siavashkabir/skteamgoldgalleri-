export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  return Response.json(
    { error: "آزمایش ارائه‌دهنده فقط از پنل مدیریت مادر مجاز است." },
    { status: 403 },
  );
}
