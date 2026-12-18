export type CustomPuzzleCategory = 'Hayop' | 'Bagay' | 'Lugar' | 'Artista';

export interface CustomPuzzleItem {
  id: string;
  answer: string;
  category: CustomPuzzleCategory;
  imageDataUrl: string;
  createdAt: number;
}

const DB_NAME = 'krv_custom_puzzle_bank_db';
const DB_VERSION = 1;
const STORE_NAME = 'custom_pictures';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('category', 'category', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB.'));
  });
}

export async function getAllCustomPictures(): Promise<CustomPuzzleItem[]> {
  const db = await openDatabase();
  try {
    return await new Promise<CustomPuzzleItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();

      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? (req.result as CustomPuzzleItem[]) : [];
        rows.sort((a, b) => a.createdAt - b.createdAt);
        resolve(rows);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to read custom pictures.'));
    });
  } finally {
    db.close();
  }
}

export async function saveCustomPicture(input: {
  answer: string;
  category: CustomPuzzleCategory;
  imageDataUrl: string;
}): Promise<CustomPuzzleItem> {
  const db = await openDatabase();
  const item: CustomPuzzleItem = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    answer: input.answer.trim(),
    category: input.category,
    imageDataUrl: input.imageDataUrl,
    createdAt: Date.now(),
  };

  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save custom picture.'));
      tx.onabort = () => reject(tx.error ?? new Error('Save transaction aborted.'));
    });
    return item;
  } finally {
    db.close();
  }
}

export async function deleteCustomPicture(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete custom picture.'));
      tx.onabort = () => reject(tx.error ?? new Error('Delete transaction aborted.'));
    });
  } finally {
    db.close();
  }
}

/**
 * Resize and compress any uploaded photo client-side so longest edge <= 900px.
 * Uses WebP when supported for maximum compactness, falling back cleanly to JPEG.
 */
export async function compressCustomPuzzleImage(file: File, maxEdge = 900): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to read image file.'));
      el.src = objectUrl;
    });

    const naturalW = img.naturalWidth || 900;
    const naturalH = img.naturalHeight || 675;
    const scale = Math.min(1, maxEdge / Math.max(naturalW, naturalH));
    const width = Math.max(1, Math.round(naturalW * scale));
    const height = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable.');
    }

    // Fill dark backdrop in case transparent PNG is uploaded
    ctx.fillStyle = '#090B14';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const webp = canvas.toDataURL('image/webp', 0.84);
    if (webp.startsWith('data:image/webp')) {
      return webp;
    }
    return canvas.toDataURL('image/jpeg', 0.84);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
