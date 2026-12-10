const encoder = new TextEncoder();
const decoder = new TextDecoder();
const accessKeys = new Map();

function decode(segment) {
  return Uint8Array.from(atob(segment.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
}

async function identity(request, env, audience) {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token || !audience || !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_TEAM ?? "")) return null;
  try {
    const issuer = `https://${env.ACCESS_TEAM}`;
    const [header, payload, signature, extra] = token.split(".");
    if (!signature || extra !== undefined) return null;
    const { alg, kid } = JSON.parse(decoder.decode(decode(header)));
    const claims = JSON.parse(decoder.decode(decode(payload)));
    const now = Date.now();
    if (alg !== "RS256" || !kid || claims.iss !== issuer || !Array.isArray(claims.aud)
      || !claims.aud.includes(audience) || !Number.isFinite(claims.exp) || claims.exp * 1000 <= now
      || (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf * 1000 > now))) return null;
    let cached = accessKeys.get(issuer);
    if (!cached || cached.expires <= now) {
      const response = await fetch(`${issuer}/cdn-cgi/access/certs`, { redirect: "error" });
      if (!response.ok) return null;
      cached = { keys: (await response.json()).keys, expires: now + 300_000 };
      accessKeys.set(issuer, cached);
    }
    const jwk = cached.keys.find(key => key.kid === kid && key.kty === "RSA");
    if (!jwk) return null;
    const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
    const key = await crypto.subtle.importKey("jwk", jwk, algorithm, false, ["verify"]);
    return await crypto.subtle.verify(algorithm, key, decode(signature), encoder.encode(`${header}.${payload}`))
      ? claims : null;
  } catch {
    return null;
  }
}

function response(body, status = 200, type = "text/plain; charset=utf-8") {
  return new Response(body, { status, headers: {
    "Content-Type": type,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    "Referrer-Policy": "no-referrer",
  } });
}

async function serveAsset(request, env) {
  const asset = await env.ASSETS.fetch(request);
  const headers = new Headers(asset.headers);
  headers.set("Cache-Control", "private, no-store");
  headers.set("Referrer-Policy", "no-referrer");
  return new Response(asset.body, { status: asset.status, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!env.ATELIER_HOST || url.hostname !== env.ATELIER_HOST) return response("Not found", 404);
    if (!await identity(request, env, env.ATELIER_AUD)) return response("Authentication required", 401);
    if (!["GET", "HEAD"].includes(request.method)) return response("Method not allowed", 405);
    return serveAsset(request, env);
  },
};
