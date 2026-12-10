import { StoredFile, HandcuffedPageFacts, CachedQA } from "../types";
import { fileToBase64 } from "../lib/utils";

const DB_NAME = "comprehension-db";
const DB_VERSION = 2; // bump for new stores
const STORE_NAME = "lectureFiles";
const STORE_HANDCUFFED = "handcuffedFacts";
const STORE_CACHED_QA = "cachedQA";

export class DatabaseService {
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBRequest).result;

        // Store 1: lecture files
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "lectureId" });
        }

        // Store 2: per-page handcuffed facts (key: lectureId-N)
        if (!db.objectStoreNames.contains(STORE_HANDCUFFED)) {
          db.createObjectStore(STORE_HANDCUFFED, { keyPath: "key" });
        }

        // Store 3: cached Q&A (key: lectureId-page-normalizedQ)
        if (!db.objectStoreNames.contains(STORE_CACHED_QA)) {
          db.createObjectStore(STORE_CACHED_QA, { keyPath: "key" });
        }
      };
    });
  }

  private ensureDb(): IDBDatabase {
    if (!this.db) throw new Error("IndexedDB not initialized. Call init() first.");
    return this.db;
  }

  async storeFile(lectureId: string, fileType: "pdf" | "audio", file: File): Promise<void> {
    const db = this.ensureDb();
    const base64 = await fileToBase64(file);

    const storedFile: StoredFile = {
      lectureId: `${lectureId}-${fileType}`,
      fileType,
      fileName: file.name,
      fileData: base64,
      mimeType: file.type || (fileType === "pdf" ? "application/pdf" : "audio/mpeg"),
      size: file.size,
      uploadedAt: new Date().toISOString(),
    };

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const request = store.put({ ...storedFile, lectureId });
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getFile(lectureId: string, fileType: "pdf" | "audio"): Promise<StoredFile | null> {
    const db = this.ensureDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(`${lectureId}-${fileType}`);
      request.onsuccess = () => resolve((request.result as StoredFile) ?? null);
      request.onerror = () => reject(request.error);
    });
  }

  async deleteFile(lectureId: string, fileType: "pdf" | "audio"): Promise<void> {
    const db = this.ensureDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const request = store.delete(`${lectureId}-${fileType}`);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async deleteLectureFiles(lectureId: string): Promise<void> {
    await this.deleteFile(lectureId, "pdf");
    await this.deleteFile(lectureId, "audio");
  }

  /** Store per-page handcuffed facts. Key = `${lectureId}-${pageNum}` */
  async storeHandcuffedFacts(lectureId: string, pageNum: number, facts: HandcuffedPageFacts): Promise<void> {
    const db = this.ensureDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_HANDCUFFED, "readwrite");
      const store = tx.objectStore(STORE_HANDCUFFED);
      const key = `${lectureId}-${pageNum}`;
      const request = store.put({ key, ...facts });
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getHandcuffedFacts(lectureId: string, pageNum: number): Promise<HandcuffedPageFacts | null> {
    const db = this.ensureDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_HANDCUFFED, "readonly");
      const store = tx.objectStore(STORE_HANDCUFFED);
      const request = store.get(`${lectureId}-${pageNum}`);
      request.onsuccess = () => {
        const result = request.result as HandcuffedPageFacts | undefined;
        resolve(result ?? null);
      };
      request.onerror = () => reject(request.error);
    });
  }

  /** Store cached Q&A response. Key = `${lectureId}-${page}-${normalizedQuestion}` */
  async storeCachedQA(lectureId: string, pageNum: number, normalizedQuestion: string, response: CachedQA): Promise<void> {
    const db = this.ensureDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CACHED_QA, "readwrite");
      const store = tx.objectStore(STORE_CACHED_QA);
      const key = `${lectureId}-${pageNum}-${normalizedQuestion}`;
      const request = store.put({ key, ...response });
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getCachedQA(lectureId: string, pageNum: number, normalizedQuestion: string): Promise<CachedQA | null> {
    const db = this.ensureDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CACHED_QA, "readonly");
      const store = tx.objectStore(STORE_CACHED_QA);
      const request = store.get(`${lectureId}-${pageNum}-${normalizedQuestion}`);
      request.onsuccess = () => {
        const result = request.result as CachedQA | undefined;
        resolve(result ?? null);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async deleteHandcuffedFacts(lectureId: string, pageNum: number): Promise<void> {
    const db = this.ensureDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_HANDCUFFED, "readwrite");
      const store = tx.objectStore(STORE_HANDCUFFED);
      const request = store.delete(`${lectureId}-${pageNum}`);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async deleteCachedQA(lectureId: string, pageNum: number, normalizedQuestion: string): Promise<void> {
    const db = this.ensureDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CACHED_QA, "readwrite");
      const store = tx.objectStore(STORE_CACHED_QA);
      const request = store.delete(`${lectureId}-${pageNum}-${normalizedQuestion}`);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
}

export const databaseService = new DatabaseService();
