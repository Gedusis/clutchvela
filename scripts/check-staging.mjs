// Hosted acceptance checks. Only the explicitly named disposable staging project is allowed.
// Credentials stay in the process environment and are never printed or written to the repo.
import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";

const url = "https://vcpbytvylxklxhqbcgdq.supabase.co";
const publicKey = process.env.CLUTCHVELA_QA_PUBLISHABLE_KEY;
const serviceKey = process.env.CLUTCHVELA_QA_SERVICE_KEY;
if (!publicKey || !serviceKey)
  throw Error("Staging QA credentials are required");
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, serviceKey, options);
const clients = [],
  users = [],
  objects = [],
  orders = [],
  bookings = [],
  availability = [],
  clips = [],
  threads = [];
const channels = [];
const run = crypto.randomUUID();
const checks = [];
function assert(value, message) {
  if (!value) throw Error(message);
}
function must(response, step) {
  if (response.error) throw Error(step + ": " + response.error.message);
  return response.data;
}
function pass(message) {
  checks.push(message);
  console.log("PASS " + message);
}
async function account(label) {
  const email = `cv-qa-${label}-${run}@example.invalid`,
    password = `Cv!${crypto.randomUUID()}aZ9`;
  const data = must(
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: "QA staging " + label },
    }),
    "Create QA account",
  );
  users.push(data.user.id);
  const client = createClient(url, publicKey, options);
  clients.push(client);
  must(
    await client.auth.signInWithPassword({ email, password }),
    "Sign in QA account",
  );
  return { id: data.user.id, email, client };
}
async function watch(client, table, filter) {
  let resolveEvent;
  const event = new Promise((resolve) => {
    resolveEvent = resolve;
  });
  const channel = client
    .channel("qa-" + table + "-" + run)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table, filter },
      resolveEvent,
    );
  channels.push([client, channel]);
  let joined = false,
    postgresReady = false,
    checkReady = () => {};
  channel.on("system", {}, (payload) => {
    if (payload.extension === "postgres_changes" && payload.status === "ok") {
      postgresReady = true;
      checkReady();
    }
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error("Realtime subscription timeout: " + table)),
      30000,
    );
    checkReady = () => {
      if (joined && postgresReady) {
        clearTimeout(timer);
        resolve();
      }
    };
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        joined = true;
        checkReady();
      }
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        clearTimeout(timer);
        reject(Error("Realtime unavailable: " + table));
      }
    });
  });
  return () =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(Error("Realtime event timeout: " + table)),
        15000,
      );
      event.then((value) => {
        clearTimeout(timer);
        resolve(value);
      });
    });
}
async function cleanup() {
  const failures = [];
  for (const [client, channel] of channels) await client.removeChannel(channel);
  for (const [bucket, path] of objects) {
    const result = await admin.storage.from(bucket).remove([path]);
    if (result.error) failures.push("storage " + bucket);
  }
  const remove = async (table, field, ids) => {
    if (!ids.length) return;
    const result = await admin.from(table).delete().in(field, ids);
    if (result.error) failures.push(table + ": " + result.error.message);
  };
  await remove("coaching_sessions", "id", bookings);
  await remove("coaching_slots", "id", availability);
  await remove("coaching_clips", "id", clips);
  await remove("support_threads", "id", threads);
  await remove("reviews", "order_id", orders);
  await remove("booster_earnings", "order_id", orders);
  await remove("token_ledger", "user_id", users);
  await remove("credit_ledger", "user_id", users);
  await remove("orders", "id", orders);
  for (const id of users) {
    const result = await admin.auth.admin.deleteUser(id);
    if (result.error) failures.push("QA account: " + result.error.message);
  }
  for (const client of clients) await client.removeAllChannels();
  if (failures.length)
    throw Error("QA cleanup needs attention: " + failures.join("; "));
}

try {
  const a = await account("customer"),
    b = await account("other"),
    staff = await account("staff"),
    booster = await account("booster");
  must(
    await admin.from("user_roles").insert([
      { user_id: staff.id, role: "admin" },
      { user_id: booster.id, role: "booster" },
    ]),
    "QA staff roles",
  );
  const profile = must(
    await a.client
      .from("profiles")
      .select("user_id")
      .eq("user_id", a.id)
      .single(),
    "Created profile",
  );
  assert(profile.user_id === a.id, "Profile trigger failed");
  assert(
    must(
      await b.client.from("profiles").select("user_id").eq("user_id", a.id),
      "Foreign profile lookup",
    ).length === 0,
    "Foreign profile exposed",
  );
  assert(
    (
      await a.client
        .from("profiles")
        .update({ credit_balance: 999 })
        .eq("user_id", a.id)
    ).error,
    "Customer changed financial balance",
  );
  assert(
    (await a.client.from("user_roles").insert({ user_id: a.id, role: "admin" }))
      .error,
    "Customer granted admin role",
  );
  const ownerAttempt = await a.client.functions.invoke("owner-recover", {
    body: {},
  });
  assert(
    ownerAttempt.error?.context?.status === 403,
    "Non-owner recovery was not denied",
  );
  pass(
    "Hosted login, profile creation, customer isolation and financial/role protection",
  );

  const guest = createClient(url, publicKey, options);
  clients.push(guest);
  const anonymous = must(
    await guest.auth.signInAnonymously(),
    "Anonymous checkout identity",
  );
  users.push(anonymous.user.id);
  assert(
    (
      await guest.from("coaching_clips").insert({
        title: "QA rejected guest",
        game: "cs2",
        storage_path: anonymous.user.id + "/no.webm",
      })
    ).error,
    "Guest bypassed registered coaching requirement",
  );
  pass(
    "Anonymous checkout identity works; registered coaching boundary enforced",
  );

  const clipPath = a.id + "/qa-" + run + ".webm";
  const media = await readFile(
    new URL("../public/media/clutchvela-coaching.webm", import.meta.url),
  );
  must(
    await a.client.storage
      .from("coaching-clips")
      .upload(clipPath, media, { contentType: "video/webm" }),
    "Private clip upload",
  );
  objects.push(["coaching-clips", clipPath]);
  const clip = must(
    await a.client
      .from("coaching_clips")
      .insert({
        title: "QA staging clip — temporary",
        game: "valorant",
        storage_path: clipPath,
      })
      .select("id")
      .single(),
    "Clip metadata",
  );
  clips.push(clip.id);
  assert(
    must(
      await b.client.from("coaching_clips").select("id").eq("id", clip.id),
      "Foreign clips",
    ).length === 0,
    "Foreign clip metadata exposed",
  );
  assert(
    (
      await b.client.storage
        .from("coaching-clips")
        .createSignedUrl(clipPath, 60)
    ).error,
    "Foreign clip file exposed",
  );
  must(
    await a.client.storage.from("coaching-clips").createSignedUrl(clipPath, 60),
    "Owner clip playback",
  );
  const noteEvent = await watch(
    a.client,
    "coaching_notes",
    "clip_id=eq." + clip.id,
  );
  must(
    await staff.client.from("coaching_notes").insert({
      clip_id: clip.id,
      sender_id: staff.id,
      at_seconds: 2,
      message: "QA timestamp note",
    }),
    "Staff timestamp note",
  );
  assert(
    must(
      await a.client.from("coaching_notes").select("id").eq("clip_id", clip.id),
      "Own note read",
    ).length === 1,
    "Owner cannot read inserted note",
  );
  await noteEvent();
  must(
    await a.client
      .from("coaching_clips")
      .update({ publication_consent: true })
      .eq("id", clip.id),
    "Consent opt-in",
  );
  must(
    await a.client
      .from("coaching_clips")
      .update({ publication_consent: false })
      .eq("id", clip.id),
    "Consent withdrawal",
  );
  pass(
    "Real private video upload/playback, foreign denial, consent and realtime timestamp note",
  );

  const requested = new Date(Date.now() + 86400000).toISOString();
  const booking = must(
    await a.client
      .from("coaching_sessions")
      .insert({
        requested_at: requested,
        timezone: "Europe/Vilnius",
        game: "valorant",
      })
      .select("id")
      .single(),
    "Session request",
  );
  bookings.push(booking.id);
  const unauthorized = must(
    await a.client
      .from("coaching_sessions")
      .update({ status: "confirmed", coach_id: a.id })
      .eq("id", booking.id)
      .select("id"),
    "Customer confirmation denial",
  );
  assert(!unauthorized.length, "Customer confirmed own appointment");
  const sessionEvent = await watch(
    a.client,
    "coaching_sessions",
    "user_id=eq." + a.id,
  );
  must(
    await staff.client
      .from("coaching_sessions")
      .update({ status: "confirmed", coach_id: staff.id })
      .eq("id", booking.id),
    "Staff booking confirmation",
  );
  await sessionEvent();
  pass("Staff-confirmed session request with real realtime notification");

  const future = new Date(Date.now() + 172800000), next = new Date(future.getTime() + 3600000);
  const published = must(await staff.client.from("coaching_slots").insert([
    { coach_id: staff.id, starts_at: future.toISOString(), game: "cs2" },
    { coach_id: staff.id, starts_at: next.toISOString(), game: "cs2" },
  ]).select("id,starts_at"), "Publish coaching availability");
  availability.push(...published.map(row => row.id));
  published.sort((a,b) => a.starts_at.localeCompare(b.starts_at));
  const listed = must(await a.client.rpc("available_coaching_slots", { _game: "cs2", _from: future.toISOString(), _until: new Date(next.getTime()+3600000).toISOString() }), "Read published availability");
  assert(listed.some(row => row.id === published[0].id), "Published slot absent");
  const booked = must(await a.client.rpc("book_coaching_slot", { _slot: published[0].id, _timezone: "Europe/Vilnius" }), "Book published time");
  bookings.push(booked.id);
  assert((await b.client.rpc("book_coaching_slot", { _slot: published[0].id, _timezone: "Europe/Vilnius" })).error, "Slot double-booked");
  assert((await b.client.rpc("cancel_coaching_session", { _session: booked.id })).error, "Foreign session cancelled");
  must(await a.client.rpc("book_coaching_slot", { _slot: published[1].id, _timezone: "Europe/Vilnius", _replace: booked.id }), "Reschedule own session");
  must(await a.client.rpc("cancel_coaching_session", { _session: booked.id }), "Cancel own session");
  const notices = must(await a.client.from("user_notifications").select("id").eq("user_id", a.id), "Persistent notifications");
  assert(notices.length >= 3, "Session changes not persisted in inbox");
  assert(!must(await b.client.from("user_notifications").select("id").eq("user_id", a.id), "Foreign inbox").length, "Foreign inbox exposed");
  must(await a.client.from("user_notifications").update({ read_at: new Date().toISOString() }).eq("id", notices[0].id), "Mark notification read");
  assert((await a.client.from("user_notifications").update({ path: "/admin" }).eq("id", notices[0].id)).error, "Notification modified by customer");
  pass("Published slot booking/rescheduling/cancellation, double-book prevention and private persistent inbox");

  const orderId = crypto.randomUUID();
  orders.push(orderId);
  const checkout = {
    id: orderId,
    session: "cs_qa_" + run,
    game: "valorant",
    from_rank: "Iron I",
    to_rank: "Iron III",
    from_index: 0,
    to_index: 2,
    region: "EU",
    mode: "solo",
    addons: [],
    priority: false,
    base: 10,
    total: 10,
    tier: 0,
    member_discount: 0,
    friend: "",
    pct: 0,
    friend_discount: 0,
    credits: 0,
    waived: false,
    contact_email: a.email,
    country: "LT",
    selection: "game=valorant&service=rank&from=0&to=2",
  };
  must(
    await admin.rpc("reserve_checkout", { customer: a.id, details: checkout }),
    "QA order reservation",
  );
  must(
    await admin.rpc("settle_checkout", {
      oid: orderId,
      sid: checkout.session,
      buyer: a.id,
      cents: 1000,
      currency: "eur",
      intent: "pi_qa_" + run,
      expired: false,
    }),
    "Simulated QA payment settlement",
  );
  must(
    await admin.from("booster_profiles").insert({
      user_id: booster.id,
      display_name: "QA staging booster — temporary",
      is_verified: true,
      is_active: true,
    }),
    "QA verified booster profile",
  );
  assert(
    (await b.client.rpc("claim_order", { _order_id: orderId })).error,
    "Unverified customer claimed order",
  );
  must(
    await booster.client.rpc("claim_order", { _order_id: orderId }),
    "Verified claim",
  );
  assert(must(
    await a.client.rpc("send_order_message", { _order_id: orderId, _message: "QA customer message" }),
    "Order chat",
  ) === "sent", "Chat message was blocked");
  assert(
    must(
      await b.client
        .from("order_messages")
        .select("id")
        .eq("order_id", orderId),
      "Foreign chat",
    ).length === 0,
    "Foreign chat exposed",
  );
  const attachmentPath = orderId + "/" + a.id + "/qa.png";
  const image = await readFile(
    new URL(
      "../public/media/clutchvela-coaching-vertical-poster.png",
      import.meta.url,
    ),
  );
  must(
    await a.client.storage
      .from("order-attachments")
      .upload(attachmentPath, image, { contentType: "image/png" }),
    "Order attachment upload",
  );
  objects.push(["order-attachments", attachmentPath]);
  must(
    await a.client.from("order_attachments").insert({
      order_id: orderId,
      user_id: a.id,
      filename: "QA-staging.png",
      storage_path: attachmentPath,
    }),
    "Attachment metadata",
  );
  must(
    await booster.client.storage
      .from("order-attachments")
      .createSignedUrl(attachmentPath, 60),
    "Assigned booster attachment",
  );
  must(
    await booster.client.rpc("release_order", { _order_id: orderId }),
    "Release QA order",
  );
  assert(
    (
      await booster.client.storage
        .from("order-attachments")
        .createSignedUrl(attachmentPath, 60)
    ).error,
    "Released booster retained attachment access",
  );
  must(
    await booster.client.rpc("claim_order", { _order_id: orderId }),
    "Reclaim QA order",
  );
  must(
    await booster.client.rpc("record_order_status", {
      _order_id: orderId,
      _status: "in_progress",
      _note: "QA progress",
    }),
    "Atomic status event",
  );
  const proofPath = orderId + "/" + booster.id + "/" + crypto.randomUUID() + ".png";
  must(await booster.client.storage.from("order-attachments").upload(proofPath, image, { contentType: "image/png" }), "Upload completion screenshot");
  objects.push(["order-attachments", proofPath]);
  assert(must(await booster.client.rpc("booster_complete_order", {
    _order_id: orderId, _message: "Order complete", _image_path: proofPath,
  }), "Complete QA order") === "completed", "Expected proof and completion");
  must(
    await booster.client.rpc("complete_order_with_payout", {
      _order_id: orderId,
    }),
    "Completion replay",
  );
  const earnings = must(
    await admin.from("booster_earnings").select("id").eq("order_id", orderId),
    "Payout ledger",
  );
  assert(earnings.length === 1, "Payout replay duplicated");
  pass(
    "Hosted order/chat/attachment lifecycle and one payout — simulated payment, not a Stripe purchase",
  );

  const thread = must(
    await a.client.rpc("submit_contact", {
      contact_name: "QA staging",
      email: a.email,
      title: "QA temporary support ticket",
      body: "QA support delivery check",
    }),
    "Support ticket",
  );
  threads.push(thread);
  const ticket = must(
    await a.client
      .from("support_threads")
      .select("id")
      .eq("id", thread)
      .single(),
    "Own support ticket",
  );
  assert(ticket.id === thread, "Ticket missing");
  assert(
    must(
      await b.client.from("support_threads").select("id").eq("id", thread),
      "Foreign ticket",
    ).length === 0,
    "Foreign support ticket exposed",
  );
  must(
    await a.client.rpc("published_order_reviews", {
      _game: "valorant",
      _service: "rank",
    }),
    "Public completed review filter",
  );
  pass("Account support ticket isolation and hosted public review endpoint");
} catch (error) {
  console.error("FAIL " + error.message);
  process.exitCode = 1;
} finally {
  try {
    await cleanup();
    console.log("QA accounts, files and records removed.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
console.log(checks.length + " hosted acceptance groups passed.");
