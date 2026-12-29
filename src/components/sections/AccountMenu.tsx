import { useContext, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Inbox, isBoosterNotice } from "@/hooks/useAdminAlerts";
import { Bell, Check, Headset, LayoutDashboard, LogOut, Settings, ShieldCheck, Swords, type LucideIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/useAuth";
import { canLeaveWorkspace } from "@/hooks/useUnsavedChanges";
import { useLocale } from "@/i18n/LocaleContext";
import { supabase } from "@/integrations/supabase/client";
import { boundedRead } from "@/lib/boundedRead";
import { isUnread, loadInboxReads } from "@/lib/supportInbox";
import "./account-menu.css";

type Profile = {display_name: string | null; avatar_url: string | null};
type Props = { leaving: boolean; exit: () => void; closeDrawer?: () => void };

// Mounted only while the menu is open. The parent keys this panel by user.
function useMenuDetails(userId: string | undefined, staffInbox: boolean) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    void boundedRead(signal => supabase.from("profiles").select("display_name,avatar_url")
      .eq("user_id", userId).abortSignal(signal).maybeSingle(), controller.signal)
      .then(({data, error}) => {
        if (!controller.signal.aborted && !error) setProfile(data);
      }).catch(() => { /* Keep the account name and initials. */ });
    return () => controller.abort();
  }, [userId]);

  useEffect(() => {
    if (!userId || !staffInbox) return;
    const controller = new AbortController();
    // Use the inbox's last sender and this browser's read receipts. Never fetch message bodies.
    void boundedRead(signal => supabase.from("support_threads")
      .select("id,status,last_message_at,support_messages(sender_role,created_at)")
      .neq("status", "closed")
      .order("created_at", {referencedTable:"support_messages", ascending:false})
      .limit(1, {referencedTable:"support_messages"})
      .order("last_message_at", {ascending:false}).abortSignal(signal), controller.signal)
      .then(({data,error}) => {
        if (controller.signal.aborted || error || !data) return;
        const reads = loadInboxReads(userId);
        setUnread(data.filter(thread => isUnread(thread, reads)).length);
      }).catch(() => { /* An unavailable count must not hide the inbox. */ });
    return () => controller.abort();
  }, [staffInbox, userId]);

  return {profile, unread};
}

export function AccountMenu({leaving, exit, closeDrawer}: Props) {
  const {user, isOwner, isAdmin, isBooster, isSupport, loading, rolesError} = useAuth();
  const {pathname} = useLocation();
  const {t} = useLocale();
  const admin = isOwner || isAdmin;
  const inbox = admin || isSupport;
  const {profile, unread} = useMenuDetails(user?.is_anonymous ? undefined : user?.id, inbox);
  const boosterUnread=useContext(Inbox).rows.filter(row=>!row.read_at && isBoosterNotice(row.kind)).length;
  if (!user) return null;
  const name = profile?.display_name?.trim() || user.email?.split("@")[0] || t("nav.memberLogin");
  const initials = name.split(/[\s._-]+/u).filter(Boolean).slice(0,2).map(part => Array.from(part)[0]).join("").toUpperCase();
  const image = profile?.avatar_url;
  const role = user.is_anonymous ? "guest" : isOwner ? "owner" : isAdmin ? "admin" :
    isSupport ? "support" : isBooster ? "booster" : "customer";

  function item(href: string, label: string, Icon: LucideIcon, count = 0) {
    const active = pathname.replace(/\/+$/, "") === href;
    const link = <Link className="cv-account-row" to={href} onClick={closeDrawer} aria-current={active ? "page" : undefined}>
      <Icon aria-hidden/>
      <span className="cv-account-label">{t(label)}</span>
      {count > 0 && <span className="cv-account-unread"><span className="sr-only">{t("inboxTools.unread")} </span>{count}</span>}
      {active && <Check className="cv-account-check" aria-hidden/>}
    </Link>;
    return closeDrawer ? link : <DropdownMenuItem asChild>{link}</DropdownMenuItem>;
  }

  const requestExit = () => { if(canLeaveWorkspace()){closeDrawer?.(); exit();} };
  const signOut = <><LogOut aria-hidden/><span>{t("nav.signOut")}</span></>;
  return <div className={closeDrawer ? "cv-account-panel cv-account-inline" : "cv-account-panel"}>
    <div className="cv-account-identity">
      <Avatar className="cv-account-avatar" aria-hidden>
        {image?.startsWith("https://") && <AvatarImage src={image} alt="" referrerPolicy="no-referrer"/>}
        <AvatarFallback>{initials || <LayoutDashboard aria-hidden size={18}/>}</AvatarFallback>
      </Avatar>
      <div>
        <strong dir="auto" title={name}>{name}</strong>
        <span>{loading ? t("common.loading") : rolesError ? t("nav.memberLogin") : t("accountMenu."+role)}</span>
      </div>
    </div>
    <div className="cv-account-group" role="group" aria-label={t("nav.memberLogin")}>
      {item("/dashboard","nav.dashboard",LayoutDashboard)}
      {item("/account","accountSettings.title",Settings)}
    </div>
    {(isBooster || inbox) && <div className="cv-account-group" role="group" aria-label={t("accountMenu.tools")}>
      <div className="cv-account-caption" aria-hidden>{t("accountMenu.tools")}</div>
      {(isBooster || admin) && item("/boosters","nav.boosterPortal",Swords)}
      {isBooster && item("/boosters#notifications","boosterAlerts.title",Bell,boosterUnread)}
      {admin && item("/admin","nav.admin",ShieldCheck)}
      {inbox && item("/admin/support","nav.supportInbox",Headset,unread)}
    </div>}
    <div className="cv-account-group">
      {closeDrawer
        ? <button type="button" className="cv-account-row cv-account-exit" disabled={leaving} onClick={requestExit}>{signOut}</button>
        : <DropdownMenuItem className="cv-account-row cv-account-exit" disabled={leaving} onSelect={requestExit}>{signOut}</DropdownMenuItem>}
    </div>
  </div>;
}
