export const EASE_OUT = [0.23, 1, 0.32, 1] as const;
export const EASE_SNAPPY = [0.22, 1, 0.36, 1] as const;

export const SPRING_LAYOUT = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 0.7,
} as const;

export const SPRING_SWAP = {
  type: "spring",
  stiffness: 460,
  damping: 30,
} as const;

export const SPRING_PRESS = {
  type: "spring",
  stiffness: 520,
  damping: 26,
} as const;
