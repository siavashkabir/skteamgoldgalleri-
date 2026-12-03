import Link from "next/link";
import CustomOrderForm from "@/app/profile/custom-order-form";

export default function CustomOrderContent({
  returnPath,
}: {
  returnPath: string;
}) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
      <nav className="mb-6 text-xs text-[var(--color-muted)]">
        <Link className="hover:text-[var(--color-primary)]" href="/">فروشگاه</Link>
        <span aria-hidden="true"> / </span>
        <span className="text-[var(--color-muted)]">سفارش اختصاصی</span>
      </nav>
      <section className="rounded-2xl border border-[var(--color-primary)]/20 bg-[var(--color-surface)] p-5 sm:p-8">
        <p className="text-xs font-medium text-[var(--color-primary)]">طراحی متناسب با سلیقه شما</p>
        <h1 className="mt-2 text-2xl font-semibold">سفارش اختصاصی</h1>
        <p className="mb-6 mt-2 text-sm leading-7 text-[var(--color-muted)]">
          تصویر طرح دلخواه و توضیحات خود را ارسال کنید تا برای بررسی و هماهنگی با شما تماس بگیریم.
        </p>
        <CustomOrderForm returnPath={returnPath} />
      </section>
    </div>
  );
}
