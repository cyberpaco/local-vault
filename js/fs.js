// fs.js - Handles Native File System via Capacitor
import { FilePicker } from '@capawesome/capacitor-file-picker';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Preferences } from '@capacitor/preferences';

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
 * Exports data to the public Documents folder
 */
export async function exportToTxt(textContent) {
    try {
        await Filesystem.writeFile({
            path: `vault_export_${Date.now()}.txt`,
            data: textContent,
            directory: Directory.Documents,
            encoding: Encoding.UTF8
        });
        return true;
    } catch (e) {
        console.error("Export error:", e);
        return false;
    }
}
