// Presentation changes with viewport width. Render quality is shared by every screen.
export const quality = {
  antialias: true,
  powerPreference: "high-performance",
} as const;

export function nativeRatio(width: number, height: number, maxTextureSize: number) {
  return Math.min(devicePixelRatio, maxTextureSize / Math.max(width, height));
}
