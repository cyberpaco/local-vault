// images.js — Image and PDF storage for vault entries in Documents directory
// Scanned images are converted to PDF format before saving, and stored as entryId.pdf
// A copy is kept as entryId.jpg for app rendering purposes.

import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { ensureStoragePermissions } from './fs.js';
import { jsPDF } from 'jspdf';

const IMAGE_DIR = 'vault_images';

/** Ensure the images directory exists in Directory.Documents */
async function ensureDir() {
    try {
        await Filesystem.mkdir({ path: IMAGE_DIR, directory: Directory.Documents, recursive: true });
    } catch (e) { /* already exists */ }
}

/** Helper to convert a File/Blob directly to Base64 without compression or stack usage */
async function getRawBase64(fileOrBlob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            if (reader.error) return reject(reader.error);
            resolve(reader.result.split(',')[1]); // raw base64
        };
        reader.onerror = reject;
        reader.readAsDataURL(fileOrBlob);
    });
}

/** Helper to convert an image File/Blob into a PDF Base64 string */
async function convertImageToPdfBase64(fileOrBlob) {
    const base64DataUri = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            if (reader.error) return reject(reader.error);
            resolve(reader.result);
        };
        reader.onerror = reject;
        reader.readAsDataURL(fileOrBlob);
    });

    const img = new Image();
    await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = base64DataUri;
    });

    const w = img.width;
    const h = img.height;

    // Create PDF page with matching dimensions (in pixels)
    const doc = new jsPDF({
        orientation: w > h ? 'l' : 'p',
        unit: 'px',
        format: [w, h]
    });

    doc.addImage(base64DataUri, 'JPEG', 0, 0, w, h);

    const pdfDataUri = doc.output('datauristring');
    return pdfDataUri.split(',')[1];
}

/** Helper to read a large file in chunks natively, falling back to full read on web. */
async function readLargeFileHelper(filePath) {
    try {
        const chunks = [];
        await new Promise((resolve, reject) => {
            Filesystem.readFileInChunks({
                path: filePath,
                directory: Directory.Documents,
                encoding: Encoding.UTF8,
                chunkSize: 64 * 1024
            }, (result, err) => {
                if (err) {
                    reject(err);
                    return;
                }
                if (result && result.data) {
                    chunks.push(result.data);
                } else {
                    resolve();
                }
            }).catch(reject);
        });
        return chunks.join('');
    } catch {
        // Fallback for Web or unsupported platforms
        const result = await Filesystem.readFile({
            path: filePath,
            directory: Directory.Documents,
            encoding: Encoding.UTF8
        });
        return result.data;
    }
}

/**
 * Saves a scanned image, converting it to PDF, and keeps a JPG for app display.
 * @param {string} entryId
 * @param {File|Blob} imageFile
 * @returns {Promise<void>}
 */
export async function saveEntryImage(entryId, imageFile, masterPassword) {
    await ensureStoragePermissions();
    await ensureDir();

    // 1. Convert image to PDF and save PDF file
    const pdfBase64 = await convertImageToPdfBase64(imageFile);
    const pdfFilePath = `${IMAGE_DIR}/${entryId}.pdf`;
    
    // Write PDF file in chunks
    const CHUNK_SIZE = 64 * 1024;
    const pdfFirstChunk = pdfBase64.substring(0, CHUNK_SIZE);
    await Filesystem.writeFile({
        path: pdfFilePath,
        data: pdfFirstChunk,
        directory: Directory.Documents,
        encoding: Encoding.UTF8
    });
    for (let offset = CHUNK_SIZE; offset < pdfBase64.length; offset += CHUNK_SIZE) {
        const chunk = pdfBase64.substring(offset, offset + CHUNK_SIZE);
        await Filesystem.appendFile({
            path: pdfFilePath,
            data: chunk,
            directory: Directory.Documents,
            encoding: Encoding.UTF8
        });
    }

    // 2. Save raw JPEG copy for app UI rendering
    const base64Jpeg = await getRawBase64(imageFile);
    const jpgFilePath = `${IMAGE_DIR}/${entryId}.jpg`;

    // Write JPG file in chunks
    const jpgFirstChunk = base64Jpeg.substring(0, CHUNK_SIZE);
    await Filesystem.writeFile({
        path: jpgFilePath,
        data: jpgFirstChunk,
        directory: Directory.Documents,
        encoding: Encoding.UTF8
    });
    for (let offset = CHUNK_SIZE; offset < base64Jpeg.length; offset += CHUNK_SIZE) {
        const chunk = base64Jpeg.substring(offset, offset + CHUNK_SIZE);
        await Filesystem.appendFile({
            path: jpgFilePath,
            data: chunk,
            directory: Directory.Documents,
            encoding: Encoding.UTF8
        });
    }
}

/**
 * Loads an entry's image.
 * @returns {Promise<string|null>} A data URL ("data:image/jpeg;base64,...") or null if not found.
 */
export async function loadEntryImage(entryId, masterPassword) {
    await ensureStoragePermissions();
    try {
        // Try loading the JPG version for UI representation
        const base64Jpeg = await readLargeFileHelper(`${IMAGE_DIR}/${entryId}.jpg`);
        return `data:image/jpeg;base64,${base64Jpeg}`;
    } catch {
        try {
            // Backward compatibility
            const base64Jpeg = await readLargeFileHelper(`${IMAGE_DIR}/${entryId}.vault.img`);
            return `data:image/jpeg;base64,${base64Jpeg}`;
        } catch {
            return null;
        }
    }
}

/**
 * Deletes an entry's stored images/PDF.
 */
export async function deleteEntryImage(entryId) {
    await ensureStoragePermissions();
    try {
        await Filesystem.deleteFile({
            path: `${IMAGE_DIR}/${entryId}.pdf`,
            directory: Directory.Documents
        });
    } catch { }
    try {
        await Filesystem.deleteFile({
            path: `${IMAGE_DIR}/${entryId}.jpg`,
            directory: Directory.Documents
        });
    } catch { }
    try {
        await Filesystem.deleteFile({
            path: `${IMAGE_DIR}/${entryId}.vault.img`,
            directory: Directory.Documents
        });
    } catch { }
}

/**
 * Returns all stored images as a map of {entryId: base64JpegString} (unencrypted).
 * Used for export.
 */
export async function getAllImagesDecrypted(masterPassword) {
    await ensureStoragePermissions();
    try {
        const list = await Filesystem.readdir({ path: IMAGE_DIR, directory: Directory.Documents });
        const result = {};
        for (const file of list.files) {
            const name = typeof file === 'string' ? file : file.name;
            if (!name.endsWith('.jpg') && !name.endsWith('.vault.img')) continue;
            const entryId = name.replace('.jpg', '').replace('.vault.img', '');
            const raw = await readLargeFileHelper(`${IMAGE_DIR}/${name}`);
            result[entryId] = raw;
        }
        return result;
    } catch {
        return {};
    }
}
