export interface DiscordCounts { members: number; online: number }
const validCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

export function readDiscordCounts(value: unknown): DiscordCounts {
  const data = value as { approximate_member_count?: unknown; approximate_presence_count?: unknown } | null;
  if (!validCount(data?.approximate_member_count) || !validCount(data?.approximate_presence_count))
    throw Error("Discord counts unavailable");
  return { members: data.approximate_member_count, online: data.approximate_presence_count };
}

/** Refresh public counts, retry transient failures and recover after returning online. */
export function mountDiscordStats(root: ParentNode, invite: string) {
  const code = new URL(invite).pathname.slice(1);
  let stopped = false, pending = false, latest: DiscordCounts | null = null;
  let timer: ReturnType<typeof setTimeout>;
  let request: AbortController | undefined;
  const setText = (selector: string, value: string) => root.querySelectorAll(selector).forEach(node => { node.textContent = value; });
  const render = (state: "loading" | "ready" | "retrying") => {
    setText("[data-member-total]", latest ? latest.members.toLocaleString("en-US") : state === "loading" ? "…" : "N/A");
    setText("[data-presence-total]", latest ? latest.online.toLocaleString("en-US") : state === "loading" ? "…" : "N/A");
    setText("[data-member-caption]", "members");
    setText("[data-presence-caption]", state === "retrying" && !latest ? "reconnecting" : "online");
    root.querySelectorAll<HTMLElement>("[data-member-total], [data-presence-total], .presencePill, .footerPresence").forEach(node => {
      node.dataset.status = state;
      node.title = state === "retrying" ? latest ? "Last received Discord count. Reconnecting…" : "Discord is temporarily unavailable. Retrying automatically." : "Discord community";
    });
  };
  async function refresh() {
    if (stopped || pending) return;
    clearTimeout(timer);
    pending = true;
    request = new AbortController();
    const timeout = setTimeout(() => request?.abort(), 8000);
    let failed = false;
    try {
      const response = await fetch(`https://discord.com/api/v10/invites/${encodeURIComponent(code)}?with_counts=true`, {
        credentials: "omit", referrerPolicy: "no-referrer", signal: request.signal,
      });
      if (!response.ok) throw Error("Discord request failed");
      const counts = readDiscordCounts(await response.json());
      if (stopped) return;
      latest = counts;
      render("ready");
    } catch {
      failed = true;
      if (!stopped) render("retrying");
    } finally {
      clearTimeout(timeout);
      pending = false;
      if (!stopped) timer = setTimeout(refresh, failed ? 15000 : 60000);
    }
  }
  const resume = () => { if (!document.hidden) void refresh(); };
  render("loading");
  window.addEventListener("online", resume);
  document.addEventListener("visibilitychange", resume);
  void refresh();
  return () => {
    stopped = true;
    clearTimeout(timer);
    request?.abort();
    window.removeEventListener("online", resume);
    document.removeEventListener("visibilitychange", resume);
  };
}
