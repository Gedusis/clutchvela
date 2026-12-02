import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};
const result = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return result({}, 405);
  const apiKey = Deno.env.get("LOVABLE_API_KEY"),
    model = Deno.env.get("ASSISTANT_MODEL");
  if (!apiKey || !model)
    return result({ error: "Service guide available" }, 503);
  try {
    const { question } = await req.json();
    if (
      typeof question !== "string" ||
      !question.trim() ||
      question.length > 500
    )
      return result({}, 400);
    const db = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: available } = await db
      .rpc("take_assistant_slot")
      .throwOnError();
    if (!available) return result({}, 429);
    const response = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + apiKey,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          model,
          max_tokens: 180,
          messages: [
            {
              role: "system",
              content:
                "You are the ClutchVela service guide. Reply briefly in the visitor's language, in plain text. Valorant and CS2 ranked services use /configure for current quotes. Coaching is arranged through Discord. Checkout is hosted by Stripe. Accounts track orders and chat with their booster at /dashboard. Guest orders stay in their checkout browser. Membership has three tiers in /membership. For payment issues or personal order status refer to Talk to support. You cannot see accounts, charges, availability or orders. Never request passwords, payment details, codes or other personal information. Offer no guarantees or external links.",
            },
            { role: "user", content: question },
          ],
        }),
      },
    );
    if (!response.ok) return result({}, 503);
    const answer = (await response.json()).choices?.[0]?.message?.content;
    return typeof answer === "string" && answer.trim()
      ? result({ answer: answer.slice(0, 2000) })
      : result({}, 503);
  } catch {
    return result({}, 503);
  }
});
