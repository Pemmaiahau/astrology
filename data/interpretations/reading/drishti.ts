import { norm360 } from "@/utils/astrology/math";
import type { PlanetId } from "@/utils/astrology/types";

/** Sphuta drishti in virupas (BPHS), with the special aspects at full strength. */
export function virupas(id: PlanetId, from: number, to: number): number {
  const a = norm360(to - from);
  let v = 0;
  if (a >= 30 && a < 60) v = (a - 30) / 2;
  else if (a >= 60 && a < 90) v = a - 60 + 15;
  else if (a >= 90 && a < 120) v = (120 - a) / 2 + 30;
  else if (a >= 120 && a < 150) v = 150 - a;
  else if (a >= 150 && a < 180) v = (a - 150) * 2;
  else if (a >= 180 && a < 300) v = (300 - a) / 2;
  const near = (x: number) => Math.abs(a - x) <= 15;
  if (id === "Ma" && (near(90) || near(210))) v = Math.max(v, 60 - Math.abs(a - (near(90) ? 90 : 210)) * 2);
  if ((id === "Ju" || id === "Ra" || id === "Ke") && (near(120) || near(240))) v = Math.max(v, 60 - Math.abs(a - (near(120) ? 120 : 240)) * 2);
  if (id === "Sa" && (near(60) || near(270))) v = Math.max(v, 60 - Math.abs(a - (near(60) ? 60 : 270)) * 2);
  return Math.max(0, Math.min(60, v));
}

export function strengthWord(v: number): string {
  return v >= 52 ? "full" : v >= 37 ? "three-quarter" : v >= 22 ? "half" : "quarter";
}
