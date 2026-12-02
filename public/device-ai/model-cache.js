// Versioned public model files have their own database, separate from the recording vault.
let opening;
function database() {
  return opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("pinpoint-model-files-v1", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function modelCache(baseURL) {
  return {
    async match(url) {
      if (!url.startsWith(baseURL)) return undefined;
      const db = await database();
      const bytes = await new Promise((resolve, reject) => {
        const request = db.transaction("files").objectStore("files").get(url);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      return bytes ? new Response(bytes, {headers: {"Content-Length": String(bytes.byteLength)}}) : undefined;
    },
    async put(url, response) {
      if (!url.startsWith(baseURL)) return;
      const db = await database();
      const bytes = await response.arrayBuffer();
      await new Promise((resolve, reject) => {
        const tx = db.transaction("files", "readwrite");
        tx.objectStore("files").put(bytes, url);
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error || new Error("Could not store the model."));
      });
    },
  };
}
