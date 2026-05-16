// fs.js - Handles File System Access API

let fileHandle = null;

/**
 * Prompts user to select a vault file
 * @returns {Promise<string>} - The file name
 */
export async function selectVaultFile() {
    try {
        [fileHandle] = await window.showOpenFilePicker({
            types: [
                {
                    description: 'Secure Vault File',
                    accept: {
                        'application/json': ['.vault']
                    }
                }
            ],
            excludeAcceptAllOption: false,
            multiple: false
        });
        return fileHandle.name;
    } catch (e) {
        if (e.name !== 'AbortError') {
            console.error("File selection error:", e);
            throw new Error("Could not access file.");
        }
        return null;
    }
}

/**
 * Prompts user to create a new vault file
 * @returns {Promise<string>} - The file name
 */
export async function createNewVaultFile() {
    try {
        fileHandle = await window.showSaveFilePicker({
            suggestedName: 'my_data.vault',
            types: [
                {
                    description: 'Secure Vault File',
                    accept: {
                        'application/json': ['.vault']
                    }
                }
            ]
        });
        return fileHandle.name;
    } catch (e) {
        if (e.name !== 'AbortError') {
            console.error("File creation error:", e);
            throw new Error("Could not create file.");
        }
        return null;
    }
}

/**
 * Reads the content of the currently selected vault file
 * @returns {Promise<string>}
 */
export async function readVaultFile() {
    if (!fileHandle) throw new Error("No file selected.");
    
    // Check permission
    const options = { mode: 'read' };
    if ((await fileHandle.queryPermission(options)) !== 'granted') {
        if ((await fileHandle.requestPermission(options)) !== 'granted') {
            throw new Error("Permission denied to read file.");
        }
    }

    const file = await fileHandle.getFile();
    const contents = await file.text();
    return contents;
}

/**
 * Writes content to the currently selected vault file
 * @param {string} contents 
 */
export async function writeVaultFile(contents) {
    if (!fileHandle) throw new Error("No file selected.");
    
    // Check permission
    const options = { mode: 'readwrite' };
    if ((await fileHandle.queryPermission(options)) !== 'granted') {
        if ((await fileHandle.requestPermission(options)) !== 'granted') {
            throw new Error("Permission denied to write to file.");
        }
    }

    const writable = await fileHandle.createWritable();
    await writable.write(contents);
    await writable.close();
}

/**
 * Exports data to a plain text file for backup
 * @param {string} textContent 
 */
export async function exportToTxt(textContent) {
    try {
        const handle = await window.showSaveFilePicker({
            suggestedName: 'vault_backup_export.txt',
            types: [
                {
                    description: 'Text File',
                    accept: {
                        'text/plain': ['.txt']
                    }
                }
            ]
        });
        const writable = await handle.createWritable();
        await writable.write(textContent);
        await writable.close();
        return true;
    } catch (e) {
        if (e.name !== 'AbortError') {
            console.error("Export error:", e);
            throw new Error("Could not export file.");
        }
        return false;
    }
}
