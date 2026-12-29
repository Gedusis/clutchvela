// Selected from the public Discord feedback channel. Never import the private
// gallery, account handles, profile images or attachments into the storefront.
const feedback = [
  ["2026-05-08", "Gold 3 → Platinum 3", "As always, everything went very well and you can trust them completely."],
  ["2025-11-12", "Iron 3 → Silver 2", "thank you for getting me from iron 3-silver 2 in 2 days! responsive and fast!"],
  ["2026-01-23", "Returning player", "My second time buying their service! Well done"],
  ["2025-11-08", "Ascendant 1 → Ascendant 2", "From asc 1 to asc 2 in one day. NA server. Really recommend it! Thank you"],
  ["2025-10-04", "Platinum 1 → Diamond 1", "P1 To D1, beautiful, I really recommend it"],
  ["2025-09-23", "Gold 3 → Diamond 1", "g3 to d1 thanks to the booster. they are very good"],
  ["2025-09-21", "Diamond 2 → Ascendant 1", "D2-a1 in under a day amazing service super friendly always get me updated would really recommend"],
  ["2025-09-11", "Iron 1 → Silver 1", "Iron 1 to silver 1, very great, friendly and fast service with updates everyday. Highly recommended!!"],
  ["2026-04-16", "Player feedback", "Always reliable! Thanks alot!"],
  ["2025-08-25", "Platinum 1 → Diamond 1", "P1 to D1 , done in 3 days as they said , fast and trustable totally reccomend to buy from them"],
  ["2025-08-18", "Silver 3 → Gold 3", "S3 to G3 booster is Very Kind! For sure i will buy again the service next act!!!"],
  ["2025-08-08", "Bronze 2 → Silver 1", "Boost from bronze2 to sliver one was perfect fast legit cheap they were very nice to me! I will buy again in the future"],
];

export function storefrontFeedback(doc) {
  const section = doc.querySelector("#reviews");
  const rail = section.querySelector(".rvRail");
  rail.id = "player-feedback";
  rail.tabIndex = 0;
  const toggle = section.querySelector(".rvAll");
  toggle.setAttribute("aria-controls",rail.id);
  toggle.querySelector(".avatars").remove();
  const controls = doc.createElement("div");
  controls.className = "rvControls";
  const pause = doc.createElement("button");
  pause.type = "button";
  pause.className = "rvPause";
  pause.setAttribute("aria-controls",rail.id);
  pause.textContent = "Pause";
  toggle.replaceWith(controls);
  controls.append(pause,toggle);

  const group = doc.createElement("div");
  group.className = "rvGroup";
  const format = new Intl.DateTimeFormat("en-GB",{month:"long",year:"numeric",timeZone:"UTC"});
  for(const [date,title,quote] of feedback) {
    const card = doc.createElement("article");
    card.className = "rvCard";
    const result = doc.createElement("h3");
    result.className = "rvResult";
    result.textContent = title;
    const message = doc.createElement("blockquote");
    message.className = "rvQuote";
    message.lang = "en";
    message.textContent = "“"+quote+"”";
    const by = doc.createElement("div");
    by.className = "rvBy";
    // Keep the static build anonymous. Live bylines use only the public feedback channel.
    const face = doc.createElement("span");
    face.className = "rvFace";
    face.setAttribute("aria-hidden","true");
    face.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><use href="/clutch-icons.svg#user"/></svg>';
    const details = doc.createElement("span");
    const author = doc.createElement("b");
    author.textContent = "Discord player";
    const when = doc.createElement("time");
    when.dateTime = date;
    when.textContent = format.format(new Date(date));
    details.append(author,when);
    const source = doc.createElement("span");
    source.setAttribute("data-discord-icon","");
    source.setAttribute("role","img");
    source.setAttribute("aria-label","Discord");
    by.append(face,details,source);
    card.append(result,message,by);
    group.append(card);
  }
  rail.append(group);
}
