type Handler = (request: Request) => Promise<Response>;
type Policy = "browser" | "server" | "discord";
type ReadEnv = (name: string) => string | undefined;

function allowed(origin: string, env: ReadEnv) {
  try {
    const url = new URL(origin);
    if (!["https:", "http:"].includes(url.protocol) || url.origin !== origin) return false;
    return [env("SITE_URL"), env("EDGE_ALLOWED_ORIGINS") ?? env("CHECKOUT_ALLOWED_ORIGINS")]
      .flatMap(value => (value ?? "").split(","))
      .some(value => value.trim().replace(/\/$/, "") === origin);
  } catch { return false; }
}

function failure(status: number, headers: Headers, cause?: unknown) {
  const id = crypto.randomUUID().slice(0, 8);
  // Never log arbitrary error.name, messages, request metadata or provider objects.
  const kind = cause instanceof TypeError ? "TypeError" : cause instanceof SyntaxError ? "SyntaxError"
    : cause !== undefined ? "Error" : status >= 500 ? "ServerError" : "RequestError";
  console.warn(id, kind);
  headers.set("X-Request-Id", id);
  headers.set("Cache-Control", "no-store");
  return Response.json({error: status >= 500 ? "Service unavailable" : "Invalid request"}, {status, headers});
}

export function protect(handler: Handler, policy: Policy, env: ReadEnv): Handler {
  return async request => {
    const origin = request.headers.get("Origin");
    const headers = new Headers({Vary: "Origin"});
    try {
      // Discord already validates its own origin list and GET preflight in its handler.
      if (policy !== "discord" && origin !== null) {
        if (policy === "server" || !allowed(origin, env)) return failure(403, headers);
        headers.set("Access-Control-Allow-Origin", origin);
        headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
        headers.set("Access-Control-Allow-Headers", "authorization, x-client-info, apikey, content-type");
        headers.set("Access-Control-Expose-Headers", "X-Request-Id");
      }
      const result = await handler(request);
      if (result.status >= 400) {
        for (const key of ["Retry-After", "Allow", "WWW-Authenticate"]) {
          const value = result.headers.get(key);
          if (value) headers.set(key, value);
        }
        if (policy === "discord" && origin && result.headers.get("Access-Control-Allow-Origin") === origin)
          headers.set("Access-Control-Allow-Origin", origin);
        return failure(result.status, headers);
      }
      if (policy === "discord") return result;
      headers.forEach((value,key) => result.headers.set(key,value));
      return result;
    } catch (error) {
      return failure(500, headers, error);
    }
  };
}
