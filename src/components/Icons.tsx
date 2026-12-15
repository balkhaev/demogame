import type { ReactNode } from 'react';

const glyphs = {
  bolt: <path d="M13.5 2 4.8 13h6.6l-1 9L19.2 11h-6.6z" fill="currentColor" strokeLinejoin="round" />,
  sound: <><path d="M4 10v4h4l4 4V6l-4 4z" /><path d="M15 9a4 4 0 0 1 0 6m2.5-8a7 7 0 0 1 0 10" /></>,
  muted: <><path d="M4 10v4h4l4 4V6l-4 4z" /><path d="m15.5 9.5 5 5m0-5-5 5" /></>,
  restart: <><path d="M5 10a7 7 0 1 1 1 7M5 5v5h5" /></>,
  fuel: <><path d="M4 21V4h10v17M3 21h12M6 7h6v5H6zm8 7h2v3a2 2 0 0 0 4 0v-6l-3-3" /><path d="m18 9 2 2" /></>,
  next: <path d="M4 12h15m-5-5 5 5-5 5" />,
  back: <path d="M19 12H4m5 5-5-5 5-5" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  scrap: <><path d="m12 2 8 5v10l-8 5-8-5V7z" /><path d="m12 7 4 2.5v5L12 17l-4-2.5v-5z" /></>,
  wrench: <path d="M13 8a5 5 0 0 0 6 6l-6-6Zm6 6a5 5 0 0 0 1-7l-4 4-3-3 4-4a5 5 0 0 0-7 6l-6 6a2.1 2.1 0 0 0 3 3l6-6" />,
  flag: <><path d="M5 22V3m0 1h14l-2.5 4 2.5 4H5" /><path d="M9 4v4H5m8-4v4h4m-8 0v4h4V8" /></>,
  engine: <><path d="M6 7h10l3 4v7H7l-3-3V9h2zm5 0V4m-4 0h8M4 12H2m0-3v6m17-3h3m0-3v6" /><path d="m12 9-3 4h3l-1 3 4-5h-3z" /></>,
  bumper: <><path d="M3 6h18l-3 11H6zM5 11h14M8 6l-2 5m7-5-2 5m7-5-2 5M8 17v3m8-3v3" /></>,
  nitro: <><path d="M9 7h6l3 4v7l-2 2H8l-2-2v-7zM10 7V4h4v3M10 16l4-5m-4 5h4" /><path d="M4 13H2m20 0h-2" /></>,
  left: <path d="m14 5-7 7 7 7" />,
  right: <path d="m10 5 7 7-7 7" />,
  up: <path d="M12 19V5m-6 6 6-6 6 6" />,
} satisfies Record<string, ReactNode>;

export function Icon({ name, size = 20 }: { name: keyof typeof glyphs; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{glyphs[name]}</svg>;
}
