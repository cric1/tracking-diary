import { useId } from 'react';

/** Fine bordure de dentelle : festons et petits jours, répétés sur toute la largeur. */
export function Lace({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden="true" className={className ? `lace ${className}` : 'lace'} width="100%" height="13">
      <defs>
        <pattern id={id} width="18" height="13" patternUnits="userSpaceOnUse">
          <path d="M0 0h18v3.5a9 8.500 0 0 1-18 0z" fill="var(--lace)" stroke="var(--lace-line)" strokeWidth="1" />
          <circle cx="9" cy="7" r="1.700" fill="var(--lace-line)" />
          <circle cx="4.600" cy="4.600" r="0.950" fill="var(--lace-line)" />
          <circle cx="13.400" cy="4.600" r="0.950" fill="var(--lace-line)" />
          <path d="M0 1.200h18" stroke="var(--lace-line)" strokeWidth="0.800" strokeDasharray="1.500 1.500" />
        </pattern>
      </defs>
      <rect width="100%" height="13" fill={`url(#${id})`} />
    </svg>
  );
}
