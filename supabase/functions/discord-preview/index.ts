import {protect} from "../_shared/httpPolicy.ts";
import {createPreviewHandler} from "./handler.ts";
Deno.serve(protect(createPreviewHandler({
 token:Deno.env.get("DISCORD_BOT_TOKEN"), guild:Deno.env.get("DISCORD_GUILD_ID"), invite:Deno.env.get("DISCORD_INVITE_CODE"),
 origins:(Deno.env.get("DISCORD_PREVIEW_ALLOWED_ORIGINS")||Deno.env.get("SITE_URL")||"").split(",").map(s=>s.trim()).filter(Boolean),
}), "discord", key => Deno.env.get(key)));
