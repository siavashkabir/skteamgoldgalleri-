export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return forbidden();
}

export async function PATCH() {
  return forbidden();
}

function forbidden() {
  return Response.json(
    { error: "تنظیمات هوش مصنوعی فقط از پنل مدیریت مادر قابل تغییر است." },
    { status: 403 },
  );
}
