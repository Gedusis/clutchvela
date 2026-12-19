import {protect} from "../_shared/httpPolicy.ts";
import {takeActionSlot} from "../_shared/actionLimit.ts";
// Owner role recovery: signed-in user with allow-listed email gets granted
// the owner role and receives the current month's owner code.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(protect(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({error:"Method not allowed"}, 405);

  try {
    const allow = (Deno.env.get("OWNER_RECOVERY_EMAILS") ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (allow.length === 0) {
      return json({ error: "Recovery is not configured" }, 500);
    }

    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return json({ error: "Sign in required" }, 401);
    }

    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(url, anon, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json({ error: "Sign in required" }, 401);

    const email = (userData.user.email ?? "").toLowerCase();
    if (!userData.user.email_confirmed_at || !email || !allow.includes(email)) {
      return json({ error: "This account is not on the owner recovery list" }, 403);
    }

    const admin = createClient(url, service);

    if (!await takeActionSlot(admin,userData.user.id,"owner-recover")) return json({error:"Too many requests. Please wait before trying again."},429);
    // Grant owner + admin
    await admin.from("user_roles").upsert(
      [
        { user_id: userData.user.id, role: "owner" },
        { user_id: userData.user.id, role: "admin" },
      ],
      { onConflict: "user_id,role", ignoreDuplicates: true },
    ).throwOnError();

    // Ensure this month's code exists, then return it
    const { data: codeData, error: codeErr } = await admin.rpc("ensure_current_owner_code");
    if (codeErr) return json({ error: "Recovery could not be completed" }, 500);

    return json({ ok: true, code: codeData, email });
  } catch (e) {
    return json({ error: "Request could not be completed" }, 500);
  }
}, "browser", key => Deno.env.get(key)));

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}