# Public Discord preview v1

The exact executable contract and validator are in supabase/functions/discord-preview/schema.ts (shared with the browser). Unknown keys are rejected at every level.

- version: 1; generatedAt: ISO timestamp of the last successful complete snapshot.
- guild: {name: "ClutchVela", members: nonnegative integer, online: nonnegative integer}.
- categories: [{name, channels: [{id, name, kind: "text" | "announcement" | "voice", messages}]}]. Only channel IDs are returned as keys. Category names and order match Discord; uncategorized channels have an empty category name.
- messages (at most 5 per channel, oldest first): [{author, content, timestamp, embeds, image, reactions}]. Content is plain text, at most 800 characters. Mentions resolve only to publishable staff, roles and channels; other mentions become generic labels. No HTML or Markdown execution.
- author / group member: {name, avatar: HTTPS Discord CDN URL | null, bot: boolean, status?: "online" | "idle" | "dnd"}. REST supplies no presence; status is omitted. Avatar URLs necessarily contain Discord asset identifiers, but no user ID fields are exposed.
- embeds (at most 3 per message): [{title, description, color: #rrggbb, fields: [{name, value}]}]. At most 8 fields; 100/400 character field limits. Only one image per message, on the Discord CDN; other attachments and external image URLs are dropped.
- reactions (at most 8): [{emoji: Unicode or custom emoji name, count: nonnegative integer}]. No invented increments for live messages.
- groups: [{name, color: #rrggbb, count, members}]. Only hoisted staff-like roles. One highest eligible role per member. At most 24 named members per group; count is the full group size. No member IDs.
- customersCount: distinct members holding a customer/client/buyer/member/verified/server-booster role, as a count only. Mixed staff/customer accounts are excluded from named lists and member-authored messages.

All text is bounded plain text; email-like strings, IP-like strings, long numeric identifiers and exact configured secrets are redacted. This is data minimization, not a guarantee that staff cannot type identifying information into a public message. Bot/webhook messages are publishable only inside eligible public channels. Customer attachments are never fetched separately. No DMs, presence gateway, database or browser credentials are involved.
