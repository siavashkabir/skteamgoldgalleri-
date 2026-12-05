import Link from "next/link";

export type ToolRow = {
  id: string;
  name: string;
  url: string;
  icon: string;
};

type Props = {
  tools?: ToolRow[];
  onToolSelect?: () => void;
};

export function ToolsGrid({ tools = [] }: Props) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-base font-semibold">ابزارهای من</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tools.length === 0 ? (
          <Link
            href="/master-admin/tools"
            className="col-span-full rounded-2xl border border-white/[0.07] bg-[#151514] p-5 text-center transition hover:border-[#d6ad56]/30"
          >
            <p className="text-sm font-medium text-[#e9e5db]">ابزاری ثبت نشده</p>
            <p className="mt-1 text-xs text-[#929085]">برای مدیریت ابزارها کلیک کنید</p>
          </Link>
        ) : (
          tools.map((tool) => (
            <Link
              key={tool.id}
              href={tool.url}
              target="_blank"
              rel="noreferrer"
              className="rounded-2xl border border-white/[0.07] bg-[#151514] p-5 transition hover:border-[#d6ad56]/30"
            >
              <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#d6ad56]/10 text-[#d6ad56]">
                {tool.icon || "◈"}
              </div>
              <p className="text-sm font-medium text-[#e9e5db]">{tool.name}</p>
              <p className="mt-1 truncate text-[11px] text-[#77766e]">{tool.url}</p>
            </Link>
          ))
        )}
      </div>
    </section>
  );
}
