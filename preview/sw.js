// Offline copy of the site, for people who install it as an app (registered in assets/js/partials.js).
// Files are stored by content hash, so an interrupted save resumes and an update only fetches what changed.
// The saved copy is used only once every file is in, and swapped as a whole: never a mix of two versions.
const CACHE = "offline";
const FILE_LIST = "/offline-files.json";   // { url: hash }, written by the build (eleventy.config.js)
const SAVED_LIST = "/__saved";             // the list that matches a complete copy
const PARALLEL = 4;

const fileKey = (hash) => `/__saved/${hash}`;

let saved = null;    // promise of the complete copy's list
let saving = null;   // the save in progress

const openCache = () => caches.open(CACHE);

const savedFiles = () => {
  saved ??= openCache()
    .then((cache) => cache.match(SAVED_LIST))
    .then((list) => (list ? list.json() : {}))
    .catch(() => {
      saved = null;
      return {};
    });
  return saved;
};

const sha256 = async (data) => {
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

const saveFile = async (cache, url, hash) => {
  // skips the browser's cache: its copy of a page includes the analytics tag the host adds for visitors
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  const data = await response.arrayBuffer();
  // just after a deploy the CDN can still serve the previous file
  if ((await sha256(data)) !== hash) throw new Error(`Out of date: ${url}`);
  await cache.put(fileKey(hash), new Response(data, { headers: { "Content-Type": response.headers.get("Content-Type") } }));
};

const saveSite = async () => {
  const response = await fetch(FILE_LIST, { cache: "no-cache" });
  if (!response.ok) throw new Error(`${response.status} ${FILE_LIST}`);
  const files = await response.json();
  const cache = await openCache();

  const have = new Set((await cache.keys()).map((request) => new URL(request.url).pathname));
  const wanted = new Map(Object.entries(files).map(([url, hash]) => [hash, url]));
  const queue = [...wanted].filter(([hash]) => !have.has(fileKey(hash)));

  const worker = async () => {
    while (queue.length) {
      const [hash, url] = queue.shift();
      await saveFile(cache, url, hash);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));

  await cache.put(SAVED_LIST, new Response(JSON.stringify(files)));
  saved = Promise.resolve(files);

  const keep = new Set([SAVED_LIST, ...[...wanted.keys()].map(fileKey)]);
  await Promise.all([...have].filter((key) => !keep.has(key)).map((key) => cache.delete(key)));
};

// Safari only plays video from a service worker that answers byte ranges.
const partOf = async (response, range) => {
  const data = await response.blob();
  const [, from, to] = range.match(/^bytes=(\d*)-(\d*)$/) ?? [];
  if (!from && !to) return new Response(data, { headers: response.headers });
  const start = from ? Number(from) : Math.max(0, data.size - Number(to));
  const end = from && to ? Math.min(Number(to), data.size - 1) : data.size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${data.size}` } });
  return new Response(data.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": response.headers.get("Content-Type"),
      "Content-Range": `bytes ${start}-${end}/${data.size}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
};

const respond = async (request) => {
  // "/work/mux.html" and "/index.html" are listed by their clean URLs
  const path = new URL(request.url).pathname.replace(/(\/index)?\.html$/, (_, index) => (index ? "/" : ""));
  const hash = (await savedFiles())[path];
  const file = hash && (await (await openCache()).match(fileKey(hash)));
  if (!file) return fetch(request);
  const range = request.headers.get("Range");
  return range ? partOf(file, range) : file;
};

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(respond(e.request));
});

// The page asks again until it hears back, which also keeps the browser from stopping a long save.
self.addEventListener("message", (e) => {
  if (e.data !== "save") return;
  saving ??= saveSite().finally(() => { saving = null; });
  e.waitUntil(saving.then(() => e.source.postMessage("saved"), () => {}));   // failed files are retried on the next ask
});
