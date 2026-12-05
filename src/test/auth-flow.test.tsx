import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const api = vi.hoisted(() => ({ getSession:vi.fn(), onAuthStateChange:vi.fn(), updateUser:vi.fn(), signUp:vi.fn(), signInWithPassword:vi.fn(), resetPasswordForEmail:vi.fn(), toast:vi.fn(), signedUser:null as {id:string;is_anonymous:boolean}|null }));
vi.mock("@/integrations/supabase/client", () => ({supabase:{auth:api}}));
vi.mock("@/hooks/use-toast", () => ({useToast:()=>({toast:api.toast})}));
vi.mock("@/hooks/useAuth", () => ({useAuth:()=>({user:api.signedUser,loading:false})}));
import { LocaleProvider } from "@/i18n/LocaleContext";
import ResetPassword from "@/pages/ResetPassword";
import Auth from "@/pages/Auth";

const mount = (view: React.ReactNode, route = "/reset-password") => render(<LocaleProvider><MemoryRouter initialEntries={[route]}>{view}</MemoryRouter></LocaleProvider>);
beforeEach(() => {
  vi.resetAllMocks(); localStorage.clear();
  api.signedUser=null;
  api.onAuthStateChange.mockReturnValue({data:{subscription:{unsubscribe:vi.fn()}}});
  api.getSession.mockResolvedValue({data:{session:null},error:null});
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Password recovery states", () => {
  it("offers a new link instead of waiting forever when no recovery session exists", async () => {
    mount(<ResetPassword />);
    expect(await screen.findByRole("heading", {name:"This reset link is no longer valid"})).toBeInTheDocument();
    expect(screen.getByRole("link", {name:"Request a new reset link"})).toHaveAttribute("href","/auth?mode=recovery");
    expect(screen.queryByRole("button", {name:"Update password"})).not.toBeInTheDocument();
    expect(api.updateUser).not.toHaveBeenCalled();
  });
  it("does not treat a guest checkout session as a password recovery session", async () => {
    api.getSession.mockResolvedValue({data:{session:{user:{is_anonymous:true}}},error:null});
    mount(<ResetPassword />);
    expect(await screen.findByRole("heading", {name:"This reset link is no longer valid"})).toBeInTheDocument();
  });
  it("shows a recovery action if session verification never responds", async () => {
    vi.useFakeTimers(); api.getSession.mockReturnValue(new Promise(()=>{}));
    mount(<ResetPassword />);
    await act(async()=>{ await vi.advanceTimersByTimeAsync(10000); });
    expect(screen.getByRole("heading", {name:"We could not verify your link"})).toBeInTheDocument();
  });
  it("releases a failed password submission and keeps the form available for retry", async () => {
    api.getSession.mockResolvedValue({data:{session:{user:{is_anonymous:false}}},error:null});
    api.updateUser.mockRejectedValue(Error("Connection interrupted"));
    mount(<ResetPassword />);
    const field = await screen.findByLabelText("New password");
    await waitFor(()=>expect(field).toBeEnabled());
    fireEvent.change(field,{target:{value:"StrongPassword123!"}});
    fireEvent.change(screen.getByLabelText("Confirm new password"),{target:{value:"StrongPassword123!"}});
    fireEvent.click(screen.getByRole("button", {name:"Update password"}));
    expect(await screen.findByRole("alert")).toHaveTextContent("Connection interrupted");
    expect(screen.getByRole("button", {name:"Update password"})).toBeEnabled();
    const toggle=screen.getAllByRole("button", {name:"Show password"})[0];
    expect(toggle).not.toHaveAttribute("tabindex","-1");
    fireEvent.click(toggle);
    expect(field).toHaveAttribute("type","text");
  });
});

describe("Account form feedback", () => {
  it("keeps recovery available to a signed-in user who forgot the current password", async () => {
    api.signedUser={id:"alice",is_anonymous:false};api.resetPasswordForEmail.mockResolvedValue({error:null});
    mount(<Auth />, "/auth?mode=recovery");
    expect(screen.getByRole("heading",{name:"Reset your password"})).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Email"),{target:{value:"player@example.com"}});
    fireEvent.click(screen.getByRole("button",{name:"Send reset link"}));
    await waitFor(()=>expect(api.resetPasswordForEmail).toHaveBeenCalledWith("player@example.com",{redirectTo:window.location.origin+"/reset-password"}));
    expect(screen.getByRole("heading",{name:"Reset your password"})).toBeInTheDocument();
  });
  it("releases the reset email button after a network rejection", async () => {
    api.resetPasswordForEmail.mockRejectedValue(Error("Offline"));
    mount(<Auth />, "/auth?mode=recovery");
    fireEvent.change(screen.getByLabelText("Email"),{target:{value:"player@example.com"}});
    fireEvent.click(screen.getByRole("button", {name:"Send reset link"}));
    await waitFor(()=>expect(api.toast).toHaveBeenCalledWith(expect.objectContaining({title:"Could not send reset email"})));
    expect(screen.getByRole("button", {name:"Send reset link"})).toBeEnabled();
  });
  it("does not request a reset for a malformed email", () => {
    mount(<Auth />, "/auth");
    fireEvent.change(screen.getByLabelText("Email"),{target:{value:"not-an-email"}});
    fireEvent.click(screen.getByRole("button", {name:"Forgot password?"}));
    expect(api.resetPasswordForEmail).not.toHaveBeenCalled();
  });
  it("keeps signup confirmation visible and clears the password", async () => {
    api.signUp.mockResolvedValue({data:{session:null},error:null});
    mount(<Auth />, "/auth?mode=signup");
    fireEvent.change(screen.getByLabelText("Display name"),{target:{value:"Player"}});
    fireEvent.change(screen.getByLabelText("Email"),{target:{value:"player@example.com"}});
    fireEvent.change(screen.getByLabelText("Password"),{target:{value:"StrongPassword123!"}});
    fireEvent.click(screen.getByRole("button", {name:"Create account"}));
    expect(await screen.findByRole("heading", {name:"Check your inbox"})).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("player@example.com");
    expect(screen.queryByRole("button", {name:"Create account"})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name:"Use a different email"}));
    expect(screen.getByLabelText("Password")).toHaveValue("");
  });
});
