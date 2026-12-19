import {it,expect,vi} from "vitest";
import {fireEvent,render,screen,waitFor} from "@testing-library/react";
import {Gallery} from "@/components/AccountListing";
vi.mock("@/integrations/supabase/client",()=>({supabase:{}}));
vi.mock("@/i18n/LocaleContext",()=>({useLocale:()=>({t:(key:string)=>key})}));

it("cycles the dialog with keys, traps focus and restores the opener on Escape",async()=>{
 render(<Gallery images={["First","Second"].map((alt,i)=>({alt,local:"local",storage_path:alt,is_cover:!i,sort_order:i}))}/>);
 const opener=screen.getByRole("button",{name:"market.preview"});
 opener.focus();
 fireEvent.click(opener);
 const dialog=await screen.findByRole("dialog");
 expect(dialog.contains(document.activeElement)).toBe(true);
 fireEvent.keyDown(dialog,{key:"ArrowRight"});
 expect(dialog).toHaveAccessibleName("Second");
 fireEvent.keyDown(dialog,{key:"ArrowLeft"});
 expect(dialog).toHaveAccessibleName("First");
 fireEvent.keyDown(dialog,{key:"Escape"});
 await waitFor(()=>expect(opener).toHaveFocus());
});