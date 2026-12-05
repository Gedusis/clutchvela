import type { SupabaseClient } from "@supabase/supabase-js";

export class InvalidRankProof extends Error {}
export class OversizedRankProof extends Error {}
export async function submitBoosterApplication(
  client: SupabaseClient,
  userId: string,
  fields: {display_name:string;peak_rank:string;main_games:string[];languages:string[];pitch:string},
  proof: File | null,
) {
  if (proof && (!proof.size || !["image/png","image/jpeg"].includes(proof.type))) throw new InvalidRankProof();
  if (proof && proof.size>5*1024*1024) throw new OversizedRankProof();
  const path=proof ? `${userId}/${crypto.randomUUID()}.${proof.type==="image/png" ? "png" : "jpg"}` : null;
  if (proof && path) {
    const stored=await client.storage.from("rank-proofs").upload(path,proof,{upsert:false,contentType:proof.type});
    if (stored.error) throw stored.error;
  }
  try {
    const result=await client.from("booster_applications").insert({...fields,user_id:userId,proof_url:path});
    if (result.error) throw result.error;
  } catch (error) {
    // RLS preserves evidence if the insert committed but its HTTP response was lost.
    if (path) try { await client.storage.from("rank-proofs").remove([path]); } catch { /* Preserve original failure. */ }
    throw error;
  }
}
