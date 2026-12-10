import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";

test("Atelier rejects unauthenticated, mis-signed and alternate-host asset requests", async t => {
  const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) };
  const keys = await crypto.subtle.generateKey(algorithm, true, ["sign", "verify"]);
  const jwk = { ...await crypto.subtle.exportKey("jwk", keys.publicKey), kid: "test" };
  t.mock.method(globalThis, "fetch", async url => {
    assert.equal(url, "https://test.cloudflareaccess.com/cdn-cgi/access/certs");
    return Response.json({ keys: [jwk] });
  });
  const env = {
    ATELIER_HOST: "atelier.test",
    ACCESS_TEAM: "test.cloudflareaccess.com",
    ATELIER_AUD: "atelier",
    ASSETS: { fetch: async () => new Response("Prototype asset") },
  };
  const toBase64 = value => Buffer.from(value).toString("base64url");
  async function token(claims = {}) {
    const body = [JSON.stringify({ alg: "RS256", kid: "test" }), JSON.stringify({
      iss: "https://test.cloudflareaccess.com", aud: ["atelier"], exp: Math.floor(Date.now() / 1000) + 60, ...claims,
    })].map(toBase64).join(".");
    const signature = await crypto.subtle.sign(algorithm, keys.privateKey, new TextEncoder().encode(body));
    return `${body}.${toBase64(signature)}`;
  }
  const call = (host, path, jwt, method = "GET") => worker.fetch(new Request(`https://${host}.test${path}`, {
    method, headers: jwt ? { "Cf-Access-Jwt-Assertion": jwt } : {},
  }), env);
  for (const path of ["/", "/assets/lab.css", "/works/hanoi/", "/works/hanoi/view.js", "/works/resistance-bridge/preview.png", "/atelier-works.json"]) {
    assert.equal((await call("atelier", path)).status, 401);
  }
  assert.equal((await call("atelier", "/", await token({ aud: ["elsewhere"] }))).status, 401);
  assert.equal((await call("atelier", "/", await token({ exp: 1 }))).status, 401);
  const jwt = await token();
  assert.equal((await call("atelier", "/", jwt.replace(/\.[^.]+$/, ".AA"))).status, 401);
  assert.equal((await call("alias", "/", jwt)).status, 404);
  assert.equal((await call("atelier", "/", jwt, "POST")).status, 405);
  const asset = await call("atelier", "/works/hanoi/view.js", jwt);
  assert.equal(await asset.text(), "Prototype asset");
  assert.equal(asset.headers.get("cache-control"), "private, no-store");
});
