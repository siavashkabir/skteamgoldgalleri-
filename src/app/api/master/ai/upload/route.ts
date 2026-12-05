import { getSuperAdminContext } from "@/lib/admin-context";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await getSuperAdminContext();
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return Response.json({ error: "فایل ارسال نشده است." }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return Response.json({ error: "حداکثر حجم فایل ۵ مگابایت است." }, { status: 413 });
    }

    if (file.type.startsWith("image/")) {
      const buffer = await file.arrayBuffer();
      const base64 = Buffer.from(buffer).toString("base64");
      const dataUrl = `data:${file.type};base64,${base64}`;
      return Response.json({ url: dataUrl, name: file.name, type: file.type });
    }

    if (
      file.type.startsWith("text/") ||
      file.name.endsWith(".txt") ||
      file.name.endsWith(".json") ||
      file.name.endsWith(".csv") ||
      file.name.endsWith(".md")
    ) {
      const text = await file.text();
      return Response.json({
        url: `data:text/plain;base64,${Buffer.from(text).toString("base64")}`,
        name: file.name,
        type: file.type || "text/plain",
        content: text.slice(0, 5000),
      });
    }

    return Response.json({
      url: `data:${file.type};base64,`,
      name: file.name,
      type: file.type,
      note: "فایل ذخیره شد اما محتوای آن قابل پردازش نیست.",
    });
  } catch (error) {
    console.error("File upload failed", error);
    return Response.json({ error: "آپلود انجام نشد." }, { status: 500 });
  }
}
