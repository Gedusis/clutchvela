import {protect} from "../functions/_shared/httpPolicy.ts";
import * as payments from "../functions/_shared/payments.ts";
import * as boosterAlerts from "../functions/_shared/boosterAlerts.ts";
import fs from "node:fs";
import ts from "typescript";
import { z } from "zod";

// Run the actual Deno handler offline. Only injected modules can be resolved.
export function edgeHandler(name, Stripe, db, shared = {}, fetchStub = () => { throw Error("Network disabled"); }) {
  const modules = {
    "../_shared/httpPolicy.ts": {protect},
    "../_shared/paymentAlerts.ts": {paymentAlert: () => {}},
    "../_shared/payments.ts": payments,
    "../_shared/boosterAlerts.ts": boosterAlerts,
    "npm:stripe@14.21.0": {default: Stripe},
    "npm:stripe@23.4.0": {default: Stripe},
    "https://esm.sh/@supabase/supabase-js@2.45.0": {createClient: () => db},
    "https://esm.sh/zod@4.6.7": {z},
    ...shared,
  };
  const source = fs.readFileSync("supabase/functions/" + name + "/index.ts", "utf8");
  const {outputText} = ts.transpileModule(source, {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop:false},
  });
  let handle;
  const deno = {
    serve(fn) { handle = fn; },
    env: {get: key => key === "BOOSTER_DISCORD_CLIENT_ID" ? "111111111111111111" :
      key === "STRIPE_SECRET_KEY" ? "sk_test_offline" : ["SITE_URL","DISCORD_PREVIEW_ALLOWED_ORIGINS"].includes(key) ? "https://example.invalid" : key === "CHECKOUT_ALLOWED_ORIGINS" ? "" : "fixture"},
  };
  new Function("require", "exports", "Deno", "fetch", outputText)(id => {
    if (!Object.hasOwn(modules,id)) throw Error("Unexpected import " + id);
    return modules[id];
  }, {}, deno, fetchStub);
  return handle;
}
