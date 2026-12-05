import Link from "next/link";
import { signOut } from "../actions";

type MasterShellProps = {
  accountEmail: string;
  children: React.ReactNode;
};

function DashboardIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-5 w-5">
      <rect x="2.5" y="2.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      <rect x="11.5" y="2.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      <rect x="2.5" y="11.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      <rect x="11.5" y="11.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function StoreIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-5 w-5">
      <path d="M3 8v9h14V8M2 5l1-3h14l1 3a3 3 0 0 1-5 2 3 3 0 0 1-6 0 3 3 0 0 1-5-2Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.4" />
      <path d="M8 17v-5h4v5" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.4" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-5 w-5">
      <path d="M10 2.5 16 5v4.6c0 3.7-2.6 6.5-6 7.9-3.4-1.4-6-4.2-6-7.9V5l6-2.5Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.4" />
      <path d="m7.5 9.8 1.7 1.7 3.5-3.7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.4" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-5 w-5">
      <path d="M8 3H4.5A1.5 1.5 0 0 0 3 4.5v11A1.5 1.5 0 0 0 4.5 17H8m3-4 3-3-3-3m3 3H7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </svg>
  );
}

const navItems = [
  { href: "#overview", label: "نمای کلی", icon: <DashboardIcon /> },
  { href: "#tenants", label: "فروشگاه‌ها", icon: <StoreIcon /> },
  { href: "/master-admin/tools", label: "ابزارهای من", icon: "◈" },
  { href: "/master-admin/system-guide", label: "راهنمای سامانه", icon: "◉" },
  { href: "/master-admin/ai-sections", label: "هوش مصنوعی بخش‌ها", icon: "✦" },
];

export default function MasterShell({ accountEmail, children }: MasterShellProps) {
  return (
    <div className="min-h-screen bg-[#10100f] text-[#f5f2e9]">
      <div className="flex min-h-screen">
        <aside className="hidden w-[260px] shrink-0 flex-col border-l border-white/[0.07] bg-[#151514] px-5 py-7 lg:flex">
          <Link className="mb-12 flex items-center gap-3 px-2" href="/master-admin">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#e2c16d]/30 bg-[#d6ad56]/10 text-xl font-semibold text-[#e2c16d]">
              SK
            </span>
            <span>
              <span className="block text-sm font-semibold">پنل مستر ادمین</span>
              <span className="mt-1 block text-[10px] tracking-[0.18em] text-[#77766e]">
                SK TEAM PLATFORM
              </span>
            </span>
          </Link>

          <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.16em] text-[#77766e]">
            فضای مدیریت
          </p>
          <nav aria-label="منوی اصلی" className="space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-[#9c9a90] transition hover:bg-white/[0.04] hover:text-[#f5f2e9]"
                href={item.href}
              >
                <span className="flex h-5 w-5 items-center justify-center">{item.icon}</span>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-auto rounded-2xl border border-[#d6ad56]/10 bg-[#d6ad56]/[0.04] p-4">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[#d6ad56]/10 text-[#d6ad56]">
              <ShieldIcon />
            </div>
            <p className="text-xs font-medium text-[#e8dfc7]">فضای مدیریت مرکزی</p>
            <p className="mt-1.5 text-[11px] leading-5 text-[#898578]">
              تنظیمات هوش مصنوعی فقط در این پنل مرکزی انجام می‌شود؛ فروشگاه‌ها فقط مصرف‌کننده‌اند.
            </p>
          </div>

          <form action={signOut} className="mt-5">
            <button className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-[#9c9a90] transition hover:bg-white/[0.04] hover:text-[#f5f2e9]">
              <LogoutIcon />
              خروج از حساب
            </button>
          </form>
        </aside>

        <div className="flex min-h-screen flex-1 flex-col">
          <details className="lg:hidden">
            <summary className="flex cursor-pointer items-center justify-between border-b border-white/[0.07] bg-[#151514] px-5 py-4 text-sm font-medium text-[#f5f2e9]">
              <span>منوی پنل مستر ادمین</span>
              <span className="text-[#d6ad56]">☰</span>
            </summary>
            <nav aria-label="منوی موبایل" className="space-y-1 border-b border-white/[0.07] bg-[#151514] px-5 py-3">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#9c9a90] transition hover:bg-white/[0.04] hover:text-[#f5f2e9]"
                  href={item.href}
                >
                  <span className="flex h-5 w-5 items-center justify-center">{item.icon}</span>
                  {item.label}
                </Link>
              ))}
              <form action={signOut} className="pt-2">
                <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-[#9c9a90] transition hover:bg-white/[0.04] hover:text-[#f5f2e9]">
                  <LogoutIcon />
                  خروج از حساب
                </button>
              </form>
            </nav>
          </details>

          <header className="flex min-h-[76px] items-center justify-between border-b border-white/[0.07] px-5 sm:px-8 lg:px-10">
            <div>
              <p className="text-sm font-semibold text-[#e9e5db]">پنل مستر ادمین</p>
              <p className="mt-1 text-[11px] text-[#77766e]">
                تنظیمات مرکزی پلتفرم SK Team
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-left text-xs text-[#9c9a90] sm:block">{accountEmail}</span>
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d6ad56]/25 bg-[#d6ad56]/10 text-sm font-semibold text-[#e2c16d]">
                {accountEmail.slice(0, 1).toUpperCase()}
              </span>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1440px] flex-1 px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
