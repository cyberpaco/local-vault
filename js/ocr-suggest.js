// ocr-suggest.js — Smart field pre-suggestion from OCR results
// Heuristics to detect which recognized words are likely: title, username, password, hashtags.

const COMMON_TLDS = ['com','org','net','io','de','at','ch','uk','co','app','ai','me','fr','it','es','ru','cn','jp'];
const EMAIL_RE   = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE     = /^(https?:\/\/)?([\w-]+\.)+[\w-]{2,}(\/\S*)?$/i;
const PHONE_RE   = /^\+?[\d\s\-\(\)]{7,}$/;

// Strong password heuristics: mixed case + digits + symbols, 6+ chars
const STRONG_PASS_RE = /^(?=.*[A-Z])(?=.*[a-z])(?=.*[\d!@#$%^&*\-_+=]).{6,}$/;
// Looks like a PIN or numeric password
const PIN_RE = /^\d{4,8}$/;

/**
 * Given the full array of OCR word objects ({text, x, y, w, h}),
 * returns suggestions: { title, username, password, hashtags }
 */
export function suggestFields(words) {
    const texts = words.map(w => w.text.trim()).filter(t => t.length > 0);
    const fullText = texts.join(' ');

    let title = '';
    let username = '';
    let password = '';
    const hashtagCandidates = new Set();

    for (const t of texts) {
        const lower = t.toLowerCase();

        // URL / domain → title
        if (!title && (URL_RE.test(t) || COMMON_TLDS.some(tld => lower.endsWith('.' + tld)))) {
            title = t;
            continue;
        }

        // Email → username
        if (!username && EMAIL_RE.test(t)) {
            username = t;
            continue;
        }

        // Strong password
        if (!password && (STRONG_PASS_RE.test(t) || PIN_RE.test(t))) {
            password = t;
            continue;
        }
    }

    // If we still have no title, try to find the longest CamelCase or ALL_CAPS word
    if (!title) {
        const candidate = texts.find(t => /^[A-Z][a-z]/.test(t) && t.length > 3 && !/\s/.test(t));
        if (candidate) title = candidate;
    }

    // If we have no username and no email, look for a word that looks like a login handle (@word, or word@)
    if (!username) {
        const handleLike = texts.find(t => t.startsWith('@') || /^[\w.\-]+$/.test(t) && t.includes('.'));
        if (handleLike && handleLike !== title) username = handleLike;
    }

    // If still no password, pick longest non-word-like token
    if (!password) {
        const candidates = texts.filter(t =>
            t !== title && t !== username &&
            t.length >= 6 &&
            /[^a-zA-Z]/.test(t) // has at least one non-letter
        );
        if (candidates.length) password = candidates.sort((a, b) => b.length - a.length)[0];
    }

    // Hashtag candidates: short, meaningful nouns/adjectives, no numbers, not already used
    const stopWords = new Set(['the','and','or','in','on','at','to','a','an','is','it','of','for','with','from','by']);
    for (const t of texts) {
        if (t === title || t === username || t === password) continue;
        if (t.length < 3 || t.length > 20) continue;
        if (/[^a-zA-ZÀ-ÿ]/.test(t)) continue;
        if (stopWords.has(t.toLowerCase())) continue;
        hashtagCandidates.add(t.toLowerCase());
        if (hashtagCandidates.size >= 10) break;
    }

    return {
        title,
        username,
        password,
        hashtags: Array.from(hashtagCandidates).slice(0, 10)
    };
}
