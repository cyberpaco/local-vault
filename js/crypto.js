// crypto.js - Handles all Web Crypto API interactions securely in-memory

const ITERATIONS = 100000;
const KEY_LENGTH = 256;
const ALGORITHM = 'AES-GCM';

// Helper: Convert string to ArrayBuffer
const str2ab = (str) => new TextEncoder().encode(str);
// Helper: Convert ArrayBuffer to string
const ab2str = (buf) => new TextDecoder().decode(buf);

// Helper: Convert ArrayBuffer to Base64 safely using FileReader (async)
const ab2base64 = async (buf) => {
    // If it's a typed array view (like Uint8Array), get its underlying ArrayBuffer
    const arrayBuffer = ArrayBuffer.isView(buf) ? buf.buffer : buf;
    return new Promise((resolve, reject) => {
        const blob = new Blob([arrayBuffer], { type: 'application/octet-stream' });
        const reader = new FileReader();
        reader.onloadend = () => {
            if (reader.error) return reject(reader.error);
            resolve(reader.result.split(',')[1]);
        };
        reader.readAsDataURL(blob);
    });
};

// Helper: Convert Base64 to ArrayBuffer safely using fetch (async)
const base642ab = async (base64) => {
    const res = await fetch(`data:application/octet-stream;base64,${base64}`);
    return await res.arrayBuffer();
};

/**
 * Derives an AES-GCM key from a password and salt using PBKDF2
 */
async function deriveKey(password, salt) {
    const keyMaterial = await window.crypto.subtle.importKey(
        'raw',
        str2ab(password),
        { name: 'PBKDF2' },
        false,
        ['deriveBits', 'deriveKey']
    );

    return window.crypto.subtle.deriveKey(
        {
            name: 'PBKDF2',
            salt: salt,
            iterations: ITERATIONS,
            hash: 'SHA-256'
        },
        keyMaterial,
        { name: ALGORITHM, length: KEY_LENGTH },
        false,
        ['encrypt', 'decrypt']
    );
}

/**
 * Encrypts a JSON object/string using the provided password
 * @param {any} data - Data to encrypt
 * @param {string} password - Master password
 * @returns {Promise<string>} - JSON string containing salt, iv, and ciphertext (all base64)
 */
export async function encryptData(data, password) {
    const salt = window.crypto.getRandomValues(new Uint8Array(16));
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    
    const key = await deriveKey(password, salt);
    
    const encodedData = str2ab(JSON.stringify(data));
    
    const encryptedContent = await window.crypto.subtle.encrypt(
        {
            name: ALGORITHM,
            iv: iv
        },
        key,
        encodedData
    );

    const result = {
        salt: await ab2base64(salt),
        iv: await ab2base64(iv),
        data: await ab2base64(encryptedContent)
    };

    return JSON.stringify(result);
}

/**
 * Decrypts a vault string using the provided password
 * @param {string} encryptedJsonString - The encrypted vault payload
 * @param {string} password - Master password
 * @returns {Promise<any>} - The decrypted data object
 */
export async function decryptData(encryptedJsonString, password) {
    try {
        const payload = JSON.parse(encryptedJsonString);
        
        const salt = await base642ab(payload.salt);
        const iv = await base642ab(payload.iv);
        const encryptedContent = await base642ab(payload.data);
        
        const key = await deriveKey(password, salt);
        
        const decryptedContent = await window.crypto.subtle.decrypt(
            {
                name: ALGORITHM,
                iv: new Uint8Array(iv) // Ensure it's passed as TypedArray
            },
            key,
            encryptedContent
        );
        
        return JSON.parse(ab2str(decryptedContent));
    } catch (e) {
        console.error("Decryption failed:", e);
        throw new Error("Invalid password or corrupted vault file.");
    }
}
