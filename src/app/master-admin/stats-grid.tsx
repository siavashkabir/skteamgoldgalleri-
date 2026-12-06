import { MasterStats } from "./master-stats";

type StatCard = {
  title: string;
  value: number;
  subtitle: string;
};

type Props = {
  cards: StatCard[];
};

/**
 * آمار پنل مرکزی: کارت تعداد فروشگاه‌های ثبت‌شده به همراه کارت پایگاه داده‌ای که
 * اطلاعات فروشگاه‌ها از آن خوانده می‌شود.
 */
export function StatsGrid({ cards }: Props) {
  return <MasterStats tenantCount={cards[0]?.value ?? 0} />;
}
