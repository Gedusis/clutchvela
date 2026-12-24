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
  const counter = root.querySelector<HTMLElement>(".proofStat [data-member-total]");
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  let visible = false, played = false, frame = 0, target: number | null = null;
  const paintCount = (value: number) => {
    if (counter) counter.textContent = value.toLocaleString("en-US");
  };
  const finishCount = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    if (target !== null) paintCount(target);
  };
  const animateCount = () => {
    if (!counter || !visible || played || target === null) return;
    played = true;
    observer?.disconnect();
    if (reducedMotion?.matches) { finishCount(); return; }
    const start = performance.now();
    const tick = (now: number) => {
      if (stopped) return;
      const progress = Math.min(1, (now - start) / 1200);
      paintCount(Math.round(target! * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
      else frame = 0;
    };
    paintCount(0);
    frame = requestAnimationFrame(tick);
  };
  const observer = counter && typeof IntersectionObserver !== "undefined"
    ? new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible) animateCount();
    }, { threshold: 0.5 }) : null;
  if (counter) observer?.observe(counter);
  const onMotionChange = () => { if (reducedMotion?.matches) finishCount(); };
  reducedMotion?.addEventListener("change", onMotionChange);
  const setText = (selector: string, value: string) => root.querySelectorAll(selector).forEach(node => { node.textContent = value; });
  const render = (state: "loading" | "ready" | "retrying") => {
    const showCounts = state === "ready" && latest !== null;
    root.querySelectorAll<HTMLElement>("[data-discord-stat]").forEach(node => { node.hidden = !showCounts; });
    const invite = root.querySelector<HTMLElement>("[data-discord-fallback]");
    if (invite) invite.hidden = showCounts;
    const status = root.querySelector<HTMLElement>(".discordStatus");
    if (status) {
      status.hidden = state !== "retrying";
      status.textContent = status.hidden ? "" : "Discord counts are unavailable. We’ll retry automatically.";
    }
    const memberText = latest ? latest.members.toLocaleString("en-US") : state === "loading" ? "…" : "N/A";
    root.querySelectorAll("[data-member-total]").forEach(node => {
      if (node !== counter || !frame) node.textContent = memberText;
    });
    if (latest) { target = latest.members; animateCount(); }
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
      const inviteInfo = await response.json();
      const counts = readDiscordCounts(inviteInfo);
      if (stopped) return;
      latest = counts;
      const preview = root.querySelector<HTMLElement>(".dcCanvas");
      if (preview) {
        preview.dataset.inviteMembers = String(counts.members);
        preview.dataset.inviteOnline = String(counts.online);
        preview.dispatchEvent(new Event("discord-invite-counts"));
      }
      const intro = root.querySelector(".communityIntro");
      const name = inviteInfo.guild?.name, channel = inviteInfo.channel?.name;
      if (intro && typeof name === "string" && typeof channel === "string") {
        const destination = intro.querySelector(".dcDestination") ?? document.createElement("p");
        destination.className = "dcDestination";
        destination.textContent = "Opens " + name + " in #" + channel;
        if (!destination.parentNode) intro.querySelector(".joinActions")?.after(destination);
      }
      render("ready");
    } catch {
      const preview = root.querySelector<HTMLElement>(".dcCanvas");
      if (!stopped && preview) {
        delete preview.dataset.inviteMembers;
        delete preview.dataset.inviteOnline;
        preview.dispatchEvent(new Event("discord-invite-counts"));
      }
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
    observer?.disconnect();
    finishCount();
    reducedMotion?.removeEventListener("change", onMotionChange);
    clearTimeout(timer);
    request?.abort();
    window.removeEventListener("online", resume);
    document.removeEventListener("visibilitychange", resume);
  };
}
