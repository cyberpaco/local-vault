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
    // 1. Get original image dimensions for the UI overlay scaling
    const original = await createImageBitmap(file);
    _imgNaturalW = original.width;
    _imgNaturalH = original.height;

    // 2. Convert File to Base64 (required by the Capacitor ML Kit plugin)
    const base64Data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            // Result format is "data:image/jpeg;base64,...", we just need the raw base64 string
            const base64 = reader.result.split(',')[1];
            resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });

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
