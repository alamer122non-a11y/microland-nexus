export function NexusLogo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <img
      src="/media/branding/nexus-logo.png"
      alt="MICRO LAND NEXUS"
      width={256}
      height={256}
      loading="eager"
      decoding="async"
      className={`${className} object-contain shrink-0`}
    />
  );
}
