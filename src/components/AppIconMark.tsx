import React from 'react';

interface AppIconMarkProps {
  variant: number;
  size?: number;
  monochrome?: boolean;
  darkSurface?: boolean;
  className?: string;
}

/**
 * Geometric 2D-to-3D extruded SVG emblem rendered deterministically
 * for wordmark previews and app icon mockups.
 */
export const AppIconMark: React.FC<AppIconMarkProps> = ({
  variant,
  size = 36,
  monochrome = false,
  darkSurface = false,
  className = '',
}) => {
  const primary = monochrome
    ? darkSurface
      ? '#f8fafc'
      : '#0f172a'
    : '#2563eb';
  const secondary = monochrome
    ? darkSurface
      ? '#94a3b8'
      : '#475569'
    : '#60a5fa';
  const soft = monochrome
    ? darkSurface
      ? '#475569'
      : '#cbd5e1'
    : '#dbeafe';

  const v = Math.abs(variant) % 5;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {v === 0 && (
        // Stacked Parallax Planes
        <>
          <path d="M12 24L20 20L28 24L20 28L12 24Z" fill={soft} />
          <path d="M10 19L20 14L30 19L20 24L10 19Z" fill={secondary} fillOpacity="0.85" />
          <path d="M10 14L20 9L30 14L20 19L10 14Z" fill={primary} />
        </>
      )}
      {v === 1 && (
        // Extruded Isometric Cube
        <>
          <path d="M20 7L31 13.5V26.5L20 33L9 26.5V13.5L20 7Z" fill={soft} />
          <path d="M20 7L31 13.5L20 20L9 13.5L20 7Z" fill={primary} />
          <path d="M20 20L31 13.5V26.5L20 33V20Z" fill={secondary} />
          <path d="M9 13.5L20 20V33L9 26.5V13.5Z" fill={primary} fillOpacity="0.82" />
        </>
      )}
      {v === 2 && (
        // Sculpted Relief Frame
        <>
          <rect x="8" y="10" width="17" height="17" rx="3" fill={soft} />
          <rect x="12" y="13" width="17" height="17" rx="3" fill={secondary} fillOpacity="0.7" />
          <rect x="15" y="16" width="17" height="17" rx="3" fill={primary} />
          <path d="M19 24.5L23.5 20L28 24.5L23.5 29L19 24.5Z" fill={darkSurface ? '#0f172a' : '#ffffff'} fillOpacity="0.9" />
        </>
      )}
      {v === 3 && (
        // Optical Prism Cut
        <>
          <path d="M20 6L33 29H7L20 6Z" fill={soft} />
          <path d="M20 6L33 29H20V6Z" fill={secondary} />
          <path d="M20 6L20 29H7L20 6Z" fill={primary} />
          <path d="M20 15L26 26H14L20 15Z" fill={darkSurface ? '#0f172a' : '#ffffff'} fillOpacity="0.22" />
        </>
      )}
      {v === 4 && (
        // Perspective Shift Arch
        <>
          <path d="M9 28L15 11H31L25 28H9Z" fill={soft} />
          <path d="M11 26L16 12H26L21 26H11Z" fill={primary} />
          <path d="M26 12L31 11L25 28L21 26L26 12Z" fill={secondary} />
        </>
      )}
    </svg>
  );
};
