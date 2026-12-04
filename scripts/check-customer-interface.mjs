import { createClient } from "@supabase/supabase-js";
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
const require = createRequire(import.meta.url),
  root = process.env.TEMP + "/cv-launch-qa/node_modules";
const { chromium } = require(root + "/playwright"),
  { default: AxeBuilder } = require(root + "/@axe-core/playwright");
const url = "https://vcpbytvylxklxhqbcgdq.supabase.co",
  origin = "http://127.0.0.1:8175";
const service = process.env.CLUTCHVELA_QA_SERVICE_KEY,
  pub = process.env.CLUTCHVELA_QA_PUBLISHABLE_KEY;
if (!service || !pub) throw Error("Staging credentials required");
const opts = { auth: { persistSession: false, autoRefreshToken: false } },
  admin = createClient(url, service, opts);
const users = [],
  report = [],
  errors = [];
let browser;
const must = (r, label) => {
  if (r.error) throw Error(label + ": " + r.error.message);
  return r.data;
};
async function account(role) {
  const email = `cv-qa-ui-${role}-${crypto.randomUUID()}@example.invalid`,
    password = `Cv!${crypto.randomUUID()}Z9`;
  const id = must(
    await admin.auth.admin.createUser({ email, password, email_confirm: true }),
    "Create QA account",
  ).user.id;
  users.push(id);
  if (role === "staff")
    must(
      await admin.from("user_roles").insert({ user_id: id, role: "admin" }),
      "QA admin",
    );
  const client = createClient(url, pub, opts),
    session = must(
      await client.auth.signInWithPassword({ email, password }),
      "QA login",
    ).session;
  const context = await browser.newContext({
    viewport:
      role === "staff"
        ? { width: 1440, height: 1000 }
        : { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  await context.addInitScript(
    ({ origin, session }) => {
      if (location.origin === origin)
        localStorage.setItem(
          "sb-vcpbytvylxklxhqbcgdq-auth-token",
          JSON.stringify(session),
        );
    },
    { origin, session },
  );
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  return { id, client, page };
}
async function audit(page, label) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  report.push({
    label,
    overflow,
    violations: result.violations.map((item) => ({
      id: item.id,
      nodes: item.nodes.map((node) => ({
        target: node.target,
        summary: node.failureSummary,
      })),
    })),
  });
  console.log(
    label +
      ": overflow=" +
      overflow +
      ", violations=" +
      result.violations.length,
  );
}
try {
  browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  const staff = await account("staff"),
    customer = await account("customer");
  await staff.page.goto(origin + "/admin");
  const calendar = staff.page.locator("#coaching-calendar");
  await calendar
    .getByRole("heading", { name: "Your coaching availability" })
    .waitFor();
  const dates = await staff.page.evaluate(() =>
    [10, 11].map((hour) => {
      const date = new Date();
      date.setDate(date.getDate() + 2);
      date.setHours(hour, 0, 0, 0);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00`;
    }),
  );
  for (const date of dates) {
    await calendar.locator('input[type="datetime-local"]').fill(date);
    await calendar
      .getByRole("button", { name: "Publish time", exact: true })
      .click();
    await calendar.locator('input[type="datetime-local"]').waitFor();
    await staff.page.waitForFunction(
      () =>
        document.querySelector(
          '#coaching-calendar input[type="datetime-local"]',
        ).value === "",
    );
  }
  await customer.page.goto(origin + "/coaching-studio");
  const consent = customer.page.getByRole("button", { name: "Essential only", exact: true });
  if (await consent.count()) await consent.click();
  await customer.page
    .locator('#coaching-calendar [data-date="' + dates[0].slice(0, 10) + '"]')
    .click();
  await customer.page
    .getByRole("button", { name: "Book session", exact: true })
    .first()
    .click();
  await customer.page
    .getByText("Session confirmed. You can find it below.", { exact: true })
    .waitFor();
  await customer.page
    .getByRole("button", { name: "Reschedule", exact: true })
    .last()
    .click();
  await customer.page
    .locator("#coaching-calendar")
    .getByRole("button", { name: "Reschedule", exact: true })
    .first()
    .click();
  await customer.page
    .getByRole("button", { name: "Cancel session", exact: true })
    .click();
  await customer.page.getByText("Cancelled", { exact: true }).waitFor();
  await audit(customer.page, "Customer coaching calendar");
  await customer.page.screenshot({
    path: ".openai/qa/coaching-mobile.png",
    fullPage: true,
  });
  await customer.page.goto(origin + "/dashboard");
  await customer.page.locator("#notifications").waitFor();
  await customer.page
    .locator("#notifications")
    .getByRole("button", { name: "Mark all read", exact: true })
    .click();
  await audit(customer.page, "Customer dashboard and persistent inbox");
  await customer.page.goto(origin + "/aim-training");
  await customer.page.locator("#routine-builder button").first().click();
  await customer.page
    .getByRole("button", { name: "Schedule the next 7 days", exact: true })
    .click();
  await customer.page
    .locator("#practice-calendar")
    .getByRole("button", { name: "Mark done", exact: true })
    .first()
    .click();
  await customer.page
    .locator("#practice-calendar")
    .getByRole("button", { name: "Completed", exact: true })
    .waitFor();
  const plan = await customer.page.evaluate(
    (id) => JSON.parse(localStorage.getItem("cv-practice-plan:" + id)),
    customer.id,
  );
  if (plan.length !== 7 || plan.filter((day) => day.done).length !== 1)
    throw Error("Practice calendar did not persist");
  await audit(customer.page, "Customer routine and scheduled week");
  const menu = customer.page.getByRole("button", { name: "Menu", exact: true });
  await menu.click();
  await customer.page.keyboard.press("Escape");
  if (
    (await menu.getAttribute("aria-expanded")) !== "false" ||
    !(await menu.evaluate((element) => element === document.activeElement))
  )
    throw Error("Mobile menu Escape/focus failed");
  await audit(staff.page, "Admin coaching availability");
  console.log(
    "PASS customer booking, reschedule, cancellation, notification read state, routine scheduling and keyboard menu",
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await browser?.close();
  for (const id of users) {
    must(
      await admin.from("coaching_sessions").delete().eq("user_id", id),
      "Clean QA sessions",
    );
    must(
      await admin.from("coaching_slots").delete().eq("coach_id", id),
      "Clean QA slots",
    );
  }
  for (const id of users)
    must(await admin.auth.admin.deleteUser(id), "Remove QA user");
  await mkdir(".openai/qa", { recursive: true });
  await writeFile(
    ".openai/qa/customer-interface.json",
    JSON.stringify({ report, errors }, null, 2),
  );
}
if (
  errors.length ||
  report.some((row) => row.overflow || row.violations.length)
)
  process.exitCode = 1;
