// crypto.js - Handles all Web Crypto API interactions securely in-memory

const ITERATIONS = 100000;
const KEY_LENGTH = 256;
const ALGORITHM = 'AES-GCM';

// Helper: Convert string to ArrayBuffer
const str2ab = (str) => new TextEncoder().encode(str);
// Helper: Convert ArrayBuffer to string
const ab2str = (buf) => new TextDecoder().decode(buf);

// Helper: Convert ArrayBuffer to Base64
const ab2base64 = (buf) => btoa(String.fromCharCode.apply(null, new Uint8Array(buf)));
// Helper: Convert Base64 to ArrayBuffer
const base642ab = (base64) => {
    const binaryStr = atob(base64);
    const len = binaryStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
    }
    return bytes.buffer;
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
        salt: ab2base64(salt),
        iv: ab2base64(iv),
        data: ab2base64(encryptedContent)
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
        
        const salt = base642ab(payload.salt);
        const iv = base642ab(payload.iv);
        const encryptedContent = base642ab(payload.data);
        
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
