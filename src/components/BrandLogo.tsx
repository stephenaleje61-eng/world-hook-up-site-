export function BrandLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="whfg_brand_grad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF3D8D" />
          <stop offset="100%" stopColor="#852DFF" />
        </linearGradient>
      </defs>
      {/* Modern Chat Bubble */}
      <path
        d="M20 4C10.611 4 3 10.674 3 18.906C3 23.225 5.095 27.11 8.438 29.832L6.688 35.424C6.469 36.124 7.182 36.743 7.84 36.433L14.578 33.257C16.298 33.62 18.117 33.813 20 33.813C29.389 33.813 37 27.139 37 18.906C37 10.674 29.389 4 20 4Z"
        fill="url(#whfg_brand_grad)"
      />
      {/* Stylish Heart inside Chat Bubble */}
      <path
        d="M20 26.8C19.65 26.8 19.31 26.67 19.05 26.42C15.16 22.84 12.6 20.47 12.6 17.27C12.6 14.84 14.5 13 16.92 13C18.23 13 19.48 13.62 20 14.58C20.52 13.62 21.77 13 23.08 13C25.5 13 27.4 14.84 27.4 17.27C27.4 20.47 24.84 22.84 20.95 26.42C20.69 26.67 20.35 26.8 20 26.8Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}
