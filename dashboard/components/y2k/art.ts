// Artwork for the Y2K look: optimised copies of the Figma exports, each with a dark and a
// light version at public/art/<name>-<theme>.webp. The silk backgrounds are set in globals.css.
export const ART = {
  mark: { width: 160, height: 160 },
  wordmark: { width: 480, height: 100 },
  sparkle: { width: 176, height: 176 },
  star: { width: 300, height: 707 },
  orbit: { width: 860, height: 1274 },
  "orbit-events": { width: 862, height: 889 },
  flower: { width: 480, height: 498 },
  squiggle: { width: 560, height: 171 },
} as const;

export type ArtName = keyof typeof ART;

export function artSrc(name: ArtName, theme: "light" | "dark"): string {
  return `/art/${name}-${theme}.webp`;
}
