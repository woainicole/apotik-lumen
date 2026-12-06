export function ProductPlaceholder({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <svg
      viewBox="0 0 200 150"
      role="img"
      aria-label={`Ilustrasi ${name}`}
      className={`h-full w-full ${className ?? ""}`}
    >
      <rect x="0" y="0" width="200" height="150" fill="transparent" />
      <circle cx="100" cy="75" r="44" fill="rgba(15,15,14,.08)" />
      <rect x="78" y="58" width="44" height="34" rx="8" fill="rgba(15,15,14,.82)" />
      <rect x="96" y="44" width="8" height="62" rx="4" fill="rgba(15,15,14,.82)" />
      <text
        x="100"
        y="132"
        textAnchor="middle"
        fontSize="13"
        fontWeight="700"
        fill="rgba(15,15,14,.55)"
        fontFamily="Arial, sans-serif"
        letterSpacing="1"
      >
        {initials}
      </text>
    </svg>
  );
}
