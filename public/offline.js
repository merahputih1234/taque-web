const DB_NAME = "taque-offline";
const STORE = "transactions";
const status = document.getElementById("status");
const queue = document.getElementById("queue");
const retry = document.getElementById("retry");
const form = document.getElementById("transaction-form");

function openQueue() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "clientRequestId" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function allEntries(db) {
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function writeEntry(db, entry) {
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, "readwrite").objectStore(STORE).put(entry);
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
  });
}

function deleteEntry(db, id) {
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, "readwrite").objectStore(STORE).delete(id);
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
  });
}

async function refresh() {
  const db = await openQueue();
  const entries = await allEntries(db);
  db.close();
  queue.replaceChildren();
  if (!entries.length) {
    status.textContent = "Belum ada transaksi offline.";
    retry.hidden = true;
    return;
  }
  const waiting = entries.filter((entry) => entry.status === "queued").length;
  const blocked = entries.length - waiting;
  status.textContent = `${waiting} transaksi menunggu sinkronisasi${blocked ? ` · ${blocked} perlu diperiksa` : ""}.`;
  retry.hidden = waiting === 0;
  for (const entry of entries) {
    if (entry.status !== "needs-review") continue;
    const item = document.createElement("p");
    item.textContent = `${entry.payload.category} Rp ${entry.payload.amount.toLocaleString("id-ID")}: ${entry.error || "Perlu diperiksa."}`;
    queue.append(item);
  }
}

async function sync() {
  if (!navigator.onLine) return refresh();
  const ownerId = localStorage.getItem("taque-offline-owner");
  if (!ownerId) return refresh();
  const db = await openQueue();
  const entries = await allEntries(db);
  for (const entry of entries) {
    if (entry.ownerId !== ownerId || entry.status !== "queued") continue;
    let response;
    try {
      response = await fetch("/api/transactions", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry.payload),
      });
    } catch {
      break;
    }
    if (response.status === 401) break;
    if (response.status === 403) break;
    if (response.status === 409 || (response.status >= 400 && response.status < 500)) {
      const result = await response.json();
      await writeEntry(db, { ...entry, status: "needs-review", error: result.error || "Transaksi perlu diperiksa." });
      continue;
    }
    if (!response.ok) break;
    await deleteEntry(db, entry.clientRequestId);
  }
  db.close();
  await refresh();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const ownerId = localStorage.getItem("taque-offline-owner");
  if (!ownerId) {
    status.textContent = "Buka TaQue saat online dan masuk ke akunmu sebelum menyimpan transaksi offline.";
    return;
  }
  const data = new FormData(form);
  const clientRequestId = crypto.randomUUID();
  const date = String(data.get("date"));
  const entry = {
    clientRequestId,
    ownerId,
    status: "queued",
    createdAt: new Date().toISOString(),
    payload: {
      type: data.get("type"),
      category: String(data.get("category")).trim(),
      amount: Number(data.get("amount")),
      date,
      description: String(data.get("description") || ""),
      source: "MANUAL",
      overrideBudget: false,
      clientRequestId,
      ownerId,
    },
  };
  const db = await openQueue();
  await writeEntry(db, entry);
  db.close();
  form.reset();
  document.querySelector('[name="category"]').value = "Makan";
  await sync();
});

retry.addEventListener("click", () => void sync());
window.addEventListener("online", () => void sync());
void refresh().then(() => sync());
