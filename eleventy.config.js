// Eleventy config. Source lives in preview/ (pages, _includes/), output goes to dist/.
// Pages are built as doodles.html, work/mux.html, ... and linked without the extension (GitHub Pages serves /work/mux); canonical and sitemap use the clean URLs.
const { createHash } = require("node:crypto");
const { readdirSync, readFileSync, statSync, writeFileSync } = require("node:fs");
const { join, sep } = require("node:path");

// Not part of the installed app's offline copy: server files, and pages that aren't linked from the site.
const ONLINE_ONLY = /^(404\.html|CNAME|\.nojekyll|robots\.txt|sitemap\.xml|sw\.js|offline-files\.json|points\/|hp\/|assets\/hp\/)|\.DS_Store$/;

module.exports = function (eleventyConfig) {
  // Copied through untouched.
  eleventyConfig.addPassthroughCopy({
    "preview/assets": "assets",
    "preview/CNAME": "CNAME",
    "preview/robots.txt": "robots.txt",
    "preview/.nojekyll": ".nojekyll",
    "preview/manifest.webmanifest": "manifest.webmanifest",
    "preview/sw.js": "sw.js",
    // points files (made by `npm run lock-points`)
    "preview/points": "points",
  });
  eleventyConfig.ignores.add("preview/assets/**");
  eleventyConfig.ignores.add("preview/points/**");

  // What sw.js saves: every file by its clean URL, with a hash so it can tell what changed.
  eleventyConfig.on("eleventy.after", ({ directories, runMode }) => {
    if (runMode !== "build") return;
    const out = directories.output;
    const files = readdirSync(out, { recursive: true })
      .filter((file) => statSync(join(out, file)).isFile())
      .map((file) => file.split(sep).join("/"))
      .filter((file) => !ONLINE_ONLY.test(file))
      .sort();
    const list = Object.fromEntries(files.map((file) => [
      "/" + file.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, ""),
      createHash("sha256").update(readFileSync(join(out, file))).digest("hex"),
    ]));
    writeFileSync(join(out, "offline-files.json"), JSON.stringify(list));
  });

  // "/work/mux.html" -> "../", "/doodles.html" -> "". Keeps asset links relative,
  // exactly like the hand-written pages were.
  eleventyConfig.addFilter("relroot", function (url) {
    var depth = (url || "/").split("/").length - 2;
    return "../".repeat(Math.max(0, depth));
  });

  // 1 -> "01"
  eleventyConfig.addFilter("padStart", function (n) { return String(n).padStart(2, "0"); });

  // Neighbours of a case study in the ordered list (_data/work.json): { num, prev, next }, num as "01".
  eleventyConfig.addFilter("workNeighbors", function (list, slug) {
    var i = list.findIndex(function (w) { return w.slug === slug; });
    return { self: list[i], num: String(i + 1).padStart(2, "0"), prev: list[i - 1], next: list[i + 1],
             prevNum: String(i).padStart(2, "0"), nextNum: String(i + 2).padStart(2, "0") };
  });

  return {
    dir: { input: "preview", output: "dist", includes: "_includes" },
    templateFormats: ["html", "njk"],
    htmlTemplateEngine: "njk",
  };
};
