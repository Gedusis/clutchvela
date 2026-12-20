/** Overrides may only narrow visibility; include IDs never bypass permissions or privacy. */
export const previewConfig = {
 excludeChannelNames: [] as string[],
 excludeChannelIds: [] as string[],
 includeChannelIds: [] as string[],
};

// Exact public website directory approved for this server. Known IDs are pinned.
// Other pairs require unique channel and parent names once visible to the bot.
export const mirrorGuild="1300551510991700118";
export const mirrorChannels:Record<string,readonly [string,string]>={
 "verify":["verification","1300919861060567091"],
 "tiktok":["servers socials",""],
 "instagram":["servers socials",""],
 "feedback":["valorant order","1300553827514060820"],
 "welcome":["server information",""],
 "boost-prices":["server information",""],
 "faq":["server information",""],
 "announcements":["server information",""],
};
