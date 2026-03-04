#!/usr/bin/env node

/**
 * Tilda API Export Script
 *
 * Exports all pages from a Tilda project using the API.
 * Rate limit: 150 requests/hour → 25 sec delay between requests.
 *
 * Usage:
 *   TILDA_PUBLIC_KEY=xxx TILDA_SECRET_KEY=yyy TILDA_PROJECT_ID=zzz node scripts/export-tilda.js
 *
 * API docs: https://help-ru.tilda.cc/api
 */

const https = require("https");
const fs = require("fs");
const path = require("path");

const PUBLIC_KEY = process.env.TILDA_PUBLIC_KEY;
const SECRET_KEY = process.env.TILDA_SECRET_KEY;
const PROJECT_ID = process.env.TILDA_PROJECT_ID;
const DELAY_MS = 25000; // 25 sec between requests (150/hour limit)

const RAW_DIR = path.join(__dirname, "..", "data", "raw");
const HTML_DIR = path.join(__dirname, "..", "data", "html");
const PROGRESS_FILE = path.join(__dirname, "..", "data", "export-progress.json");

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function apiRequest(endpoint, params = {}) {
  return new Promise((resolve, reject) => {
    const query = new URLSearchParams({
      publickey: PUBLIC_KEY,
      secretkey: SECRET_KEY,
      ...params,
    });

    const url = `https://api.tildacdn.info/v1/${endpoint}?${query}`;

    https
      .get(url, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            const json = JSON.parse(data);
            if (json.status === "FOUND" || json.status === "OK") {
              resolve(json.result);
            } else {
              reject(new Error(`API error: ${json.status} - ${json.message || "unknown"}`));
            }
          } catch (e) {
            reject(new Error(`Parse error: ${e.message}`));
          }
        });
      })
      .on("error", reject);
  });
}

function loadProgress() {
  if (fs.existsSync(PROGRESS_FILE)) {
    return JSON.parse(fs.readFileSync(PROGRESS_FILE, "utf8"));
  }
  return { exportedPages: [], lastExportedIndex: -1 };
}

function saveProgress(progress) {
  fs.writeFileSync(PROGRESS_FILE, JSON.stringify(progress, null, 2));
}

async function main() {
  if (!PUBLIC_KEY || !SECRET_KEY || !PROJECT_ID) {
    console.error("Error: Set TILDA_PUBLIC_KEY, TILDA_SECRET_KEY, TILDA_PROJECT_ID env vars");
    process.exit(1);
  }

  ensureDir(RAW_DIR);
  ensureDir(HTML_DIR);

  console.log("Fetching page list...");
  const pages = await apiRequest("getpageslist", { projectid: PROJECT_ID });
  console.log(`Found ${pages.length} pages in project ${PROJECT_ID}`);

  const progress = loadProgress();
  const exportedSet = new Set(progress.exportedPages);

  let exported = 0;
  let skipped = 0;
  let errors = 0;

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const pageId = page.id;

    if (exportedSet.has(pageId)) {
      skipped++;
      continue;
    }

    console.log(`[${i + 1}/${pages.length}] Exporting page ${pageId}: ${page.title || "untitled"}...`);

    try {
      const fullPage = await apiRequest("getpagefullexport", { pageid: pageId });

      // Save raw JSON
      fs.writeFileSync(
        path.join(RAW_DIR, `page-${pageId}.json`),
        JSON.stringify(fullPage, null, 2)
      );

      // Save HTML
      if (fullPage.html) {
        fs.writeFileSync(path.join(HTML_DIR, `page-${pageId}.html`), fullPage.html);
      }

      progress.exportedPages.push(pageId);
      progress.lastExportedIndex = i;
      saveProgress(progress);

      exported++;
      console.log(`  ✓ Saved (${exported} exported, ${skipped} skipped, ${errors} errors)`);
    } catch (err) {
      errors++;
      console.error(`  ✗ Error: ${err.message}`);
    }

    // Rate limiting
    if (i < pages.length - 1) {
      console.log(`  Waiting ${DELAY_MS / 1000}s (rate limit)...`);
      await sleep(DELAY_MS);
    }
  }

  console.log("\n=== Export Complete ===");
  console.log(`Total: ${pages.length}, Exported: ${exported}, Skipped: ${skipped}, Errors: ${errors}`);

  // Save page list
  fs.writeFileSync(
    path.join(__dirname, "..", "data", "pages-list.json"),
    JSON.stringify(pages, null, 2)
  );
  console.log("Page list saved to data/pages-list.json");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
