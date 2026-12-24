export type ContactDraft = Partial<Record<"name" | "email" | "subject" | "order" | "msg", string>>;
export type ContactReceipt = { id: string; email: string; submittedAt: string };
const limits = { name: 100, email: 255, subject: 200, order: 48, msg: 2000 };
export function readSessionValue(key: string) {
  try { return sessionStorage.getItem(key) || ""; } catch { return ""; }
}
export function writeSessionValue(key: string, value: string) {
  try { if (value) sessionStorage.setItem(key, value); else sessionStorage.removeItem(key); return true; } catch { return false; }
}
export const contactStateKey = (owner: string, game: string | null, topic: string | null) => "cv-contact:v2:" + JSON.stringify([owner, game, topic]);
export function readContactDraft(key: string): ContactDraft {
  try {
    const raw = readSessionValue(key);
    if (raw.length > 10000) return {};
    const value = JSON.parse(raw || "null");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(limits).flatMap(([field, limit]) => typeof value[field] === "string" ? [[field, value[field].slice(0, limit)]] : []));
  } catch { return {}; }
}
export function readContactReceipt(key: string): ContactReceipt | null {
  try {
    const value = JSON.parse(readSessionValue(key) || "null");
    return value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.id) && typeof value.email === "string" && value.email.length <= 255 && typeof value.submittedAt === "string" && Number.isFinite(Date.parse(value.submittedAt)) ? {id:value.id,email:value.email,submittedAt:value.submittedAt} : null;
  } catch { return null; }
}
export function mergeMessages<T extends { id: string; created_at: string }>(snapshot: T[], current: T[]): T[] {
  return [...new Map([...snapshot, ...current].map(row => [row.id, row])).values()].sort((a,b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
}
