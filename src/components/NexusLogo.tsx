export function NexusLogo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="#071426" stroke="url(#nexusGoldBorder)" strokeWidth="1.2" />
      <path
        d="M11 29V11L20 20L29 11V29"
        stroke="url(#nexusGoldGrad)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="11" cy="11" r="2.4" fill="#D4AF37" />
      <circle cx="29" cy="11" r="2.4" fill="#F5D061" />
      <circle cx="20" cy="20" r="2.8" fill="#FFFFFF" />
      <circle cx="11" cy="29" r="2.4" fill="#F5D061" />
      <circle cx="29" cy="29" r="2.4" fill="#D4AF37" />
      <defs>
        <linearGradient id="nexusGoldGrad" x1="11" y1="11" x2="29" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#D4AF37" />
          <stop offset="0.5" stopColor="#F5D061" />
          <stop offset="1" stopColor="#C59B27" />
        </linearGradient>
        <linearGradient id="nexusGoldBorder" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#D4AF37" stopOpacity="0.55" />
          <stop offset="1" stopColor="#D4AF37" stopOpacity="0.15" />
        </linearGradient>
      </defs>
    </svg>
  );
}
