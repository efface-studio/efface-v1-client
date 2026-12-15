// Run after "npm run build", or pass https://shop.efface.dev to check production.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";

const shop = "https://shop.efface.dev";
const servicePaths = ["/apply", "/privacy", "/terms"];

async function startLocal() {
  // Use the same hostname for Next and the requests so next-intl rewrites stay internal.
  const socket = createServer().listen(0, "localhost");
  await once(socket, "listening");
  const { port } = socket.address();
  socket.close();
  await once(socket, "close");
  const base = "http://localhost:" + port;
  const child = spawn(process.execPath, [
    "node_modules/next/dist/bin/next", "start", "-H", "localhost", "-p", String(port),
  ], { stdio: "inherit" });
  process.on("exit", () => { if (!child.killed) child.kill(); });
  for (let i = 0; i < 100 && child.exitCode === null; i++) {
    const response = await fetch(base + "/sitemap.xml").catch(() => null);
    if (response) {
      await response.body?.cancel();
      return { base, child };
    }
    await delay(100);
  }
  throw new Error("Next.js failed to start. Run npm run build first.");
}

function tags(html, name) {
  return Array.from(html.matchAll(new RegExp("<" + name + "\\s[^>]*>", "gi")), ([tag]) =>
    Object.fromEntries(Array.from(tag.matchAll(/([\w:-]+)="([^"]*)"/g),
      ([, key, value]) => [key.toLowerCase(), value])),
  );
}

async function check(base) {
  async function get(path, status = 200) {
    const response = await fetch(new URL(path, base), {
      headers: { "Accept-Language": "ko-KR,ko;q=0.9" },
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
    assert.equal(response.status, status, path);
    return response;
  }

  // The CDN can prepend its own groups for AI crawlers. Inspect only the
  // general search groups so those policies remain independent.
  const robotsFile = await get("/robots.txt");
  assert.match(robotsFile.headers.get("content-type") || "", /^text\/plain/i);
  const groups = (await robotsFile.text()).split(/(?=^user-agent:)/im)
    .filter((group) => /^user-agent:\s*(?:\*|googlebot|bingbot|yeti)\s*$/im.test(group));
  assert.ok(groups.some((group) => /^allow:\s*\/\s*$/im.test(group)));
  for (const group of groups) {
    assert.doesNotMatch(group, /^disallow:\s*\/(?:en\/?)?\s*$/im);
  }

  const redirect = await get("/ko", 307);
  assert.equal(new URL(redirect.headers.get("location"), base).pathname, "/");
  await redirect.body?.cancel();

  const xml = await (await get("/sitemap.xml")).text();
  const urls = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), ([, url]) => url);
  const expected = servicePaths.flatMap((p) => [shop + p, shop + "/en" + p]);
  assert.deepEqual(urls.sort(), expected.sort());

  for (const prefix of ["", "/en"]) {
    for (const path of ["", "?ref=search", ...servicePaths, "/work/efface"]) {
      const route = (prefix || (path.startsWith("/") ? "" : "/")) + path;
      const response = await get(route);
      const html = await response.text();
      const links = tags(html, "link");
      const meta = tags(html, "meta");
      const robots = meta.filter((m) => m.name === "robots" || m.name === "googlebot");
      const header = response.headers.get("x-robots-tag") || "";
      const canonical = links.filter((l) => l.rel === "canonical").map((l) => l.href);
      const alternates = links.filter((l) => l.rel === "alternate" && l.hreflang);
      assert.ok(html.includes('<html lang="' + (prefix ? "en" : "ko") + '"'), route);
      assert.doesNotMatch(html, /"@type":"(?:WebSite|Organization|ProfessionalService)"/, route);
      if (!path || path.startsWith("?")) {
        assert.equal(header, "noindex, follow", route);
        assert.deepEqual(robots.map((r) => r.content), ["noindex, follow"], route);
        assert.deepEqual(canonical, [], route);
        assert.deepEqual(alternates, [], route);
        assert.doesNotMatch(response.headers.get("link") || "", /hreflang/i, route);
      } else {
        const url = shop + prefix + path;
        assert.doesNotMatch([header, ...robots.map((r) => r.content)].join(), /noindex/i, route);
        assert.deepEqual(canonical, [url], route);
        assert.equal(meta.find((m) => m.property === "og:url")?.content, url, route);
        assert.equal(alternates.length, 3, route);
        for (const lang of ["ko", "en", "x-default"]) {
          const href = shop + (lang === "en" ? "/en" : "") + path;
          assert.equal(alternates.find((a) => a.hreflang === lang)?.href, href, route);
        }
      }
    }
  }
  console.log("Shop SEO checks passed for both legacy homes, locale redirects, service pages and sitemap.");
}

const { base, child } = process.argv[2] ? { base: process.argv[2] } : await startLocal();
try {
  await check(base);
} finally {
  child?.kill();
}
