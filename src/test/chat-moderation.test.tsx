import { execFileSync } from "node:child_process";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ChatModeration } from "@/components/ChatModeration";
import { ReportMessage } from "@/components/ReportMessage";
import { LocaleProvider } from "@/i18n/LocaleContext";

const api = vi.hoisted(() => ({ rpc: vi.fn(), load: vi.fn(), count: vi.fn(), select: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  rpc: api.rpc,
  from(table: string) {
    expect(table).toBe("admin_chat_reviews");
    return {
      select(...args: unknown[]) { api.select(...args); return this; },
      is() { return this; }, not() { return this; }, order() { return this; }, range() { return this; },
      abortSignal: api.load,
    };
  },
  channel: () => ({ on() { return this; }, subscribe() { return this; } }),
  removeChannel: vi.fn(),
} }));
const flag = { id:"case", order_id:"order", order_number:"CV-101", message_id:"message", message:"Review this",
  sender_id:"staff", sender_role:"booster", reporter_id:"buyer", reason:"other", created_at:"2026-12-24T11:00:00Z" };
const mount = (child: React.ReactNode) => render(<LocaleProvider><MemoryRouter>{child}</MemoryRouter></LocaleProvider>);
beforeEach(() => {
  localStorage.clear();
  vi.resetAllMocks();
  api.rpc.mockResolvedValue({ error: null });
  api.load.mockResolvedValue({ data: [], count: 0 });
});
afterEach(cleanup);

it("submits only the message reference and reason, with an explicit confirmation", async () => {
  mount(<ReportMessage messageId="message"/>);
  fireEvent.click(screen.getByRole("button",{name:"Report"}));
  const submit = screen.getByRole("button",{name:"Send report"});
  expect(submit).toBeDisabled();
  fireEvent.click(screen.getByRole("radio",{name:/Harassment/}));
  expect(api.rpc).not.toHaveBeenCalled();
  fireEvent.click(submit);
  expect(await screen.findByText("Reported to admins")).toBeVisible();
  expect(api.rpc).toHaveBeenCalledExactlyOnceWith("report_order_message",{_message_id:"message",_reason:"abuse"});
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("loads only the pending count outside chat review", async () => {
  mount(<ChatModeration active={false} onCount={api.count}/>);
  await waitFor(() => expect(api.count).toHaveBeenCalledWith(0));
  expect(api.select).toHaveBeenCalledExactlyOnceWith("id",{count:"exact",head:true});
  expect(screen.queryByRole("heading")).toBeNull();
});

it("opens the reported message, resolves it and shows the decision in history", async () => {
  api.load.mockResolvedValueOnce({data:[flag],count:1});
  mount(<ChatModeration active onCount={api.count}/>);
  expect(await screen.findByText("Review this")).toBeVisible();
  expect(screen.getByRole("link",{name:"Open chat"})).toHaveAttribute("href","/orders/order#message-message");
  expect(api.count).toHaveBeenCalledWith(1);
  fireEvent.click(screen.getByRole("button",{name:"Mark reviewed"}));
  expect(await screen.findByText("No chats need review.")).toBeVisible();
  expect(api.rpc).toHaveBeenCalledExactlyOnceWith("review_chat_flag",{_flag_id:"case",_decision:"reviewed"});
  api.load.mockResolvedValueOnce({count:0}).mockResolvedValueOnce({data:[{...flag,decision:"reviewed",reviewed_by:"moderator",reviewed_at:flag.created_at}]});
  fireEvent.click(screen.getByRole("button",{name:"Review history"}));
  expect(await screen.findByText(/Reviewed .*moderator/)).toBeVisible();
  expect(screen.queryByRole("button",{name:"Dismiss"})).toBeNull();
});

it("shows only the reason and context for automatic blocks and allows dismissal", async () => {
  api.load.mockResolvedValueOnce({data:[{...flag,message_id:null,reporter_id:null,message:null,reason:"contact"}],count:1});
  mount(<ChatModeration active onCount={api.count}/>);
  expect(await screen.findByText(/blocked before delivery/)).toBeVisible();
  expect(screen.getByRole("link",{name:"Open chat"})).toHaveAttribute("href","/orders/order#order-chat");
  fireEvent.click(screen.getByRole("button",{name:"Dismiss"}));
  expect(await screen.findByText("No chats need review.")).toBeVisible();
  expect(api.rpc).toHaveBeenCalledExactlyOnceWith("review_chat_flag",{_flag_id:"case",_decision:"dismissed"});
});

it("enforces participant permissions, chat checks, private reports and admin decisions in PostgreSQL", () => {
  execFileSync(process.execPath, ["supabase/tests/chat-moderation.mjs"]);
}, 60000);
