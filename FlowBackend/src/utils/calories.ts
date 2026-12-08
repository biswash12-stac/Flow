import type { WORKOUT_TYPES } from "../moduels/fitness/fitness.model.js";

/**
 * General-intensity MET values from the Compendium of Physical Activities (Ainsworth et al.).
 * One value per workout type, so results are rough estimates, not measurements.
 */
export const MET: Record<(typeof WORKOUT_TYPES)[number], number> = {
  running: 8.0, // running, general
  walking: 3.5, // walking for pleasure
  cycling: 7.5, // bicycling, general
  gym: 5.0, // resistance training, moderate effort
  yoga: 2.5, // hatha yoga
  swimming: 6.0, // swimming laps, leisurely to moderate
  sports: 6.0, // general team or racket sport, moderate
  other: 4.0, // unspecified moderate activity
};

/** Standard MET formula: kcal per minute = MET × 3.5 × body weight (kg) ÷ 200. */
export const estimateKcal = (met: number, weightKg: number, minutes: number) => Math.round((met * 3.5 * weightKg * minutes) / 200);

type Weigh = { date: Date; weightKg: number };

/** Body weight to use for a workout: the latest entry on or before that day, else the earliest entry after it. */
export const weightFor = (day: Date, entriesOldestFirst: Weigh[]) => {
  let pick: Weigh | undefined;
  for (const e of entriesOldestFirst) {
    if (e.date <= day) pick = e;
    else break;
  }
  return (pick ?? entriesOldestFirst[0])?.weightKg ?? null;
};
