export const services = ["Brand identity", "Website", "Content & video", "Marketing", "Other"] as const;
export const fields = [
  ["goal", "What should this project achieve?", "For example, more bookings from mobile visitors"],
  ["audience", "Who are we trying to reach?", "Describe your ideal customer"],
  ["direction", "Creative direction", "What should it feel like? What should we avoid?"],
  ["timing", "Dates and constraints", "Launch date, approval contact or other requirements"],
] as const;
export type Brief = Record<typeof fields[number][0] | "service", string> & {
  stage: "draft" | "submitted" | "accepted";
  revision: number;
};
export const emptyBrief: Brief = { service: "", goal: "", audience: "", direction: "", timing: "", stage: "draft", revision: 0 };

export function transition(current: Brief, input: unknown, studio: boolean): Brief | null {
  if (!input || typeof input !== "object") return null;
  const data = input as Record<string, unknown>;
  if (data.revision !== current.revision) return null;
  const revision = current.revision + 1;
  if (studio) {
    if (current.stage !== "submitted") return null;
    if (data.action === "accept") return { ...current, stage: "accepted", revision };
    if (data.action === "return") return { ...current, stage: "draft", revision };
    return null;
  }
  if (current.stage !== "draft" || (data.action !== "save" && data.action !== "submit")) return null;
  const next: Brief = { ...emptyBrief, revision, stage: data.action === "save" ? "draft" : "submitted" };
  if (typeof data.service !== "string" || !services.some(s => s === data.service)) return null;
  next.service = data.service;
  for (const [key] of fields) {
    const value = data[key];
    if (typeof value !== "string" || value.length > 1000) return null;
    next[key] = value.trim();
  }
  if (next.stage === "submitted" && (!next.goal || !next.audience)) return null;
  return next;
}
