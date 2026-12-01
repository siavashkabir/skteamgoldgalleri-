import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { randomUUID } from "node:crypto";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null) as { phone?: string; tenantId?: string } | null;
  const phone = String(body?.phone ?? "").replace(/[^\d]/g,"");
  const tenantId = String(body?.tenantId ?? "");
  if (!/^09\d{9}$/.test(phone) || !tenantId) {
    return NextResponse.json({ error:"شماره موبایل معتبر نیست." }, { status:400 });
  }
  const tenant = await db.execute({
    sql:"SELECT id FROM tenants WHERE id=?",
    args:[tenantId],
  });
  if (!tenant.rows.length) return NextResponse.json({ error:"فروشگاه پیدا نشد." }, { status:404 });
  const settings = await db.execute({
    sql:"SELECT sms_enabled, sms_api_key, otp_template FROM tenant_settings WHERE tenant_id=?",
    args:[tenantId],
  });
  const row = settings.rows[0];
  if (!row || Number(row.sms_enabled)!==1 || !row.sms_api_key) {
    return NextResponse.json({ error:"ورود با پیامک برای این فروشگاه فعال نیست." }, { status:400 });
  }
  const code = String(Math.floor(100000 + Math.random()*900000));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  const codeHash = Array.from(new Uint8Array(digest)).map((byte)=>byte.toString(16).padStart(2,"0")).join("");
  await db.execute({
    sql:`INSERT INTO otp_codes (id, tenant_id, phone, code_hash, expires_at)
         VALUES (?, ?, ?, ?, datetime('now', '+5 minutes'))`,
    args:[randomUUID(), tenantId, phone, codeHash],
  });
  const template = row.otp_template ? String(row.otp_template).replace("{code}", code) : code;
  try {
    await fetch(
      `https://api.kavenegar.com/v1/${encodeURIComponent(String(row.sms_api_key))}/sms/send.json`,
      {
        method:"POST",
        headers:{"Content-Type":"application/x-www-form-urlencoded"},
        body:new URLSearchParams({receptor:phone, message:template}),
      },
    );
  } catch {
    return NextResponse.json({ error:"ارسال پیامک انجام نشد." }, { status:502 });
  }
  return NextResponse.json({ success:true });
}

export async function PUT(request: NextRequest) {
  const body = await request.json().catch(() => null) as { phone?: string; code?: string; tenantId?: string } | null;
  const phone = String(body?.phone ?? "").replace(/[^\d]/g,"");
  const code = String(body?.code ?? "").trim();
  const tenantId = String(body?.tenantId ?? "");
  if (!/^09\d{9}$/.test(phone) || !/^\d{6}$/.test(code) || !tenantId) {
    return NextResponse.json({ error:"اطلاعات ورود معتبر نیست." }, { status:400 });
  }
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  const codeHash = Array.from(new Uint8Array(digest)).map((byte)=>byte.toString(16).padStart(2,"0")).join("");
  const result = await db.execute({
    sql:`SELECT id FROM otp_codes
         WHERE tenant_id=? AND phone=? AND code_hash=? AND used=0
           AND expires_at > datetime('now')
         ORDER BY created_at DESC LIMIT 1`,
    args:[tenantId, phone, codeHash],
  });
  if (!result.rows.length) return NextResponse.json({ error:"کد واردشده معتبر یا منقضی شده است." }, { status:401 });
  await db.execute({
    sql:"UPDATE otp_codes SET used=1 WHERE id=?",
    args:[String(result.rows[0].id)],
  });
  return NextResponse.json({ success:true });
}
