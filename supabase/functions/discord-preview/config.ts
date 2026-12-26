/** Overrides may only narrow visibility; include IDs never bypass permissions or privacy. */
export const previewConfig = {
 excludeChannelNames: [] as string[],
 excludeChannelIds: [] as string[],
 includeChannelIds: [] as string[],
};

// Only this bot's public feed can supply posts. Other directory sources are roster-only.
export const mirrorSource="https://vcpbytvylxklxhqbcgdq.supabase.co";
// Require the original channel ID and unique channel and parent names.
export const mirrorGuild="1300551510991700118";
export const mirrorChannels:Record<string,readonly [string,string]>={
 "verify":["verification","1300919861060567091"],
 "tiktok":["servers socials","1300583396564799518"],
 "instagram":["servers socials","1407762318066188309"],
 "feedback":["valorant order","1300553827514060820"],
 "welcome":["server information","1300552926137421824"],
 "boost-prices":["server information","1300553020613984390"],
 "faq":["server information","1300554455783182498"],
 "announcements":["server information","1300554264296558674"],
};
