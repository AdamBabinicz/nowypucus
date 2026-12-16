self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
function saveShared(files) {
  return new Promise((res, rej) => {
    const r = indexedDB.open("sp-share-db", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files");
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const tx = r.result.transaction("files", "readwrite");
      tx.objectStore("files").put(files.slice(0, 2), "latest");
      tx.oncomplete = () => { r.result.close(); res(); };
      tx.onerror = () => rej(tx.error);
    };
  });
}
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  const p = url.pathname.replace(/\/$/, "");
  if (e.request.method !== "POST" || url.origin !== location.origin) return;
  if (p !== "/wrzutka" && p !== "/en/upload") return;
  e.respondWith((async () => {
    try {
      const fd = await e.request.formData();
      const fl = fd.getAll("photos").filter((f) => f instanceof File && f.size);
      if (fl.length) await saveShared(fl);
    } catch {}
    return Response.redirect(`${p}?shared=1`, 303);
  })());
});
