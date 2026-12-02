// Helpers for rendering friendly names in ticket UIs.

const STAFF_FIRST = [
  "Lukas", "Aiva", "Mantas", "Eva", "Jonas", "Ruta", "Tomas", "Greta",
  "Marius", "Ieva", "Dovydas", "Kotryna", "Paulius", "Indre", "Gabija",
  "Tadas", "Austeja", "Rokas", "Egle", "Domas",
];
const STAFF_LAST = [
  "Vega", "Storm", "Falcon", "Phoenix", "Nova", "Ember", "Frost",
  "Sable", "Crest", "Vance", "Lark", "Rune", "Quinn", "Wolfe",
];

function hash(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic friendly alias for staff based on their user id. */
export function staffAliasFor(userId: string | null | undefined): string {
  const seed = hash(userId ?? "anon");
  const first = STAFF_FIRST[seed % STAFF_FIRST.length];
  const last = STAFF_LAST[(seed >>> 8) % STAFF_LAST.length];
  return `${first} ${last}`;
}

/** Surname (or best guess) from a customer's display name / email. */
export function customerSurname(displayName?: string | null, email?: string | null): string {
  const src = (displayName || (email ? email.split("@")[0] : "") || "").trim();
  if (!src) return "Customer";
  const parts = src.replace(/[._-]+/g, " ").split(/\s+/).filter(Boolean);
  const surname = parts.length > 1 ? parts[parts.length - 1] : parts[0];
  return surname.charAt(0).toUpperCase() + surname.slice(1);
}

/** Resolve a chat sender to a display name. */
export function senderDisplayName(opts: {
  senderId: string | null;
  senderRole: string;
  profile?: { display_name?: string | null; email?: string | null } | null;
}): string {
  const role = opts.senderRole;
  if (role === "customer") return customerSurname(opts.profile?.display_name, opts.profile?.email);
  if (role === "system") return "System";
  return staffAliasFor(opts.senderId);
}

export const ROLE_BADGE: Record<string, string> = {
  customer: "Customer",
  admin: "Staff · Admin",
  support: "Staff · Support",
  owner: "Staff · Owner",
  booster: "Staff · Booster",
  system: "System",
};