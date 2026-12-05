import {expect,it,vi} from "vitest";
import type {SupabaseClient} from "@supabase/supabase-js";
import {InvalidRankProof,OversizedRankProof,submitBoosterApplication} from "@/lib/boosterApplication";
const fields={display_name:"QA",peak_rank:"Immortal",main_games:["valorant"],languages:["en"],pitch:"QA application"};
function client(){
 const upload=vi.fn().mockResolvedValue({error:null}),remove=vi.fn().mockResolvedValue({error:null}),insert=vi.fn().mockResolvedValue({error:null});
 return {upload,remove,insert,api:{storage:{from:()=>({upload,remove})},from:()=>({insert})} as unknown as SupabaseClient};
}
it("rejects unsupported, empty and oversized proof before uploading",async()=>{
 const c=client();
 for(const f of [new File(['html'],'proof.png',{type:'text/html'}),new File([],'empty.png',{type:'image/png'})])await expect(submitBoosterApplication(c.api,'alice',fields,f)).rejects.toBeInstanceOf(InvalidRankProof);
 const large=new File(['x'],'large.png',{type:'image/png'});Object.defineProperty(large,'size',{value:5242881});
 await expect(submitBoosterApplication(c.api,'alice',fields,large)).rejects.toBeInstanceOf(OversizedRankProof);
 expect(c.upload).not.toHaveBeenCalled();expect(c.insert).not.toHaveBeenCalled();
});
it("uses a private random path and MIME-derived extension rather than the supplied filename",async()=>{
 const c=client(),f=new File(['jpeg'],'../../proof.html',{type:'image/jpeg'});
 await submitBoosterApplication(c.api,'alice',fields,f);
 const path=c.upload.mock.calls[0][0];expect(path).toMatch(/^alice\/[a-f0-9-]+\.jpg$/);expect(c.upload).toHaveBeenCalledWith(path,f,{upsert:false,contentType:'image/jpeg'});
 expect(c.insert).toHaveBeenCalledWith({...fields,user_id:'alice',proof_url:path});expect(c.remove).not.toHaveBeenCalled();
});
it("does not submit metadata when storage rejects the upload",async()=>{
 const c=client(),failure={message:'Storage unavailable'};c.upload.mockResolvedValue({error:failure});
 await expect(submitBoosterApplication(c.api,'alice',fields,new File(['png'],'proof.png',{type:'image/png'}))).rejects.toBe(failure);
 expect(c.insert).not.toHaveBeenCalled();
});
it("cleans an unsubmitted upload after metadata failure without masking the original error",async()=>{
 const c=client(),failure=Error('Connection lost');c.insert.mockRejectedValue(failure);c.remove.mockRejectedValue(Error('Cleanup unavailable'));
 await expect(submitBoosterApplication(c.api,'alice',fields,new File(['png'],'proof.png',{type:'image/png'}))).rejects.toBe(failure);
 expect(c.remove).toHaveBeenCalledWith([c.upload.mock.calls[0][0]]);
});
it("submits an application without optional evidence",async()=>{
 const c=client();await submitBoosterApplication(c.api,'alice',fields,null);
 expect(c.insert).toHaveBeenCalledWith({...fields,user_id:'alice',proof_url:null});expect(c.upload).not.toHaveBeenCalled();
});
