// ocr.js – Native Google ML Kit Text Recognition via Capacitor
import { CapacitorPluginMlKitTextRecognition } from '@pantrist/capacitor-plugin-ml-kit-text-recognition';

let _imgNaturalW = 0;
let _imgNaturalH = 0;

export async function preloadWorker() {
    // No-op for ML Kit as the native service handles its own memory and loads instantly
}

/**
 * Full OCR pipeline — using Google ML Kit Native APIs
 * Returns array of { text, x, y, w, h } in original image coordinates.
 */
export async function recognizeImage(file) {
    // 1. Read File as Data URL (Base64)
    const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });

    // 2. Load into an Image to get dimensions safely (createImageBitmap hangs on Android WebView)
    const img = new Image();
    await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = dataUrl;
    });
    _imgNaturalW = img.naturalWidth || img.width;
    _imgNaturalH = img.naturalHeight || img.height;

    // 3. Extract the raw Base64 string for ML Kit
    const base64Data = dataUrl.split(',')[1];

    // 3. Call native Google ML Kit Vision API
    try {
        const result = await CapacitorPluginMlKitTextRecognition.detectText({
            base64Image: base64Data
        });

        const mappedWords = [];
        
        // ML Kit returns a nested structure: Blocks -> Lines -> Elements (Words)
        if (result && result.blocks) {
            for (const block of result.blocks) {
                for (const line of block.lines) {
                    for (const element of line.elements) {
                        const { left, top, right, bottom } = element.boundingBox;
                        mappedWords.push({
                            text: element.text.trim(),
                            x: Math.round(left),
                            y: Math.round(top),
                            w: Math.round(right - left),
                            h: Math.round(bottom - top),
                            confidence: 100 // ML Kit is highly accurate; wrapper doesn't expose raw confidence
                        });
                    }
                }
            }
        }
        
        return mappedWords.filter(w => w.text.length > 0);
    } catch (e) {
        console.error("Native ML Kit OCR failed:", e);
        return [];
    }
}

export function getImageDimensions() {
    return { w: _imgNaturalW, h: _imgNaturalH };
}
