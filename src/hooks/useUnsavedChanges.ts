import { useEffect } from "react";

const leaveEvent = "cv:before-workspace-exit";

// Used by programmatic exits, including the account menu and compact admin navigation.
export function canLeaveWorkspace() {
  return window.dispatchEvent(new Event(leaveEvent,{cancelable:true}));
}

/** Same-page section links keep the editor mounted. Leaving the page loses its draft. */
export function useUnsavedChanges(dirty: boolean | (()=>boolean), message: string) {
  useEffect(() => {
    if (!dirty) return;
    const pending = ()=>typeof dirty==="function"?dirty():dirty;
    function ask(event: Event) {
      if(pending()&&!window.confirm(message)) event.preventDefault();
    }
    function leave(event: BeforeUnloadEvent) {
      if(!pending())return;
      event.preventDefault();
      event.returnValue = true;
    }
    function follow(event: MouseEvent) {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.target === "_blank" || link.origin !== location.origin || link.pathname === location.pathname) return;
      if (pending() && !window.confirm(message)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    window.addEventListener(leaveEvent, ask);
    window.addEventListener("beforeunload", leave);
    document.addEventListener("click", follow, true);
    return () => {
      window.removeEventListener(leaveEvent, ask);
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("click", follow, true);
    };
  }, [dirty, message]);
}
