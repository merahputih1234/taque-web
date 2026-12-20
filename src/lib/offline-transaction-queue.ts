export type OfflineTransactionPayload = {
  type: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  date: string;
  description: string;
  source: "MANUAL";
  overrideBudget: boolean;
  clientRequestId: string;
  ownerId: string;
};

export type OfflineTransactionEntry = {
  clientRequestId: string;
  ownerId: string;
  payload: OfflineTransactionPayload;
  status: "queued" | "needs-review";
  error?: string;
  createdAt: string;
};

const DATABASE = "taque-offline";
const STORE = "transactions";

function openQueue() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "clientRequestId" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Antrean offline tidak bisa dibuka."));
  });
}

export async function saveOfflineTransaction(entry: OfflineTransactionEntry) {
  const db = await openQueue();
  await new Promise<void>((resolve, reject) => {
    const request = db.transaction(STORE, "readwrite").objectStore(STORE).put(entry);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error("Transaksi belum masuk antrean offline."));
  });
  db.close();
}

export async function getOfflineTransactions() {
  const db = await openQueue();
  const entries = await new Promise<OfflineTransactionEntry[]>((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result as OfflineTransactionEntry[]);
    request.onerror = () => reject(request.error ?? new Error("Antrean offline tidak bisa dibaca."));
  });
  db.close();
  return entries;
}

async function updateOfflineTransaction(entry: OfflineTransactionEntry) {
  const db = await openQueue();
  await new Promise<void>((resolve, reject) => {
    const request = db.transaction(STORE, "readwrite").objectStore(STORE).put(entry);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error("Status antrean offline tidak bisa diperbarui."));
  });
  db.close();
}

export async function deleteOfflineTransaction(clientRequestId: string) {
  const db = await openQueue();
  await new Promise<void>((resolve, reject) => {
    const request = db.transaction(STORE, "readwrite").objectStore(STORE).delete(clientRequestId);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error("Antrean offline tidak bisa dihapus."));
  });
  db.close();
}

export async function retryOfflineTransaction(entry: OfflineTransactionEntry, amount: number, overrideBudget: boolean) {
  await saveOfflineTransaction({
    ...entry,
    status: "queued",
    error: undefined,
    payload: { ...entry.payload, amount, overrideBudget },
  });
}

export async function syncOfflineTransactions(ownerId: string) {
  const entries = await getOfflineTransactions();
  for (const entry of entries) {
    if (entry.ownerId !== ownerId || entry.status !== "queued") continue;
    let response: Response;
    try {
      response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry.payload),
      });
    } catch {
      break;
    }
    if (response.status === 401) break;
    if (response.status === 403) break;
    if (response.status === 409) {
      const result = await response.json() as { error?: string };
      await updateOfflineTransaction({ ...entry, status: "needs-review", error: result.error || "Melewati batas anggaran." });
      continue;
    }
    if (!response.ok) {
      if (response.status < 500) {
        const result = await response.json() as { error?: string };
        await updateOfflineTransaction({ ...entry, status: "needs-review", error: result.error || "Transaksi perlu diperiksa." });
      }
      break;
    }
    await deleteOfflineTransaction(entry.clientRequestId);
  }
}
