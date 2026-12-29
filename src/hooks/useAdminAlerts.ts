import { createContext, useContext, useEffect } from "react";

export type Notice = {
  id: string;
  kind: string;
  details: Record<string, string | number>;
  path: string;
  created_at: string;
  read_at: string | null;
};
export const isBoosterNotice = (kind:string) =>
  ["boostAvailable","boostMessage","boostDeadline","boostOverdue","boostTaken","boostUnavailable"].includes(kind);
export const Inbox = createContext<{
  rows: Notice[];
  error: boolean;
  markRead: (path?: string, noticeId?: string) => Promise<void>;
}>({ rows: [], error: false, markRead: async () => {} });
export const safePath = (path: string) =>
  /^\/boosters#(?:offer-[0-9a-f-]{36}|queue-title|notifications)$/.test(path) ||
  /^\/orders\/[0-9a-f-]{36}(?:#order-chat)?$/.test(path) ||
  /^\/admin\/support\?ticket=[0-9a-f-]{36}$/.test(path) ||
  ["/admin#moderation", "/admin#notifications", "/admin#payments", "/admin#boosters", "/admin#tips", "/admin", "/dashboard#support-tickets", "/coaching-studio#coaching-calendar"].includes(
    path,
  )
    ? path
    : "/dashboard";

export function useAdminAlerts() {
  const {rows}=useContext(Inbox);
  return rows.filter(row=>!row.read_at && ["adminSupport","adminContact","adminOrder"].includes(row.kind))
    .map(row=>({...row,path:safePath(row.path)}));
}

export function useReadAdminAlerts(path?:string) {
  const {rows,markRead}=useContext(Inbox);
  useEffect(()=>{
    if(!path || !rows.some(row=>row.path===path&&!row.read_at))return;
    const markVisible=()=>{ if(document.visibilityState==="visible") void markRead(path); };
    markVisible();
    document.addEventListener("visibilitychange",markVisible);
    return ()=>document.removeEventListener("visibilitychange",markVisible);
  },[rows,path,markRead]);
}
