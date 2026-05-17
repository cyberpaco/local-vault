// fs.js - Handles Native File System via Capacitor
import { FilePicker } from '@capawesome/capacitor-file-picker';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';
import { Share } from '@capacitor/share';

const INTERNAL_VAULT_PATH = 'internal_vault.vault';
const PREF_NAME_KEY = 'lastVaultFileName';

/**
 * Checks if we have a saved vault file from a previous session
 */
export async function initRememberedFile() {
    const { value: name } = await Preferences.get({ key: PREF_NAME_KEY });
    if (name) {
        // Check if internal file actually exists
        try {
            await Filesystem.stat({ path: INTERNAL_VAULT_PATH, directory: Directory.Data });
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
    try {
        const result = await FilePicker.pickFiles({ multiple: false });
        const file = result.files[0];
        const name = file.name;
        
        let vaultData = "";
        // Read picked file
        const readRes = await Filesystem.readFile({ path: file.path, encoding: Encoding.UTF8 });
        vaultData = readRes.data;

        // Save to secure internal storage for persistent read/write
        await Filesystem.writeFile({
            path: INTERNAL_VAULT_PATH,
            data: vaultData,
            directory: Directory.Data,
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
    const name = `my_data.vault`;
    await Filesystem.writeFile({
        path: INTERNAL_VAULT_PATH,
        data: '',
        directory: Directory.Data,
        encoding: Encoding.UTF8
    });
    
    await Preferences.set({ key: PREF_NAME_KEY, value: name });
    return name;
}

/**
 * Reads the content of the currently active internal vault
 */
export async function readVaultFile() {
    const result = await Filesystem.readFile({
        path: INTERNAL_VAULT_PATH,
        directory: Directory.Data,
        encoding: Encoding.UTF8
    });
    return result.data;
}

/**
 * Writes content to the internal vault
 */
export async function writeVaultFile(contents) {
    await Filesystem.writeFile({
        path: INTERNAL_VAULT_PATH,
        data: contents,
        directory: Directory.Data,
        encoding: Encoding.UTF8
    });
}

/**
 * Exports data as a plaintext .txt file via the native Share Sheet.
 * The user can pick any destination: USB drive, cloud, email, etc.
 */
export async function exportToTxt(textContent) {
    try {
        const fileName = `vault_backup_${Date.now()}.txt`;

        // 1. Write to the app's cache directory (temp location)
        const writeResult = await Filesystem.writeFile({
            path: fileName,
            data: textContent,
            directory: Directory.Cache,
            encoding: Encoding.UTF8
        });

        // 2. Get the full URI to share
        const fileUri = writeResult.uri;

        // 3. Open the native Share Sheet — user can choose USB drive, 
        //    "Save to Files", email, cloud storage, etc.
        await Share.share({
            title: 'Export Vault Backup',
            text: 'Save your unencrypted vault backup to a secure location.',
            url: fileUri,
            dialogTitle: 'Save vault backup to...'
        });

        return true;
    } catch (e) {
        console.error("Export error:", e);
        return false;
    }
}
