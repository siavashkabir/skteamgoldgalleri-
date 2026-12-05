type IconProps = { className?: string };

const BASE = "h-5 w-5";

/** آیکون‌های مشترک پنل مادر (یک‌جا، به‌جای تکرار در هر فایل). */
export function DashboardIcon({ className = BASE }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className={className}>
      <rect x="2.5" y="2.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      <rect x="11.5" y="2.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      <rect x="2.5" y="11.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      <rect x="11.5" y="11.5" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function StoreIcon({ className = BASE }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className={className}>
      <path
        d="M3 8v9h14V8M2 5l1-3h14l1 3a3 3 0 0 1-5 2 3 3 0 0 1-6 0 3 3 0 0 1-5-2Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.4"
      />
      <path d="M8 17v-5h4v5" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.4" />
    </svg>
  );
}

export function DatabaseIcon({ className = BASE }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className={className}>
      <ellipse cx="10" cy="4" rx="6.5" ry="2.5" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M3.5 4v6c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5V4m-13 6v6c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-6"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

export function ShieldIcon({ className = BASE }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className={className}>
      <path
        d="M10 2.5 16 5v4.6c0 3.7-2.6 6.5-6 7.9-3.4-1.4-6-4.2-6-7.9V5l6-2.5Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.4"
      />
      <path
        d="m7.5 9.8 1.7 1.7 3.5-3.7"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.4"
      />
    </svg>
  );
}

export function LogoutIcon({ className = BASE }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className={className}>
      <path
        d="M8 3H4.5A1.5 1.5 0 0 0 3 4.5v11A1.5 1.5 0 0 0 4.5 17H8m3-4 3-3-3-3m3 3H7"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function SparkIcon({ className = BASE }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className={className}>
      <path
        d="M10 2.5 11.6 7l4.4 1.6-4.4 1.6L10 14.6 8.4 10.2 4 8.6 8.4 7 10 2.5Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.4"
      />
      <path d="M15.5 14.5 16 16l1.5.5L16 17l-.5 1.5L15 17l-1.5-.5L15 16l.5-1.5Z" fill="currentColor" />
    </svg>
  );
}

export function MenuIcon({ className = BASE }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className={className}>
      <path
        d="M3 5.5h14M3 10h14M3 14.5h14"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.6"
      />
    </svg>
  );
}
