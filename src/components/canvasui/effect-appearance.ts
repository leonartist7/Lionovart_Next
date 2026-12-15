export type EffectAppearance = {
  color: string | null;
  speed: number;
  opacity: number;
};

export function effectColor(color: string): [number, number, number] {
  return [
    Number.parseInt(color.slice(1, 3), 16) / 255,
    Number.parseInt(color.slice(3, 5), 16) / 255,
    Number.parseInt(color.slice(5, 7), 16) / 255,
  ];
}
