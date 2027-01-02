export const AVATARS = [
  "🦜",
  "🦋",
  "🐸",
  "🦎",
  "🐒",
  "🦥",
  "🐦",
  "🦆",
  "🦢",
  "🦚",
  "🌺",
  "🌸",
];

export const TEAM_COLORS = [
  {
    name: "green",
    bg: "bg-green-500",
    text: "text-green-700 dark:text-green-400",
    light: "bg-green-50 dark:bg-green-900/20",
  },
  {
    name: "blue",
    bg: "bg-blue-500",
    text: "text-blue-700 dark:text-blue-400",
    light: "bg-blue-50 dark:bg-blue-900/20",
  },
  {
    name: "orange",
    bg: "bg-orange-500",
    text: "text-orange-700 dark:text-orange-400",
    light: "bg-orange-50 dark:bg-orange-900/20",
  },
  {
    name: "purple",
    bg: "bg-purple-500",
    text: "text-purple-700 dark:text-purple-400",
    light: "bg-purple-50 dark:bg-purple-900/20",
  },
];

export function teamColor(name: string) {
  return TEAM_COLORS.find((color) => color.name === name) ?? TEAM_COLORS[0];
}
