import { defineSettings } from "../lib/levels";
import { asRecord, pickOne } from "../lib/sanitize";
import { MIRRORS, WIDTH_CHOICES, type Mirror, type Width } from "./mirror-trace";

export const TRACE_CHOICES = [1, 2, 3] as const;

export type Settings = { mirror: Mirror; width: Width; traces: number };
const DEFAULTS: Settings = { mirror: "updown", width: "normal", traces: 2 };

export const bestKey = (s: Settings) => `brain-dumbell:mirror-trace-best:${s.mirror}|${s.width}|${s.traces}`;

/** Up–down is the classic mirror; Hard swaps the axes and narrows the path. */
export const mirrorTraceSettings = defineSettings({
  id: "mirror-trace",
  presets: {
    easy: { mirror: "leftright", width: "wide", traces: 2 },
    standard: DEFAULTS,
    hard: { mirror: "swap", width: "narrow", traces: 2 },
  },
  sanitize: (raw): Settings => {
    const r = asRecord(raw);
    return {
      mirror: pickOne(r.mirror, MIRRORS, DEFAULTS.mirror),
      width: pickOne(r.width, WIDTH_CHOICES, DEFAULTS.width),
      traces: pickOne(r.traces, TRACE_CHOICES, DEFAULTS.traces),
    };
  },
  bestKey,
});
