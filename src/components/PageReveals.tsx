import {mountProductReveals} from "@/lib/productReveals";
import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import "./page-reveals.css";

/** The landing page's reveal timing, applied only to route content blocks.
 * Content stays visible until observed; no hidden CSS or dependency on JS loading.
 */
export function PageReveals() {
  const { pathname, search } = useLocation();
  const configuration = pathname === "/configure" ? search : "";
  useLayoutEffect(() => {
    if(pathname === "/configure")return mountProductReveals();
    if (pathname === "/" || !window.IntersectionObserver || !Element.prototype.animate) return;
    const root = document.getElementById("root");
    if (!root) return;
    root.dataset.pageMotion = "";
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const seen = new WeakSet<Element>();
    const targets = new Set<HTMLElement>();
    const animations = new Map<HTMLElement, Animation>();
    let frame = 0, initial = true, stagger = 0;
    const reveal = (node: HTMLElement, delay: number) => {
      if (seen.has(node) || !node.isConnected) return;
      seen.add(node);
      observer.unobserve(node);
      if (motion.matches || node.contains(document.activeElement)) return;
      const direction = node.dataset.pageReveal;
      const side = direction === "left" ? -1 : direction === "right" ? 1 : 0;
      const travel = matchMedia("(max-width:680px)").matches ? 38 : 88;
      // Keep footer hit targets stationary even when focus lands mid-animation.
      const keyframes = node.closest("footer") ? [{ opacity: 0 }, { opacity: 1 }] : side ? [
        { opacity: 0, transform: `translate3d(${side * travel}px,34px,0) scale(.97)` },
        { opacity: .6, transform: `translate3d(${side * travel * .24}px,10px,0) scale(.994)`, offset: .46 },
        { opacity: 1, transform: "translate3d(0,0,0) scale(1)" },
      ] : [
        { opacity: 0, transform: "translate3d(0,68px,0)" },
        { opacity: .45, transform: "translate3d(0,24px,0)", offset: .42 },
        { opacity: 1, transform: "translate3d(0,0,0)" },
      ];
      const animation = node.animate(keyframes, { duration: 1100, delay, easing: "cubic-bezier(.2,.6,.2,1)", fill: "backwards" });
      animations.set(node, animation);
      animation.onfinish = () => animations.delete(node);
    };
    const observer = new IntersectionObserver(entries => {
      let stagger = 0;
      entries.forEach(entry => {
        if (entry.isIntersecting) reveal(entry.target as HTMLElement, Math.min(stagger++, 2) * 220);
      });
    }, { threshold: .06, rootMargin: "0px 0px 32px 0px" });
    const collect = (node: HTMLElement, depth = 0, direction = "up") => {
      if (targets.has(node)) return;
      if (node.hidden || node.closest('[role="dialog"],[role="alert"],[aria-live],[aria-hidden="true"],[data-no-reveal]') || !node.getBoundingClientRect().width) return;
      if (["absolute", "fixed"].includes(getComputedStyle(node).position)) return;
      const children = [...node.children].filter((child): child is HTMLElement => child instanceof HTMLElement && !["SCRIPT", "STYLE"].includes(child.tagName));
      const grid = getComputedStyle(node).display === "grid";
      const hasCardGrid = children.some(child => getComputedStyle(child).display === "grid");
      // Split large layout containers into sections/cards, never individual form fields.
      if ((depth < 3 || node.hasAttribute("data-reveal-container")) && !node.matches("form,aside") && children.length &&
        (node.matches("main,footer") || hasCardGrid || (grid && children.length > 1) || node.getBoundingClientRect().height > innerHeight * .9)) {
        const columns = grid && getComputedStyle(node).gridTemplateColumns.split(" ").length > 1;
        children.forEach((child, index) => collect(child, depth + 1, columns ? index % 2 ? "right" : "left" : "up"));
        return;
      }
      // A late resize must not start a second entrance around existing children.
      if (node.querySelector("[data-page-reveal]")) return;
      targets.add(node);
      node.dataset.pageReveal = direction;
      let anchor: HTMLElement | null = null;
      try { anchor = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { /* Invalid hashes must not affect content. */ }
      if (motion.matches || node.contains(document.activeElement) || (anchor && (node.contains(anchor) || anchor.contains(node)))) {
        seen.add(node);
      } else {
        const rect = node.getBoundingClientRect();
        // IntersectionObserver runs after paint. Start in-view blocks now and
        // never hide visible content when an async result updates the layout.
        if (rect.top < innerHeight && rect.bottom > 0) {
          if (initial) reveal(node, Math.min(stagger++, 2) * 220);
          else seen.add(node);
        } else observer.observe(node);
      }
    };
    const scan = () => {
      frame = 0;
      targets.forEach(node => {
        if (node.isConnected) return;
        observer.unobserve(node);
        animations.get(node)?.cancel();
        animations.delete(node);
        targets.delete(node);
      });
      root.querySelectorAll<HTMLElement>("main,footer").forEach(node => collect(node));
      initial = false;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(scan); };
    const mutations = new MutationObserver(records => {
      if (records.some(record => record.target instanceof Element &&
        (record.target.closest("main,footer") || [...record.addedNodes].some(node => node instanceof Element && (node.matches("main,footer") || node.querySelector("main,footer")))))) schedule();
    });
    const finish = (event: FocusEvent) => {
      if (!(event.target instanceof Element) || !event.target.matches(":focus-visible")) return;
      animations.forEach((animation, node) => { if (node.contains(event.target as Node)) animation.finish(); });
      targets.forEach(node => { if (node.contains(event.target as Node)) { seen.add(node); observer.unobserve(node); } });
    };
    const reduceMotion = () => {
      if (!motion.matches) return;
      observer.disconnect();
      animations.forEach(animation => animation.cancel());
      animations.clear();
    };
    mutations.observe(root, { childList: true, subtree: true });
    root.addEventListener("focusin", finish);
    motion.addEventListener("change", reduceMotion);
    scan();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      mutations.disconnect();
      animations.forEach(animation => animation.cancel());
      root.removeEventListener("focusin", finish);
      motion.removeEventListener("change", reduceMotion);
      targets.forEach(node => delete node.dataset.pageReveal);
      delete root.dataset.pageMotion;
    };
  }, [pathname, configuration]);
  return null;
}
