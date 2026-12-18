import type { PlanetId } from "@/utils/astrology/types";
import { isWeakDignity, lordOf, name, ord, planet, vargaPos, type ReadingContext } from "./reading/context";
import { HEALTH_GATE, healthFactors, illnessGate } from "./reading/health";
import { judgeGated } from "./reading/gates";
import { houseState, planetState, type VerdictLevel } from "./reading/judge";
import { marriageFactors, marriageGate } from "./reading/marriage";
import type { LifeEventKey } from "./lifeEventRules";

/**
 * Natal gates for the adverse life events.
 *
 * The timing engine's natal promise for an adversity measures how strong the
 * 6th, 8th and 12th are — and a strong dusthana protects (the classical
 * reading of a strong 6th is victory over disease and enemies), so it cannot
 * say whether the adversity is promised. Without a gate every chart received
 * divorce, illness and accident windows. These gates ask the question the
 * tradition asks instead: does the birth chart actually carry the affliction?
 *
 * The thresholds reuse the chart reading's own judgements (the same
 * `marriageFactors` / `healthFactors` weighing and cut-offs the Interpretation
 * tab prints), so the Life Events tab can never show a divorce window under a
 * marriage the reading calls well-promised.
 */

export interface EventGate {
  allowed: boolean;
  /** One sentence for the caveat list: why it is shown or withheld. */
  why: string;
  /** Cap on windows when shown. */
  maxWindows?: number;
}

/** The same gated verdicts reading/marriage.ts and reading/health.ts print. */
export function marriageLevel(rc: ReadingContext): VerdictLevel {
  return judgeGated(rc, marriageFactors(rc), marriageGate(rc)).level;
}
export function healthLevel(rc: ReadingContext): VerdictLevel {
  return judgeGated(rc, healthFactors(rc), HEALTH_GATE).level;
}

const NATURAL_MALEFICS: PlanetId[] = ["Su", "Ma", "Sa", "Ra", "Ke"];

/** Afflicted in the Rashi AND the Navamsa — the classical double test. */
function afflictedD1D9(rc: ReadingContext, id: PlanetId): boolean {
  const d9 = vargaPos(rc, id, "D9");
  return planetState(rc, id).grade === "weak" && !!d9 && isWeakDignity(d9.dignity);
}

/** Separation signatures; empty when the chart shows none. */
export function separationSignatures(rc: ReadingContext): string[] {
  const out: string[] = [];
  // The 2nd from the Upapada sustains the marriage; a malefic there breaks it
  // (Jaimini Sutras 4.1).
  if (rc.jaimini) {
    const second = (rc.jaimini.upapada + 1) % 12;
    const mal = rc.chart.planets.filter((p) => p.sign === second && NATURAL_MALEFICS.includes(p.id)).map((p) => p.id);
    if (mal.length) out.push(`${mal.map(name).join(" and ")} in the 2nd from the Upapada, the house that sustains the marriage`);
  }
  const l7 = lordOf(rc, 7);
  for (const id of [...new Set<PlanetId>([l7, "Ve"])]) {
    if (afflictedD1D9(rc, id)) {
      out.push(`${name(id)}${id === l7 ? ", the 7th lord," : ""} is afflicted in both the Rashi and the Navamsa`);
    }
  }
  const p7 = planet(rc, l7);
  for (const h of [6, 12]) {
    const l = lordOf(rc, h);
    const pl = planet(rc, l);
    if (l !== l7 && p7 && pl && pl.sign === p7.sign) {
      out.push(`the 7th lord ${name(l7)} is joined by ${name(l)}, lord of the ${ord(h)}`);
    }
  }
  return out;
}

/** Accident signatures: Mars, Rahu or Saturn in the 8th; Mars or Rahu with the Lagna lord or the Moon. */
export function accidentSignatures(rc: ReadingContext): string[] {
  const out: string[] = [];
  const in8 = rc.chart.planets.filter((p) => p.house === 8 && (["Ma", "Ra", "Sa"] as PlanetId[]).includes(p.id)).map((p) => p.id);
  if (in8.length) out.push(`${in8.map(name).join(" and ")} in the 8th`);
  const l1 = lordOf(rc, 1);
  for (const target of [...new Set<PlanetId>([l1, "Mo"])]) {
    const t = planet(rc, target);
    if (!t) continue;
    const hit = (["Ma", "Ra"] as PlanetId[]).filter((m) => m !== target && planet(rc, m)?.sign === t.sign);
    if (hit.length) out.push(`${hit.map(name).join(" and ")} joined with ${target === l1 ? `the Lagna lord ${name(l1)}` : "the Moon"}`);
  }
  return out;
}

/**
 * Gates for every adverse event the catalogue times. Events not listed here
 * are not gated.
 */
export function adversityGates(rc: ReadingContext): Partial<Record<LifeEventKey, EventGate>> {
  const gates: Partial<Record<LifeEventKey, EventGate>> = {};

  // --- Divorce and remarriage --------------------------------------------
  // Shown only when the marriage reading is weak AND the chart carries a
  // classical separation signature; remarriage presupposes an ending, so it
  // follows the same gate (and, like divorce, is searched only after the
  // first marriage window — see lifeEvents.ts).
  const ml = marriageLevel(rc);
  const sep = separationSignatures(rc);
  const word = ml === "strong" ? "strong" : ml === "good" ? "good" : ml;
  gates.divorce =
    ml === "weak" && sep.length
      ? {
          allowed: true,
          maxWindows: 2,
          why: `Separation periods are shown because the marriage reading is weak and the chart carries a separation signature (${sep[0]}). They are only searched after the first marriage window.`,
        }
      : {
          allowed: false,
          why:
            ml === "weak"
              ? "No separation periods are shown: the marriage reading is weak, but the chart carries none of the classical separation signatures (a malefic in the 2nd from the Upapada, the 7th lord or Venus afflicted in both Rashi and Navamsa, or the 7th lord joined with the 6th or 12th lord)."
              : `No separation periods are shown: the marriage reading is ${word}, and only a weak marriage promise with a separation signature is read as timing an ending.`,
        };
  gates.remarriage = gates.divorce.allowed
    ? { allowed: true, maxWindows: 2, why: "Remarriage periods are shown because separation is indicated; they are searched only after the first marriage window." }
    : { allowed: false, why: "No remarriage periods are shown, because the chart does not indicate a separation." };

  // --- Illness --------------------------------------------------------------
  const hl = healthLevel(rc);
  gates.illness = illnessGate(rc, hl);

  // --- Accident -------------------------------------------------------------
  const acc = accidentSignatures(rc);
  const accOk = (hl === "weak" || hl === "mixed") && acc.length > 0;
  gates.accident = accOk
    ? {
        allowed: true,
        maxWindows: 2,
        why: `Accident-prone periods are shown because the health reading is ${hl} and the chart carries an injury signature (${acc[0]}); at most two.`,
      }
    : {
        allowed: false,
        why: acc.length
          ? `No accident-prone periods are shown: the chart has ${acc[0]}, but the health reading is ${hl}, which outweighs it.`
          : "No accident-prone periods are shown: the chart has no injury signature (Mars, Rahu or Saturn in the 8th; Mars or Rahu with the Lagna lord or the Moon).",
      };

  // --- Litigation -----------------------------------------------------------
  const h6 = houseState(rc, 6);
  const l6 = planet(rc, lordOf(rc, 6));
  const l6Placed = !!l6 && (l6.house === 1 || l6.house === 7);
  gates.litigation =
    h6.grade === "weak" || l6Placed
      ? {
          allowed: true,
          maxWindows: 2,
          why: `Dispute periods are shown because ${h6.grade === "weak" ? "the 6th house is weak (enemies and disputes are not overcome easily)" : `the 6th lord ${name(lordOf(rc, 6))} sits in the ${ord(l6!.house)}, bringing opponents to ${l6!.house === 1 ? "you" : "your partnerships"}`}; at most two.`,
        }
      : {
          allowed: false,
          why: "No dispute periods are shown: the 6th house is not weak and its lord is not in the 1st or 7th, so the chart does not promise litigation.",
        };

  return gates;
}
