import type {CSSProperties} from 'react';

/** Existing shared tokens, read once per interaction rather than during frames. */
export function productMotion(node:Element){
 const css=getComputedStyle(node);
 const duration=(key:string,fallback:number)=>{const raw=css.getPropertyValue(key).trim();return raw?parseFloat(raw)*(raw.endsWith('ms')?1:1000):fallback};
 return {fast:duration('--cv-motion-fast',180),base:duration('--cv-motion-base',280),reveal:duration('--cv-motion-reveal',420),ease:css.getPropertyValue('--cv-ease').trim()||'cubic-bezier(.22,.7,.2,1)'};
}
export function motionReduced(){return matchMedia('(prefers-reduced-motion: reduce)').matches}
export const scaleProgress=(value:number):CSSProperties=>({transform:`scaleX(${Math.max(0,Math.min(1,value))})`});
