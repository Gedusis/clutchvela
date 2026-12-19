import {afterEach,expect,it,vi} from "vitest";
import {cleanup,render} from "@testing-library/react";
import {Count} from "@/components/MarketCount";
import {canPoint,lensBound,rankAccent} from "@/lib/marketMotion";

afterEach(()=>{cleanup();vi.unstubAllGlobals()});

it.each([
 ["Iron","#6b6b6b"],["Bronze I","#a86b3a"],["Silver 1","#c5cdd6"],
 ["Gold","#e8b94a"],["Platinum","#3fbac2"],["Diamond","#a36cf2"],
 ["Ascendant","#3fc285"],["Immortal 1","#d24b6f"],["Radiant","#fff5b8"],
 ["","var(--cv-accent)"],
])("uses the rank palette for %s",(name,color)=>expect(rankAccent(name)).toBe(color));

it("contains the lens at either edge and centers it inside",()=>{
 expect([-1,50,175,300,450].map(p=>lensBound(p,300,100))).toEqual([0,0,125,200,200]);
 expect(lensBound(0,0,120)).toBe(0);
});

it("does not restart a settled number after a rerender",()=>{
 const raf=vi.fn();
 vi.stubGlobal("requestAnimationFrame",raf);
 const {container,rerender}=render(<Count value={542}/>);
 expect(raf).toHaveBeenCalledTimes(1);
 raf.mock.calls[0][0](performance.now()+400);
 rerender(<Count value={542}/>);
 expect(raf).toHaveBeenCalledTimes(1);
 expect(container.querySelector("[data-frame]")).toHaveAttribute("data-frame","542");
 rerender(<Count value={130}/>);
 expect(raf).toHaveBeenCalledTimes(2);
});
it("renders exact values immediately and skips pointer effects with reduced motion",()=>{
 vi.stubGlobal("matchMedia",()=>({matches:true}));
 const raf=vi.fn();
 vi.stubGlobal("requestAnimationFrame",raf);
 const {container}=render(<Count value={830}/>);
 expect(container.querySelector("[data-frame]")).toHaveAttribute("data-frame","830");
 expect(raf).not.toHaveBeenCalled();
 expect(canPoint()).toBe(false);
});
it("skips the pointer loop on coarse pointers",()=>{
 vi.stubGlobal("matchMedia",()=>({matches:false}));
 expect(canPoint()).toBe(false);
});
