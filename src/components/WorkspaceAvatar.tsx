import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export function WorkspaceAvatar({name, url}: {name: string; url?: string | null}) {
  const initials = name.trim().split(/[\s._-]+/u).filter(Boolean).slice(0,2)
    .map(word=>Array.from(word)[0]).join("").toUpperCase();
  return <Avatar className="cv-person" aria-hidden>
    {url?.startsWith("https://") && <AvatarImage src={url} alt="" referrerPolicy="no-referrer"/>}
    <AvatarFallback>{initials || "?"}</AvatarFallback>
  </Avatar>;
}
