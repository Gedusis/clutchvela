# Mobile Discord preview panels

The welcome header was a flex item retaining the global header z-index. It could paint above the narrow member drawer. Its z-index is now reset. On narrow containers, members and channels use an opaque full-width view and the chat column is hidden until the view is closed, so messages cannot overlap roster artwork.

The member toggle changes to “Back to chat”, exposes expanded/control relationships and closes when pressed again. Selecting a channel returns to the chat. Escape closes the active narrow panel and restores focus, including WebKit's non-focusing button-click behavior; an expanded dialog remains open until the next Escape. The current channel and chat scroll position are preserved. Wide previews retain the side-by-side layout.

`scripts/check-discord-panels.mjs` passed eight Chromium/WebKit viewport combinations (360, 390, 430 and 1440 pixels), including panel geometry, hidden chat, channel selection, scroll/focus restoration, enlarged preview, accessibility and overflow. WebKit mobile member screenshots were inspected. No physical iPhone test is claimed.
