export default function MasterAdminLoading() {
  return (
    <div className="min-h-screen bg-[#10100f] px-5 py-10 text-[#f5f2e9] sm:px-8 lg:px-10">
      <div className="mx-auto max-w-[1440px] animate-pulse space-y-6">
        <div className="h-8 w-40 rounded-lg bg-white/[0.06]" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="h-32 rounded-2xl bg-white/[0.04]" />
          <div className="h-32 rounded-2xl bg-white/[0.04]" />
        </div>
        <div className="h-64 rounded-2xl bg-white/[0.04]" />
      </div>
      <p className="mx-auto mt-6 max-w-[1440px] text-xs text-[#77766e]">در حال خواندن اطلاعات پنل…</p>
    </div>
  );
}
