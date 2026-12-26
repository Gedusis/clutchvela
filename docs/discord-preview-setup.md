# Live Discord preview setup

The read-only function is deployed to clutchvela-staging with the EloKingsBoosting server ID, current invite and allowed origins configured. The bot is connected. The numbered setup instructions below are for a fresh environment.

No bot credential belongs in Vite variables, a local file, Git, screenshots, logs, or chat. The browser only calls the public filtered function.

1. In Discord Developer Portal, create an application for ClutchVela and its bot. Enable **Server Members Intent** and **Message Content Intent**. REST does not supply presence; do not enable Presence Intent for this implementation. Portal wording can change; these instructions were not checked online during the offline run.
2. Use the bot OAuth2 invite flow to add it to the EloKingsBoosting server. Grant **View Channels** and **Read Message History** only. Do not grant Administrator, Manage Roles, or Send Messages. Restrict its channel access further in Discord if desired; inaccessible channels fail closed. Keep its membership in this server only.
3. Enable Discord Developer Mode and copy your server ID. Copy the invite code (the part after discord.gg/). No channel/member allowlists are required. The invite must resolve to the same server as the guild ID.
4. In the **Supabase dashboard**, save these Edge Function secrets directly: **DISCORD_BOT_TOKEN**, **DISCORD_GUILD_ID**, **DISCORD_INVITE_CODE**. Paste the token only into that secret form. Also set **DISCORD_PREVIEW_ALLOWED_ORIGINS** to comma-separated exact origins, e.g. https://clutchvela.com,https://www.clutchvela.com,http://127.0.0.1:8175. Include your private preview origin if used. No paths or trailing slashes. If omitted, the function uses an existing SITE_URL value; with neither, it rejects every origin. This extra setting is necessary for the requested restricted CORS.
5. From a logged-in Supabase CLI in the repository, deploy the one new function (replace YOUR_PROJECT_REF):

~~~sh
supabase functions deploy discord-preview --project-ref YOUR_PROJECT_REF --no-verify-jwt
~~~

6. Test the public, filtered JSON without any token (replace YOUR_PROJECT_REF and use an allowed origin):

~~~sh
curl -i -H "Origin: https://clutchvela.com" "https://YOUR_PROJECT_REF.supabase.co/functions/v1/discord-preview"
~~~

   Inspect the response before publishing the frontend. Confirm no private/support/ticket channel or unrelated profile appears. A 503 is deliberately generic: check the secrets, bot membership, intents, permissions and invite yourself. Do not paste a credential to troubleshoot. There are no raw upstream errors or token logs.
7. The frontend derives the endpoint from the existing public VITE_SUPABASE_URL. No new frontend secret or key is needed. Publish the tested frontend separately when ready. Until then the landing window says **Example preview**; its generic people and verification message come from dist/data/discord-preview.json, while existing public invite counters remain live. A cold collection can miss the client’s four-second timeout; the next visible 60-second refresh can use the completed server cache.
8. Token rotation: regenerate/reset it in Discord's Bot settings, replace DISCORD_BOT_TOKEN in the Supabase secret form, then redeploy/restart the function to clear its in-memory state. Revoke the old token immediately. Never commit or message either value.

## Public member directory

ClutchVela production runs the same function in directory mode. Server setting `DISCORD_DIRECTORY_SOURCE` points to the existing public feed's Supabase origin. The production function sends a fixed, anonymous request and validates the response. It returns approved groups, counts and avatar images only. No chat, feedback, attachments or history are forwarded. The feed currently depends on the bot hosted by the staging project. Keep the bot active until a replacement is verified.

The public build allows only the directory endpoint, accessed with `?directory=1`, plus the existing Discord invite API. It does not contain project credentials. The member list is searchable. The two rings cycle through public human profiles and respect reduced motion. The invite count includes members whose profiles are private.

## What is shown

- EloKingsBoosting initially displays five recent posts and allows scrolling through earlier history in batches of 25 from each approved text or announcement channel in `mirrorChannels`, including customer feedback, even if Discord requires verification. Exact channel and category matches are required after stripping emoji prefixes. Duplicate names are excluded. Verify and feedback also require their original IDs. Review the allowlist before renaming or replacing channels.
- Other servers show real categories and text/announcement/voice channel names only when the @everyone base and channel permission overwrites are known to permit viewing (and message history for text). Category denies are an additional conservative veto. NSFW/uncertain channels are omitted. Channel ordering matches positions.
- Names matching ticket/support/staff/admin/mod/log/private/transcript/booster-chat/coach-chat are excluded, including categories. This intentionally omits some channels a logged-in public member could see.
- Five messages on first load per eligible text channel, 800 content characters, bounded embed fields, one safe Discord-hosted image, real reactions and timestamps. Non-image attachments and external image URLs are dropped. Bot/webhook messages are eligible only in these public channels. Outside the approved mirror, regular authors must be eligible staff.
- EloKingsBoosting uses the highest separately displayed approved role for grouping (including Bots), and the highest colored role for each name. Counts include offline members. Other servers use hoisted staff-like roles (support/staff/admin/moderator/coach/booster/developer/owner/manager), colored, highest role once per person. Other arbitrary hoisted roles are not treated as staff. At most 24 names per group, full group counts. No fabricated status, reactions or typing for fetched data.
- On EloKingsBoosting the unique role named **Customer** automatically publishes each non-bot member's Discord display name and avatar. Anyone can read this list. Notify members before assigning this role. A matching team role takes precedence so each profile appears once. Other guilds and similar role names do not enable this. Duplicate Customer roles disable automatic listing. Customer posts are eligible only in the eight approved channels. Customer mentions remain anonymized.
- The homepage requests message IDs and individual name colors with Accept `application/vnd.clutchvela.history+json` (up to 1,000 Customer entries). Older clients receive up to 24 profiles per role.

## What is never requested or intentionally published

No DMs, private channel messages, raw user/role ID fields, emails or IP fields, database records, authentication sessions or bot credentials. Channel IDs are keys; Discord avatar/image URLs inherently contain asset identifiers. Text redacts email/IP-like strings and configured secrets, but automated redaction cannot guarantee removal of all identifying prose. Review public bot/staff posts before enabling the preview. Rendering is plain text; no supplied HTML/Markdown/scripts or external image tracking executes.

## Limits and failure behavior

- One in-flight collection per warm isolate, 60s cache; stale successful snapshots may be returned for up to 6 minutes on failure. Privacy/permission changes may therefore take that long to disappear. Multiple cold isolates each have their own cache; this is not a global rate limiter.
- Honors Discord Retry-After (numeric seconds / retry_after body) and backs off on errors; no immediate retry loops. A 429 anywhere aborts collection.
- At most 40 eligible channels and 20 pages of 1000 members. Larger snapshots fail closed rather than silently omit permission data. No schema/migrations/other functions changed.
- Optional exclusions in supabase/functions/discord-preview/config.ts can narrow discovery. Includes never bypass privacy checks. All lists default empty.
- Requests must be GET with no parameters for the snapshot or exactly two numeric parameters (`channel` from the approved snapshot and `before` from the oldest message) for history and have an allowed Origin; OPTIONS supports browser preflight. CORS controls browser reads, **not authentication**: anyone who can send HTTP can imitate an Origin. This endpoint must only ever contain deliberately public data.
- Browser polls only onscreen and while the tab is visible; no more than one request at a time, 4s timeout, 60s refresh, no instant retry. Live is shown only while a server-generated snapshot is less than two minutes old. Older data says Cached preview, failure uses the labeled example.
- No CSP was found in the repository HTML/public files; none was altered. If hosting injects a CSP, allow your Supabase function origin in connect-src and https://cdn.discordapp.com https://media.discordapp.net in img-src. Do not loosen other directives.

## Restricted servers

If no channels qualify, the website displays a local channel guide with live counts. The guide uses the bundled category and channel labels only. No sample posts or reactions are shown in this mode. If no public staff profiles qualify, the function counts non-bot members of Owner, Co-Owner, EloKing and Support Staff separately without exposing profiles. A member can hold more than one role. These counts do not grant message access. Public profiles can appear under those totals.

## Optional public roster for other members

Create one Discord role named **Website Preview** with no permissions, separate from verification and purchase roles. Explain that opting in publishes the Discord display name, avatar and applicable team role on the public homepage. Assign it only to people who request this. Removing this optional role does not hide a profile independently listed through Customer or public staff roles. The normal cache and polling interval apply. Duplicate role names disable this feature. This role grants no post access. Existing public staff rules are independent.

Grant the bot View Channel and Read Message History on the eight approved channels only. Leave @everyone unchanged. The bot needs no send permission. Inform members that these channels are mirrored on the public web, including images and embeds. Never post credentials or private details there.

## Manual checks after deployment

At 360/768/1024/1440px, check clipping, the two responsive sidebar/member breakpoints and enlargement. Click and Tab/Enter through channels; check long names, images and embed text. Confirm mobile shows the main message pane cleanly. Verify visible-only polling, hidden-tab pause, stale Live expiry, network-failure fallback and reduced motion. Compare public channel visibility and roster membership against Discord. No payment or other account flow needs testing for this task.
