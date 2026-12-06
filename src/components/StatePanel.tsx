import type {ReactNode} from 'react';
import {CircleAlert,Inbox} from 'lucide-react';
export function StatePanel({title,body,error=false,children}:{title?:string;body:string;error?:boolean;children?:ReactNode}){
 const Icon=error?CircleAlert:Inbox;
 return <section role={error?'alert':undefined} className="rounded-2xl border border-border bg-card/60 p-6 sm:p-8"><Icon aria-hidden className="mb-4 h-7 w-7 text-accent"/>{title&&<h2 className="mb-2 text-xl font-bold">{title}</h2>}<p className="max-w-xl text-sm leading-relaxed text-muted-foreground">{body}</p>{children&&<div className="mt-5 flex flex-wrap gap-3">{children}</div>}</section>;
}
