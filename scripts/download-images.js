#!/usr/bin/env node

/**
 * Image Downloader for Tilda Export
 *
 * Scans exported HTML files for image URLs and downloads them locally.
 * Handles Tilda CDN quirks:
 *   - optim.tildacdn.com → blocks curl, replace with thumb.tildacdn.com (stor→tild)
 *   - static.tildacdn.com → works directly (SVGs)
 *
 * Usage:
 *   node scripts/download-images.js
 */

const fs = require("fs");
const path = require("path");
const https = require("https");
const http = require("http");

const HTML_DIR = path.join(__dirname, "..", "data", "html");
const IMG_DIR = path.join(__dirname, "..", "src", "img");
const PROGRESS_FILE = path.join(__dirname, "..", "data", "image-progress.json");

// Subdirectories for organization
const IMG_SUBDIRS = ["products", "cases", "blog", "icons", "logos", "pages"];

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function fixTildaUrl(url) {
  // optim.tildacdn.com blocks direct access → use thumb.tildacdn.com
  if (url.includes("optim.tildacdn.com")) {
    url = url.replace("optim.tildacdn.com", "thumb.tildacdn.com");
    url = url.replace("/stor", "/tild");
  }
  // Ensure https
  if (url.startsWith("//")) url = "https:" + url;
  if (url.startsWith("http://")) url = url.replace("http://", "https://");
  return url;
}

function extractImageUrls(html) {
  const urls = new Set();
  const patterns = [
    /src=["']([^"']*\.(?:png|jpg|jpeg|gif|webp|svg))[^"']*["']/gi,
    /url\(["']?([^"')]*\.(?:png|jpg|jpeg|gif|webp|svg))[^"')]*["']?\)/gi,
    /data-original=["']([^"']*\.(?:png|jpg|jpeg|gif|webp|svg))[^"']*["']/gi,
    /data-src=["']([^"']*\.(?:png|jpg|jpeg|gif|webp|svg))[^"']*["']/gi,
  ];

  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(html)) !== null) {
      const url = match[1].trim();
      if (url.includes("tildacdn.com") || url.includes("tilda.ws")) {
        urls.add(url);
      }
    }
  }
  return [...urls];
}

function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith("https") ? https : http;

    client
      .get(url, { headers: { "User-Agent": "Mozilla/5.0" } }, (res) => {
        if (res.statusCode === 301 || res.statusCode === 302) {
          downloadFile(res.headers.location, destPath).then(resolve).catch(reject);
          return;
        }
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode} for ${url}`));
          return;
        }

        const fileStream = fs.createWriteStream(destPath);
        res.pipe(fileStream);
        fileStream.on("finish", () => {
          fileStream.close();
          resolve(destPath);
        });
        fileStream.on("error", reject);
      })
      .on("error", reject);
  });
}

function getLocalFilename(url) {
  // Extract filename from URL, sanitize
  const parsed = new URL(url.startsWith("//") ? "https:" + url : url);
  let filename = path.basename(parsed.pathname);
  // Remove query params from filename
  filename = filename.split("?")[0];
  // Sanitize
  filename = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  return filename;
}

function loadProgress() {
  if (fs.existsSync(PROGRESS_FILE)) {
    return JSON.parse(fs.readFileSync(PROGRESS_FILE, "utf8"));
  }
  return { downloaded: {}, failed: [] };
}

function saveProgress(progress) {
  fs.writeFileSync(PROGRESS_FILE, JSON.stringify(progress, null, 2));
}

async function main() {
  ensureDir(IMG_DIR);
  for (const sub of IMG_SUBDIRS) {
    ensureDir(path.join(IMG_DIR, sub));
  }

  if (!fs.existsSync(HTML_DIR)) {
    console.error(`Error: ${HTML_DIR} not found. Run export-tilda.js first.`);
    process.exit(1);
  }

  const htmlFiles = fs.readdirSync(HTML_DIR).filter((f) => f.endsWith(".html"));
  console.log(`Found ${htmlFiles.length} HTML files to scan`);

  // Collect all unique image URLs
  const allUrls = new Set();
  for (const file of htmlFiles) {
    const html = fs.readFileSync(path.join(HTML_DIR, file), "utf8");
    const urls = extractImageUrls(html);
    urls.forEach((u) => allUrls.add(u));
  }

  console.log(`Found ${allUrls.size} unique image URLs`);

  const progress = loadProgress();
  let downloaded = 0;
  let skipped = 0;
  let errors = 0;

  const urlList = [...allUrls];
  for (let i = 0; i < urlList.length; i++) {
    const originalUrl = urlList[i];
    const fixedUrl = fixTildaUrl(originalUrl);
    const filename = getLocalFilename(fixedUrl);

    if (progress.downloaded[originalUrl]) {
      skipped++;
      continue;
    }

    // Categorize into subdirectory (default: pages)
    const destDir = path.join(IMG_DIR, "pages");
    const destPath = path.join(destDir, filename);

    if (fs.existsSync(destPath)) {
      progress.downloaded[originalUrl] = destPath;
      saveProgress(progress);
      skipped++;
      continue;
    }

    console.log(`[${i + 1}/${urlList.length}] Downloading: ${filename}`);

    try {
      await downloadFile(fixedUrl, destPath);
      progress.downloaded[originalUrl] = destPath;
      saveProgress(progress);
      downloaded++;
    } catch (err) {
      console.error(`  ✗ Error: ${err.message}`);
      progress.failed.push({ url: originalUrl, error: err.message });
      saveProgress(progress);
      errors++;
    }

    // Small delay to be polite
    await new Promise((r) => setTimeout(r, 200));
  }

  console.log("\n=== Download Complete ===");
  console.log(`Total: ${urlList.length}, Downloaded: ${downloaded}, Skipped: ${skipped}, Errors: ${errors}`);

  // Save URL mapping for later use in HTML replacement
  const mapping = {};
  for (const [original, local] of Object.entries(progress.downloaded)) {
    mapping[original] = "/img/" + path.relative(IMG_DIR, local).replace(/\\/g, "/");
  }
  fs.writeFileSync(
    path.join(__dirname, "..", "data", "image-mapping.json"),
    JSON.stringify(mapping, null, 2)
  );
  console.log("Image mapping saved to data/image-mapping.json");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
