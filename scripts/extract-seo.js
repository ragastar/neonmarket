#!/usr/bin/env node

/**
 * SEO Metadata Extractor
 *
 * Parses exported HTML files and extracts SEO-relevant metadata:
 * title, description, OG tags, canonical, H1-H6, alt texts.
 *
 * Requires: npm install cheerio
 * Usage: node scripts/extract-seo.js
 */

const fs = require("fs");
const path = require("path");

let cheerio;
try {
  cheerio = require("cheerio");
} catch {
  console.error("Error: Install cheerio first: npm install cheerio");
  process.exit(1);
}

const HTML_DIR = path.join(__dirname, "..", "data", "html");
const RAW_DIR = path.join(__dirname, "..", "data", "raw");
const SEO_DIR = path.join(__dirname, "..", "data", "seo");

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function extractSeo(html, pageId) {
  const $ = cheerio.load(html);

  const seo = {
    pageId,
    title: $("title").text().trim(),
    description: $('meta[name="description"]').attr("content") || "",
    canonical: $('link[rel="canonical"]').attr("href") || "",
    h1: [],
    h2: [],
    h3: [],
    og: {
      title: $('meta[property="og:title"]').attr("content") || "",
      description: $('meta[property="og:description"]').attr("content") || "",
      image: $('meta[property="og:image"]').attr("content") || "",
      url: $('meta[property="og:url"]').attr("content") || "",
      type: $('meta[property="og:type"]').attr("content") || "",
    },
    images: [],
    links: { internal: 0, external: 0 },
  };

  // Headings
  $("h1").each((_, el) => seo.h1.push($(el).text().trim()));
  $("h2").each((_, el) => seo.h2.push($(el).text().trim()));
  $("h3").each((_, el) => seo.h3.push($(el).text().trim()));

  // Images with/without alt
  $("img").each((_, el) => {
    seo.images.push({
      src: $(el).attr("src") || "",
      alt: $(el).attr("alt") || "",
      hasAlt: !!$(el).attr("alt"),
    });
  });

  // Links
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    if (href.startsWith("http") && !href.includes("neon.boutique")) {
      seo.links.external++;
    } else {
      seo.links.internal++;
    }
  });

  return seo;
}

async function main() {
  ensureDir(SEO_DIR);

  if (!fs.existsSync(HTML_DIR)) {
    console.error(`Error: ${HTML_DIR} not found. Run export-tilda.js first.`);
    process.exit(1);
  }

  const htmlFiles = fs.readdirSync(HTML_DIR).filter((f) => f.endsWith(".html"));
  console.log(`Extracting SEO from ${htmlFiles.length} HTML files...`);

  const allSeo = [];
  const csvRows = [
    "pageId,title,description,canonical,h1Count,imagesTotal,imagesNoAlt,internalLinks,externalLinks",
  ];

  for (const file of htmlFiles) {
    const pageId = file.replace("page-", "").replace(".html", "");
    const html = fs.readFileSync(path.join(HTML_DIR, file), "utf8");

    const seo = extractSeo(html, pageId);
    allSeo.push(seo);

    // Save individual file
    fs.writeFileSync(
      path.join(SEO_DIR, `page-${pageId}.json`),
      JSON.stringify(seo, null, 2)
    );

    // CSV row
    const imagesNoAlt = seo.images.filter((img) => !img.hasAlt).length;
    csvRows.push(
      [
        pageId,
        `"${seo.title.replace(/"/g, '""')}"`,
        `"${seo.description.replace(/"/g, '""')}"`,
        seo.canonical,
        seo.h1.length,
        seo.images.length,
        imagesNoAlt,
        seo.links.internal,
        seo.links.external,
      ].join(",")
    );

    console.log(`  [${allSeo.length}/${htmlFiles.length}] ${pageId}: "${seo.title.substring(0, 60)}"`);
  }

  // Save CSV summary
  fs.writeFileSync(path.join(__dirname, "..", "data", "seo-summary.csv"), csvRows.join("\n"));

  // Summary stats
  const totalImages = allSeo.reduce((sum, s) => sum + s.images.length, 0);
  const missingAlt = allSeo.reduce(
    (sum, s) => sum + s.images.filter((i) => !i.hasAlt).length,
    0
  );
  const missingTitle = allSeo.filter((s) => !s.title).length;
  const missingDesc = allSeo.filter((s) => !s.description).length;

  console.log("\n=== SEO Summary ===");
  console.log(`Pages: ${allSeo.length}`);
  console.log(`Missing title: ${missingTitle}`);
  console.log(`Missing description: ${missingDesc}`);
  console.log(`Total images: ${totalImages}, Missing alt: ${missingAlt}`);
  console.log(`CSV saved to data/seo-summary.csv`);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
