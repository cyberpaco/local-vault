// fs.js - Handles Native File System via Capacitor
import { FilePicker } from '@capawesome/capacitor-file-picker';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';
import { UsbExport } from './usb-export.js';

const INTERNAL_VAULT_PATH = 'internal_vault.vault';
const PREF_NAME_KEY = 'lastVaultFileName';

/**
 * Checks and requests storage permissions on Android/iOS
 */
export async function ensureStoragePermissions() {
    try {
        const status = await Filesystem.checkPermissions();
        if (status.publicStorage !== 'granted') {
            await Filesystem.requestPermissions();
        }
    } catch (e) {
        console.warn("Storage permission check/request failed:", e);
    }
}

/**
 * Checks if we have a saved vault file from a previous session
 */
export async function initRememberedFile() {
    await ensureStoragePermissions();
    const { value: name } = await Preferences.get({ key: PREF_NAME_KEY });
    if (name) {
        try {
            await Filesystem.stat({ path: INTERNAL_VAULT_PATH, directory: Directory.Documents });
            return name;
        } catch {
            await Preferences.remove({ key: PREF_NAME_KEY });
        }
    }
    return null;
}

/**
 * Prompts user to select a vault file natively
 */
export async function selectVaultFile() {
    await ensureStoragePermissions();
    try {
        const result = await FilePicker.pickFiles({ multiple: false });
        const file = result.files[0];
        const name = file.name;

        const readRes = await Filesystem.readFile({ path: file.path, encoding: Encoding.UTF8 });
        const vaultData = readRes.data;

        await Filesystem.writeFile({
            path: INTERNAL_VAULT_PATH,
            data: vaultData,
            directory: Directory.Documents,
            encoding: Encoding.UTF8
        });

        await Preferences.set({ key: PREF_NAME_KEY, value: name });
        return name;
    } catch (e) {
        console.error("File selection error:", e);
        return null;
    }
}

/**
 * Creates a new empty vault file internally
 */
export async function createNewVaultFile() {
    await ensureStoragePermissions();
    const name = `my_data.vault`;
    await Filesystem.writeFile({
        path: INTERNAL_VAULT_PATH,
        data: '',
        directory: Directory.Documents,
        encoding: Encoding.UTF8
    });
    await Preferences.set({ key: PREF_NAME_KEY, value: name });
    return name;
}

/**
 * Reads the content of the currently active internal vault
 */
export async function readVaultFile() {
    await ensureStoragePermissions();
    const result = await Filesystem.readFile({
        path: INTERNAL_VAULT_PATH,
        directory: Directory.Documents,
        encoding: Encoding.UTF8
    });
    return result.data;
}

/**
 * Writes content to the internal vault
 */
export async function writeVaultFile(contents) {
    await ensureStoragePermissions();
    await Filesystem.writeFile({
        path: INTERNAL_VAULT_PATH,
        data: contents,
        directory: Directory.Documents,
        encoding: Encoding.UTF8
    });
}

/**
 * Exports vault data (txt + images) to a USB drive chosen by the user.
 * Opens the native folder picker so the user can navigate to their USB drive.
 * @param {string} textContent - unencrypted text export
 * @param {Object} images - { entryId: base64JpegString } from getAllImagesDecrypted()
 */
export async function exportToUsb(textContent, images = {}) {
    try {
        // 1. Let user pick a folder (they can navigate to USB drive here)
        const { uri: folderUri } = await UsbExport.pickFolder();

        // 2. Write the text file
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const txtFileName = `local_vault_export_${timestamp}.txt`;
        await UsbExport.writeFile({
            folderUri,
            fileName: txtFileName,
            data: textContent,
            mimeType: 'text/plain'
        });

        // 3. Write each image into an "images" sub-folder
        const imageEntries = Object.entries(images);
        for (const [entryId, base64Jpeg] of imageEntries) {
            await UsbExport.writeBase64File({
                folderUri,
                fileName: `images/${entryId}.jpg`,
                data: base64Jpeg,
                mimeType: 'image/jpeg'
            });
        }

        return { success: true, count: imageEntries.length };
    } catch (e) {
        console.error("USB Export error:", e);
        return { success: false, error: e.message || String(e) };
    }
}
