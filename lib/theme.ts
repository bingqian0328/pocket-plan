// Resolve the original palette at render time so existing cloud/device records
// receive the new theme without rewriting a user's saved data.
export const HONEY_COLORS = ["#F9E076", "#FFC107", "#895129", "#B9A45E", "#D8B96B", "#C9C08C", "#AA8E59"];
export const HONEY_COLOR_NAMES = ["Beeswax", "Golden honey", "Warm brown", "Amber", "Sand", "Soft olive", "Caramel"];
const legacyColors: Record<string, string> = {
  "#a09beb": HONEY_COLORS[0], "#75a0cb": HONEY_COLORS[1],
  "#e7ac72": HONEY_COLORS[2], "#7bbba9": HONEY_COLORS[3],
  "#d497ba": HONEY_COLORS[4], "#83bacb": HONEY_COLORS[5],
  "#a9bb7b": HONEY_COLORS[6], "#8db89e": HONEY_COLORS[1],
  "#aaa2d9": HONEY_COLORS[0], "#d7ac72": HONEY_COLORS[2],
};
export function themeColor(color?: string) {
  return color ? legacyColors[color.toLowerCase()] ?? color : HONEY_COLORS[1];
}
