type StatCard = {
  title: string;
  value: number;
  subtitle: string;
};

type Props = {
  cards: StatCard[];
};

export function StatsGrid({ cards }: Props) {
  return (
    <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <article
          key={card.title}
          className="rounded-2xl border border-white/[0.07] bg-[#151514] p-5"
        >
          <p className="text-xs text-[#929085]">{card.title}</p>
          <p className="mt-2 text-2xl font-semibold text-[#f5f2e9]">
            {card.value.toLocaleString("fa-IR")}
          </p>
          <p className="mt-1 text-[11px] text-[#77766e]">{card.subtitle}</p>
        </article>
      ))}
    </section>
  );
}
