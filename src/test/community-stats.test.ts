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
});
