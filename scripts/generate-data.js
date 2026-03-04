#!/usr/bin/env node

/**
 * Data Generator
 *
 * Transforms raw Tilda export data into structured JSON files
 * for Eleventy's _data directory.
 *
 * Requires: npm install cheerio
 * Usage: node scripts/generate-data.js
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

const RAW_DIR = path.join(__dirname, "..", "data", "raw");
const HTML_DIR = path.join(__dirname, "..", "data", "html");
const DATA_DIR = path.join(__dirname, "..", "src", "_data");
const PAGES_LIST = path.join(__dirname, "..", "data", "pages-list.json");

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[а-яё]/g, (c) => {
      const map = {
        а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo",
        ж: "zh", з: "z", и: "i", й: "j", к: "k", л: "l", м: "m",
        н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u",
        ф: "f", х: "h", ц: "c", ч: "ch", ш: "sh", щ: "sch",
        ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
      };
      return map[c] || c;
    })
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}

// URL patterns to categorize pages
const URL_PATTERNS = {
  case: [/^\/keysi\//, /^\/keisy\//],
  blog: [/^\/blog\//],
  product: [/\/tproduct\//],
  category: [
    /^\/neon_flex$/, /^\/neon_glass$/, /^\/lightbox$/, /^\/8neon$/,
    /^\/kartiny-s-neonom$/, /^\/xenon$/, /^\/neon_grass$/, /^\/3d_letters$/,
  ],
  collection: [/^\/collections/, /^\/kartiny-s-neonom\//],
  academy: [/^\/academy/],
  service: [
    /^\/design$/, /^\/rent$/, /^\/montazh$/, /^\/zamer$/,
    /^\/ekskursia$/, /^\/neon_v_podarok$/, /^\/upakovka$/,
  ],
};

function categorize(url) {
  for (const [type, patterns] of Object.entries(URL_PATTERNS)) {
    for (const pattern of patterns) {
      if (pattern.test(url)) return type;
    }
  }
  return "page";
}

function extractContent(html) {
  const $ = cheerio.load(html);

  // Remove scripts, styles, nav, header, footer
  $("script, style, header, footer, nav, .t-popup, .t-store__filter").remove();

  // Extract main content text
  const text = $(".t-body, .t-container, [class*='t-']")
    .first()
    .text()
    .replace(/\s+/g, " ")
    .trim();

  return text.substring(0, 5000); // Limit
}

async function main() {
  if (!fs.existsSync(RAW_DIR)) {
    console.error(`Error: ${RAW_DIR} not found. Run export-tilda.js first.`);
    process.exit(1);
  }

  let pagesList = [];
  if (fs.existsSync(PAGES_LIST)) {
    pagesList = JSON.parse(fs.readFileSync(PAGES_LIST, "utf8"));
  }

  const rawFiles = fs.readdirSync(RAW_DIR).filter((f) => f.endsWith(".json"));
  console.log(`Processing ${rawFiles.length} raw page files...`);

  const cases = [];
  const blogPosts = [];
  const products = [];
  const categories = [];
  const collections = [];
  const services = [];
  const otherPages = [];

  for (const file of rawFiles) {
    const raw = JSON.parse(fs.readFileSync(path.join(RAW_DIR, file), "utf8"));
    const pageId = file.replace("page-", "").replace(".json", "");

    // Find in pages list for URL
    const pageInfo = pagesList.find((p) => String(p.id) === pageId) || {};
    const pageUrl = pageInfo.alias ? `/${pageInfo.alias}` : `/${pageId}`;
    const pageType = categorize(pageUrl);

    const pageData = {
      id: pageId,
      title: raw.title || pageInfo.title || "",
      description: raw.descr || "",
      url: pageUrl,
      slug: pageInfo.alias || slugify(raw.title || pageId),
      type: pageType,
    };

    // Extract images from raw data
    if (raw.images) {
      pageData.images = raw.images.map((img) => img.from || img);
    }

    switch (pageType) {
      case "case":
        cases.push({
          ...pageData,
          heroImage: pageData.images?.[0] || "",
          gallery: pageData.images || [],
          client: "",
          category: "",
        });
        break;
      case "blog":
        blogPosts.push({
          ...pageData,
          featuredImage: pageData.images?.[0] || "",
          date: pageInfo.date || "",
          dateFormatted: "",
        });
        break;
      case "product":
        products.push({
          ...pageData,
          name: raw.title || "",
          sku: "",
          price: 0,
          oldPrice: 0,
          image: pageData.images?.[0] || "",
          shortDescription: raw.descr || "",
        });
        break;
      case "category":
        categories.push(pageData);
        break;
      case "collection":
        collections.push(pageData);
        break;
      case "service":
        services.push(pageData);
        break;
      default:
        otherPages.push(pageData);
    }
  }

  // Save JSON data files
  const dataFiles = {
    "cases.json": cases,
    "blog.json": blogPosts,
    "products.json": products,
    "categories.json": categories,
    "collections.json": collections,
    "services.json": services,
    "pages.json": otherPages,
  };

  for (const [filename, data] of Object.entries(dataFiles)) {
    fs.writeFileSync(
      path.join(DATA_DIR, filename),
      JSON.stringify(data, null, 2)
    );
    console.log(`  ${filename}: ${data.length} items`);
  }

  console.log("\n=== Data Generation Complete ===");
  console.log(`Cases: ${cases.length}`);
  console.log(`Blog posts: ${blogPosts.length}`);
  console.log(`Products: ${products.length}`);
  console.log(`Categories: ${categories.length}`);
  console.log(`Collections: ${collections.length}`);
  console.log(`Services: ${services.length}`);
  console.log(`Other pages: ${otherPages.length}`);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
