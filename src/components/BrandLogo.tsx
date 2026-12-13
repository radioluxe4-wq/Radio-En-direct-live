interface BrandLogoProps {
  className?: string;
  size?: number;
}

export function BrandLogo({ className = '', size = 34 }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        width="64"
        height="64"
        rx="16"
        className="fill-slate-900 dark:fill-slate-100"
      />
      <path
        d="M18 42C14.134 38.134 12 33.208 12 28C12 22.792 14.134 17.866 18 14"
        className="stroke-white dark:stroke-slate-900"
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.4"
      />
      <path
        d="M46 42C49.866 38.134 52 33.208 52 28C52 22.792 49.866 17.866 46 14"
        className="stroke-white dark:stroke-slate-900"
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.4"
      />
      <path
        d="M23.5 36.5C21.147 34.147 19.8 31.148 19.8 28C19.8 24.852 21.147 21.853 23.5 19.5"
        className="stroke-white dark:stroke-slate-900"
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.82"
      />
      <path
        d="M40.5 36.5C42.853 34.147 44.2 31.148 44.2 28C44.2 24.852 42.853 21.853 40.5 19.5"
        className="stroke-white dark:stroke-slate-900"
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.82"
      />
      <circle cx="32" cy="28" r="6.2" fill="#E11D48" />
      <path
        d="M32 34.5V50"
        className="stroke-white dark:stroke-slate-900"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M25 50H39"
        className="stroke-white dark:stroke-slate-900"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
