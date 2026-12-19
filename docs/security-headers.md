# Browser and edge response settings

The repository contains a hosted preview packaging script, but no production hosting configuration. Apply **one** option below at the HTTPS host serving clutchvela.com, including HTML fallback routes. Confirm the provider in the production deployment dashboard. Replace PROJECT_REF.supabase.co in both HTTPS and WSS URLs with the hostname from that frontend's VITE_SUPABASE_URL. Merge with existing host rules. HSTS covers this hostname for one year, without preload or subdomains. Enable only on a host committed to HTTPS.

CSP is report-only. Check browser console violations on the landing page, checkout redirect, coaching video, uploads, realtime and account pages before enforcement. No reports leave the browser by default. To collect them centrally, add a reporting endpoint you control after deciding retention. X-Frame-Options independently denies framing. Inline style support covers existing style attributes and CSS variables. Inter and other fonts are local. CoachingPreview.tsx uses i.ytimg.com thumbnails and a youtube-nocookie.com frame on click. Discord uses discord.com for invite counts and the two image hosts below. Supabase serves APIs, storage, realtime and functions. Checkout redirects to Stripe, with no browser Stripe.js integration found.

## Cloudflare Pages or Netlify static hosting

Put this in public/_headers before building, or _headers in the published release directory. For dynamic responses use the equivalent host response rules.

```text
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  X-Frame-Options: DENY
  Strict-Transport-Security: max-age=31536000
  Content-Security-Policy-Report-Only: default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https://PROJECT_REF.supabase.co https://cdn.discordapp.com https://media.discordapp.net https://i.ytimg.com; connect-src 'self' https://PROJECT_REF.supabase.co wss://PROJECT_REF.supabase.co https://discord.com; media-src 'self' blob: https://PROJECT_REF.supabase.co; frame-src https://www.youtube-nocookie.com
```

## Vercel

Merge the headers array into vercel.json.

```json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        {
          "key": "X-Content-Type-Options",
          "value": "nosniff"
        },
        {
          "key": "Referrer-Policy",
          "value": "strict-origin-when-cross-origin"
        },
        {
          "key": "Permissions-Policy",
          "value": "camera=(), microphone=(), geolocation=()"
        },
        {
          "key": "X-Frame-Options",
          "value": "DENY"
        },
        {
          "key": "Strict-Transport-Security",
          "value": "max-age=31536000"
        },
        {
          "key": "Content-Security-Policy-Report-Only",
          "value": "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https://PROJECT_REF.supabase.co https://cdn.discordapp.com https://media.discordapp.net https://i.ytimg.com; connect-src 'self' https://PROJECT_REF.supabase.co wss://PROJECT_REF.supabase.co https://discord.com; media-src 'self' blob: https://PROJECT_REF.supabase.co; frame-src https://www.youtube-nocookie.com"
        }
      ]
    }
  ]
}
```

## Nginx

Add to the TLS server block. Include the same rules in locations that override header inheritance.

```nginx
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
add_header X-Frame-Options "DENY" always;
add_header Strict-Transport-Security "max-age=31536000" always;
add_header Content-Security-Policy-Report-Only "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob: https://PROJECT_REF.supabase.co https://cdn.discordapp.com https://media.discordapp.net https://i.ytimg.com; connect-src 'self' https://PROJECT_REF.supabase.co wss://PROJECT_REF.supabase.co https://discord.com; media-src 'self' blob: https://PROJECT_REF.supabase.co; frame-src https://www.youtube-nocookie.com" always;
```

## Edge deployment

1. Set SITE_URL to the canonical HTTPS origin. Set EDGE_ALLOWED_ORIGINS to a comma-separated list of additional exact browser origins (scheme, hostname and optional port). No wildcards or paths. If unset, the additional list falls back to CHECKOUT_ALLOWED_ORIGINS. Keep CHECKOUT_ALLOWED_ORIGINS configured separately for approved Stripe return destinations. Include local preview origins only in development.
2. Set DISCORD_PREVIEW_ALLOWED_ORIGINS to the complete comma-separated list for Discord, including the canonical site. It uses SITE_URL when omitted. Stripe webhooks and notification-email accept no browser origins. Requests without Origin continue through existing server authentication and method checks. Discord requires an approved Origin. CORS is independent of authentication.
3. Deploy all nine functions from this checkout with the shared module. Preserve each existing gateway JWT setting in supabase/config.toml. The functions are stripe-checkout, stripe-webhook, stripe-membership-checkout, stripe-membership-cancel, notification-email, operational-status, service-assistant, owner-recover and discord-preview. Publish the rebuilt frontend separately.
4. Verify allowed and disallowed preflights, a Stripe test delivery and email worker call. Check X-Request-Id against logs. Application errors expose a generic JSON body and retain their status. The boundary logs only an eight-character random ID and a fixed error category. Platform gateway and infrastructure logs are managed outside this repository.

## HTML insertion inventory

Line numbers refer to dist/app.js after this change. Each row covers a markup assignment or a caller of the dialog helper.

| Location | Value source and handling |
|---|---|
| 52, 419, 421 | Avatar strings from static IDs or review records. The avatar helper escapes attribute values. |
| 62, 71 | Review rail and grid use reviewCard, which escapes IDs, names, quotes and dates. Stars and Discord SVG are literals. |
| 117 | FAQ question and answer pairs are authored constants. |
| 119 | Catalog titles, asset filenames, keys and service labels are authored constants. Indexes are numeric. Icon names come from fixed arrays. |
| 171–172 | Service menu uses the same fixed game metadata and numeric indexes. |
| 232, 240, 242, 363 | Dialog HTML is limited to a fixed invite note, escaped review data including image attributes, or an empty enlargement container. The invite URL itself is never interpolated into HTML. |
| 241, 423 | Fixed Discord SVG and fixed join label. |

React's sole raw HTML insertion was ChartStyle in src/components/ui/chart.tsx. It now renders text children with constrained CSS identifiers and color syntax. The live Discord renderer in src/lib/discordPreview.ts uses DOM text nodes and validated image URLs. Keep the static HTML templates limited to bundled constants. Use textContent for new remote data.
