import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mountDiscordStats, readDiscordCounts } from "../lib/communityStats";

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); document.body.innerHTML = ""; });

describe("Discord community counts", () => {
  it("accepts real zero counts and rejects missing or invalid counts", () => {
    expect(readDiscordCounts({approximate_member_count: 196, approximate_presence_count: 0})).toEqual({members:196, online:0});
    for (const value of [null, {}, {approximate_member_count:196}, {approximate_member_count:-1, approximate_presence_count:5}])
      expect(() => readDiscordCounts(value)).toThrow();
  });
  it("recovers after the first request fails and updates every counter", async () => {
    vi.useFakeTimers();
    document.body.innerHTML = '<b data-member-total></b><b data-member-total></b><b data-presence-total></b><span data-member-caption></span><span data-presence-caption></span>';
    const request = vi.fn().mockRejectedValueOnce(Error("Network unavailable")).mockResolvedValue({ok:true, json:async()=>({approximate_member_count:196, approximate_presence_count:0})});
    vi.stubGlobal("fetch", request);
    const stop = mountDiscordStats(document, "https://discord.gg/test-invite");
    await vi.advanceTimersByTimeAsync(0);
    expect(document.querySelector('[data-presence-caption]')?.textContent).toBe("reconnecting");
    await vi.advanceTimersByTimeAsync(15000);
    expect([...document.querySelectorAll('[data-member-total]')].map(node=>node.textContent)).toEqual(["196","196"]);
    expect(document.querySelector('[data-presence-total]')?.textContent).toBe("0");
    expect(request).toHaveBeenCalledTimes(2);
    stop();
    await vi.advanceTimersByTimeAsync(60000);
    expect(request).toHaveBeenCalledTimes(2);
  });
  it("keeps the last received counts, labels them stale and refreshes again", async () => {
    vi.useFakeTimers();
    document.body.innerHTML = '<b data-member-total></b><b data-presence-total></b>';
    const request = vi.fn().mockResolvedValueOnce({ok:true, json:async()=>({approximate_member_count:196, approximate_presence_count:19})}).mockResolvedValue({ok:false});
    vi.stubGlobal("fetch", request);
    const stop = mountDiscordStats(document, "https://discord.gg/test-invite");
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(60000);
    expect(document.querySelector('[data-presence-total]')?.textContent).toBe("19");
    expect((document.querySelector('[data-presence-total]') as HTMLElement).dataset.status).toBe("retrying");
    expect((document.querySelector('[data-presence-total]') as HTMLElement).title).toContain("Last received");
    stop();
  });
  it.each([false, true])("animates the proof card once on entry (reduced motion: %s)", async reduced => {
    vi.useFakeTimers();
    let enter: IntersectionObserverCallback = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: IntersectionObserverCallback) { enter = callback; }
      observe() {}
      disconnect = disconnect;
    });
    vi.stubGlobal("matchMedia", () => ({ matches: reduced, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ approximate_member_count: 197, approximate_presence_count: 22 }) }));
    document.body.innerHTML = readFileSync("dist/index.html", "utf8");
    const stop = mountDiscordStats(document, "https://discord.gg/example");
    await vi.advanceTimersByTimeAsync(0);
    const card = document.querySelector('#why .proofStat [data-member-total]')!;
    expect(card.closest("[data-discord-stat]")).toHaveProperty("hidden", false);
    const show = () => enter([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    show();
    expect(card.textContent).toBe(reduced ? "197" : "0");
    expect(document.querySelector('.joinRoster [data-member-total]')?.textContent).toBe("197");
    await vi.advanceTimersByTimeAsync(640);
    if (!reduced) expect(Number(card.textContent)).toBeGreaterThan(0);
    await vi.advanceTimersByTimeAsync(640);
    expect(card.textContent).toBe("197");
    show();
    expect(card.textContent).toBe("197");
    expect(disconnect).toHaveBeenCalled();
    stop();
  });

});
