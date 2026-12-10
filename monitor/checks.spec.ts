import { test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { clean } from "../lib/clean-text";

type Site = { site: string; url: string; pages: string[]; forms: unknown[] };

const SITES_FILE =
  process.env.MONITOR_SITES ?? path.join(__dirname, "sites.json");
const sites: Site[] = JSON.parse(fs.readFileSync(SITES_FILE, "utf8"));

const VIEWPORTS = [
  { name: "375px", width: 375, height: 800 },
  { name: "1280px", width: 1280, height: 800 },
];
const LINK_CAP = 50;

function pageUrl(site: Site, p: string): string {
  return new URL(p, site.url.endsWith("/") ? site.url : site.url + "/").toString();
}

async function scrollThrough(page: Page) {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight * 0.7));
    for (let y = 0; y < document.body.scrollHeight + step; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  // Bring every still-pending image into view (carousels, lazy images), then give it time to load.
  await page.evaluate(async () => {
    for (const img of Array.from(document.images)) {
      if (!(img.complete && img.naturalWidth > 0) && img.getBoundingClientRect().width > 0) {
        img.scrollIntoView({ block: "center", inline: "center" });
        for (let t = 0; t < 30 && !(img.complete && img.naturalWidth > 0); t++) {
          await new Promise((r) => setTimeout(r, 100));
        }
      }
    }
    window.scrollTo(0, 0);
  });
  await page
    .waitForFunction(
      () =>
        Array.from(document.images)
          .filter((i) => { const r = i.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (i.currentSrc || i.src); })
          .every((i) => i.complete && i.naturalWidth > 0),
      undefined,
      { timeout: 10_000 },
    )
    .catch(() => undefined);
}

for (const site of sites) {
  test.describe(site.site, () => {
    for (const p of site.pages) {
      for (const vp of VIEWPORTS) {
        test(`${p} @ ${vp.name}`, async ({ browser }, testInfo) => {
          const origin = new URL(site.url).origin;
          const failures: string[] = [];
          const context = await browser.newContext({
            viewport: { width: vp.width, height: vp.height },
          });
          const page = await context.newPage();

          page.on("console", (m) => {
            if (m.type() === "error") {
              failures.push(`console error: ${m.text().slice(0, 200)}`);
            }
          });
          page.on("pageerror", (e) =>
            failures.push(`page error: ${e.message.slice(0, 200)}`),
          );
          page.on("requestfailed", (r) => {
            const err = r.failure()?.errorText ?? "";
            if (new URL(r.url()).origin === origin && !err.includes("ERR_ABORTED")) {
              failures.push(`failed request: ${r.url()} (${err})`);
            }
          });
          page.on("response", (r) => {
            if (new URL(r.url()).origin === origin && r.status() >= 400) {
              failures.push(`request ${r.status()}: ${r.url()}`);
            }
          });

          const url = pageUrl(site, p);
          try {
            const res = await page.goto(url, { waitUntil: "load", timeout: 45_000 });
            const status = res?.status() ?? 0;
            if (status >= 400 || status === 0) failures.push(`HTTP ${status}`);

            await scrollThrough(page);

            const broken = await page.evaluate(() =>
              Array.from(document.images)
                .filter((img) => { const r = img.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (img.currentSrc || img.src); })
                .filter((img) => !(img.complete && img.naturalWidth > 0))
                .map((img) => `${img.currentSrc || img.src} [complete=${img.complete} w=${img.naturalWidth} ${img.loading}]`),
            );
            for (const src of broken) failures.push(`image not loaded: ${src.slice(0, 400)}`);

            const overflow = await page.evaluate(() => {
              const d = document.documentElement;
              return d.scrollWidth - d.clientWidth;
            });
            if (overflow > 1) failures.push(`horizontal overflow by ${overflow}px`);
          } catch (e) {
            failures.push(`navigation failed: ${(e as Error).message.split("\n")[0]}`);
          } finally {
            await context.close();
          }

          const unique = Array.from(new Set(failures.map((f) => clean(f, 400))));
          await testInfo.attach("failures", {
            body: JSON.stringify(unique),
            contentType: "application/json",
          });
          if (unique.length) throw new Error(unique.join("\n"));
        });
      }
    }

    test("internal links", async ({ request }, testInfo) => {
      const origin = new URL(site.url).origin;
      const links = new Set<string>();
      const failures: string[] = [];
      for (const p of site.pages) {
        try {
          const res = await request.get(pageUrl(site, p), { timeout: 30_000 });
          const html = await res.text();
          for (const m of html.matchAll(/<a\b[^>]*?\shref=["']([^"']+)["']/gi)) {
            const href = m[1].trim();
            if (/^(mailto:|tel:|javascript:|#)/i.test(href)) continue;
            try {
              const u = new URL(href.replace(/&amp;/g, "&"), pageUrl(site, p));
              if (u.origin !== origin) continue;
              u.hash = "";
              links.add(u.toString());
            } catch {
              /* ignore unparsable href */
            }
          }
        } catch (e) {
          failures.push(`could not read ${p}: ${(e as Error).message.split("\n")[0]}`);
        }
      }
      const list = Array.from(links).slice(0, LINK_CAP);
      let i = 0;
      await Promise.all(
        Array.from({ length: 6 }, async () => {
          while (i < list.length) {
            const link = list[i++];
            try {
              let r = await request.head(link, { timeout: 20_000, maxRedirects: 5 });
              if (r.status() === 405 || r.status() === 501) {
                r = await request.get(link, { timeout: 20_000, maxRedirects: 5 });
              }
              if (r.status() >= 400) failures.push(`link ${r.status()}: ${link}`);
            } catch (e) {
              failures.push(`link error: ${link} (${(e as Error).message.split("\n")[0]})`);
            }
          }
        }),
      );
      const cleaned = Array.from(new Set(failures.map((f) => clean(f, 400))));
      await testInfo.attach("failures", {
        body: JSON.stringify(cleaned),
        contentType: "application/json",
      });
      if (cleaned.length) throw new Error(cleaned.join("\n"));
    });
  });
}
