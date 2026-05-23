// images.js — Encrypted image storage for vault entries
// Images are stored as AES-GCM encrypted JPEG blobs in the app's private storage.
// Filename = entryId + '.vault.img'
// Max size per image: 3MB (images are compressed before storing).

import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { encryptData, decryptData } from './crypto.js';

const IMAGE_DIR = 'vault_images';

/** Ensure the images directory exists */
async function ensureDir() {
    try {
        await Filesystem.mkdir({ path: IMAGE_DIR, directory: Directory.Data, recursive: true });
    } catch (e) { /* already exists */ }
}

/**
 * Compresses an image File/Blob to JPEG, targeting ≤3MB.
 * Returns a base64 JPEG string.
 */
async function compressImage(fileOrBlob) {
    const MAX_BYTES = 3 * 1024 * 1024; // 3MB
    const MAX_DIM = 2000;

    const bitmap = await createImageBitmap(fileOrBlob);
    let { width: w, height: h } = bitmap;

    // Scale down if too large
    const ratio = Math.min(MAX_DIM / w, MAX_DIM / h, 1);
    w = Math.round(w * ratio);
    h = Math.round(h * ratio);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();

    const getCanvasBlob = (q) => new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', q));

    // Binary search for the right quality level
    let quality = 0.85;
    let blob;
    for (let attempt = 0; attempt < 6; attempt++) {
        blob = await getCanvasBlob(quality);
        if (blob.size <= MAX_BYTES) break;
        quality *= 0.75;
    }

    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result.split(',')[1]); // raw base64
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

/**
 * Saves an image for a given entry ID, encrypted.
 * @param {string} entryId
 * @param {File|Blob} imageFile
 * @returns {Promise<void>}
 */
export async function saveEntryImage(entryId, imageFile, masterPassword) {
    await ensureDir();
    const base64Jpeg = await compressImage(imageFile);
    // Encrypt the base64 string
    const encrypted = await encryptData(base64Jpeg, masterPassword);
    await Filesystem.writeFile({
        path: `${IMAGE_DIR}/${entryId}.vault.img`,
        data: encrypted,
        directory: Directory.Data,
        encoding: Encoding.UTF8
    });
}

/**
 * Loads and decrypts an entry's image.
 * @returns {Promise<string|null>} A data URL ("data:image/jpeg;base64,...") or null if not found.
 */
export async function loadEntryImage(entryId, masterPassword) {
    try {
        const result = await Filesystem.readFile({
            path: `${IMAGE_DIR}/${entryId}.vault.img`,
            directory: Directory.Data,
            encoding: Encoding.UTF8
        });
        const base64Jpeg = await decryptData(result.data, masterPassword);
        return `data:image/jpeg;base64,${base64Jpeg}`;
    } catch {
        return null;
    }
}

/**
 * Deletes an entry's image.
 */
export async function deleteEntryImage(entryId) {
    try {
        await Filesystem.deleteFile({
            path: `${IMAGE_DIR}/${entryId}.vault.img`,
            directory: Directory.Data
        });
    } catch { /* not found - ok */ }
}

/**
 * Returns all stored images as a map of {entryId: base64JpegString} (unencrypted).
 * Used for export.
 */
export async function getAllImagesDecrypted(masterPassword) {
    try {
        const list = await Filesystem.readdir({ path: IMAGE_DIR, directory: Directory.Data });
        const result = {};
        for (const file of list.files) {
            const name = typeof file === 'string' ? file : file.name;
            if (!name.endsWith('.vault.img')) continue;
            const entryId = name.replace('.vault.img', '');
            const raw = await Filesystem.readFile({
                path: `${IMAGE_DIR}/${name}`,
                directory: Directory.Data,
                encoding: Encoding.UTF8
            });
            result[entryId] = await decryptData(raw.data, masterPassword);
        }
        return result;
    } catch {
        return {};
    }
}
