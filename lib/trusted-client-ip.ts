import { isIP } from "node:net";

export function trustedClientIdentity(request: Request, isVercelRuntime = process.env.VERCEL === "1"): string {
  if (!isVercelRuntime) return "untrusted-source";
  const forwardedFor = request.headers.get("x-forwarded-for")?.trim();
  if (!forwardedFor || forwardedFor.includes(",") || !isIP(forwardedFor)) {
    return "vercel-source-unavailable";
  }
  return `ip:${forwardedFor}`;
}
