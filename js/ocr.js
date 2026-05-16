// ocr.js – Speed-optimized Tesseract v5 pipeline
// Strategy: fast tessdata + reduced resolution + lightweight preprocessing
// Still accurate: Otsu binarization, dictionary disabled, full char set preserved.

let _worker = null;
let _imgNaturalW = 0;
let _imgNaturalH = 0;

// Reduced from 2000→1200: ~2.8x fewer pixels = ~2.8x faster OCR
const MAX_DIM = 1200;

/** Pre-warm the Tesseract worker. Call early so it's instant on first use. */
export async function preloadWorker() {
    if (_worker) return;
    try {
        // 'fast' tessdata = ~2-3× faster than 'best' with minor accuracy trade-off
        _worker = await Tesseract.createWorker('eng', 1, {
            langPath: 'https://tessdata.projectnaptha.com/4.0.0_fast',
            logger: () => {}
        });
        await _worker.setParameters({
            // CRITICAL: disable all dictionary lookups — passwords aren't words
            load_system_dawg: '0',
            load_freq_dawg:   '0',
            load_punc_dawg:   '0',
            load_number_dawg: '0',
            load_unambig_dawg:'0',
            load_bigram_dawg: '0',
            // Block-of-text mode
            tessedit_pageseg_mode: '6',
            // Preserve case
            classify_bln_numeric_mode: '0',
            tessedit_reject_mode: '0',
        });
    } catch (e) {
        _worker = null;
    }
}

/**
 * Full OCR pipeline — optimized for speed.
 * Returns array of { text, x, y, w, h } in original image coordinates.
 */
export async function recognizeImage(file) {
    const original = await loadImage(URL.createObjectURL(file));
    _imgNaturalW = original.naturalWidth;
    _imgNaturalH = original.naturalHeight;

    const processedBlob = await preprocessImage(original, MAX_DIM);

    if (!_worker) await preloadWorker();

    const result = await _worker.recognize(processedBlob);

    // Map bounding boxes back to original image coordinates
    const scale = Math.min(MAX_DIM / _imgNaturalW, MAX_DIM / _imgNaturalH, 1);
    const invScale = scale < 1 ? 1 / scale : 1;

    return result.data.words
        .filter(w => w.text.trim().length > 0 && w.confidence > 40)
        .map(w => ({
            text: w.text.trim(),
            x: Math.round(w.bbox.x0 * invScale),
            y: Math.round(w.bbox.y0 * invScale),
            w: Math.round((w.bbox.x1 - w.bbox.x0) * invScale),
            h: Math.round((w.bbox.y1 - w.bbox.y0) * invScale),
            confidence: w.confidence,
        }))
        .filter(w => w.text.length > 0);
}

export function getImageDimensions() {
    return { w: _imgNaturalW, h: _imgNaturalH };
}

/* ── Helpers ─────────────────────────────────────────── */

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(img.src); resolve(img); };
        img.onerror = reject;
        img.src = src;
    });
}

/**
 * Lightweight preprocessing (replaces expensive CLAHE):
 * 1. Resize to MAX_DIM
 * 2. Grayscale
 * 3. Global contrast stretch (much faster than tile-based CLAHE)
 * 4. Otsu binarization (keeps accuracy on passwords)
 */
function preprocessImage(img, maxDim) {
    return new Promise(resolve => {
        let { naturalWidth: w, naturalHeight: h } = img;

        const scale = Math.min(maxDim / w, maxDim / h, 1);
        if (scale < 1) {
            w = Math.round(w * scale);
            h = Math.round(h * scale);
        }

        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);

        const imageData = ctx.getImageData(0, 0, w, h);
        const d = imageData.data;
        const len = w * h;
        const gray = new Uint8Array(len);

        // Step 1: Grayscale
        for (let i = 0, j = 0; i < d.length; i += 4, j++) {
            gray[j] = (0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2]) | 0;
        }

        // Step 2: Global contrast stretch (linear normalization)
        // Find actual min/max, stretch to 0-255 — handles washed-out or dark photos
        let gMin = 255, gMax = 0;
        for (let j = 0; j < len; j++) {
            if (gray[j] < gMin) gMin = gray[j];
            if (gray[j] > gMax) gMax = gray[j];
        }
        const range = gMax - gMin || 1;
        for (let j = 0; j < len; j++) {
            gray[j] = ((gray[j] - gMin) / range * 255) | 0;
        }

        // Step 3: Otsu threshold
        const threshold = otsuThreshold(gray, len);

        // Step 4: Apply binarization
        for (let j = 0; j < len; j++) {
            const v = gray[j] > threshold ? 255 : 0;
            const i = j * 4;
            d[i] = d[i+1] = d[i+2] = v;
            d[i+3] = 255;
        }

        ctx.putImageData(imageData, 0, 0);
        canvas.toBlob(resolve, 'image/png');
    });
}

/** Otsu's method — optimal global threshold via histogram. */
function otsuThreshold(gray, len) {
    const hist = new Int32Array(256);
    for (let i = 0; i < len; i++) hist[gray[i]]++;

    let sum = 0;
    for (let i = 0; i < 256; i++) sum += i * hist[i];

    let sumB = 0, wB = 0, max = 0, threshold = 128;
    for (let t = 0; t < 256; t++) {
        wB += hist[t];
        if (!wB) continue;
        const wF = len - wB;
        if (!wF) break;
        sumB += t * hist[t];
        const mB = sumB / wB;
        const mF = (sum - sumB) / wF;
        const between = wB * wF * (mB - mF) ** 2;
        if (between > max) { max = between; threshold = t; }
    }
    return threshold;
}
