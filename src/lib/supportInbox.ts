export type InboxThread = {id:string;status:string;last_message_at:string;support_messages?:{sender_role:string;created_at:string}[]};
export type ReadReceipts = Record<string,string>;
export function loadInboxReads(owner:string):ReadReceipts {
 try{const raw=localStorage.getItem('cv-inbox-read:'+owner)||'{}';if(raw.length>150000)return {};const value=JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value))return {};const valid=Object.entries(value).filter((entry):entry is [string,string]=>entry[0].length<=100&&typeof entry[1]==='string'&&Number.isFinite(Date.parse(entry[1])));return Object.fromEntries(valid.slice(-1000));}catch{return {};}
}
export function saveInboxReads(owner:string,reads:ReadReceipts){try{localStorage.setItem('cv-inbox-read:'+owner,JSON.stringify(Object.fromEntries(Object.entries(reads).sort((a,b)=>a[1].localeCompare(b[1])).slice(-1000))));}catch{/* Optional browser-local read markers. */}}
export function isUnread(thread:InboxThread,reads:ReadReceipts){const last=thread.support_messages?.[0];return thread.status!=='closed'&&Boolean(last&&['customer','guest'].includes(last.sender_role)&&Date.parse(last.created_at)>Date.parse(reads[thread.id]||'1970-01-01'));}
export function prioritizeInbox<T extends InboxThread>(threads:T[],reads:ReadReceipts):T[]{return [...threads].sort((a,b)=>Number(a.status==='closed')-Number(b.status==='closed')||Number(isUnread(b,reads))-Number(isUnread(a,reads))||b.last_message_at.localeCompare(a.last_message_at)||a.id.localeCompare(b.id));}
