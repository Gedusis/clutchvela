/** Keep the checkout browser's session without allowing arbitrary redirect hosts. */
export function checkoutOrigin(
  requestOrigin: string | null,
  siteUrl: string | undefined,
  extraOrigins = "",
): string {
  if (!siteUrl) throw Error("SITE_URL is not configured");
  const normalize = (value: string) => {
    const url = new URL(value);
    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password
    )
      throw Error("Invalid checkout origin configuration");
    return url.origin;
  };
  const canonical = normalize(siteUrl);
  const allowed = new Set([
    canonical,
    ...extraOrigins
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)
      .map(normalize),
  ]);
  return requestOrigin && allowed.has(requestOrigin)
    ? requestOrigin
    : canonical;
}
