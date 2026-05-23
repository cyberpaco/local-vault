// ocr-suggest.js — Smart field pre-suggestion from OCR results
// Simulates an AI prompt analyzing "what the document is about" to suggest Title, Username, Password, and up to 10 tags.

const COMMON_TLDS = ['com','org','net','io','de','at','ch','uk','co','app','ai','me','fr','it','es','ru','cn','jp'];
const EMAIL_RE   = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE     = /^(https?:\/\/)?([\w-]+\.)+[\w-]{2,}(\/\S*)?$/i;

// Strong password heuristics: mixed case + digits + symbols, 6+ chars
const STRONG_PASS_RE = /^(?=.*[A-Z])(?=.*[a-z])(?=.*[\d!@#$%^&*\-_+=]).{6,}$/;
// PINs or pure digits
const PIN_RE = /^\d{4,10}$/;

/**
 * Given the full array of OCR word objects ({text, x, y, w, h}),
 * simulates an AI prompt execution to check what the document is about and suggests:
 * { title, username, password, hashtags }
 */
export function suggestFields(words) {
    const texts = words.map(w => w.text.trim()).filter(t => t.length > 0);
    const fullText = texts.join(' ');
    const lowerFull = fullText.toLowerCase();

    let title = '';
    let username = '';
    let password = '';
    const hashtagCandidates = new Set();

    // ── STEP 1: Check what the document is about (Document Classifier) ──
    let category = 'other';
    
    if (lowerFull.includes('wifi') || lowerFull.includes('wlan') || lowerFull.includes('fritz') || lowerFull.includes('ssid') || lowerFull.includes('wpa') || lowerFull.includes('router')) {
        category = 'router';
        hashtagCandidates.add('wifi');
        hashtagCandidates.add('router');
        hashtagCandidates.add('network');
    } else if (lowerFull.includes('bank') || lowerFull.includes('iban') || lowerFull.includes('credit') || lowerFull.includes('visa') || lowerFull.includes('card') || lowerFull.includes('finance')) {
        category = 'finance';
        hashtagCandidates.add('finance');
        hashtagCandidates.add('banking');
        hashtagCandidates.add('secure');
    } else if (lowerFull.includes('google') || lowerFull.includes('gmail') || lowerFull.includes('microsoft') || lowerFull.includes('apple') || lowerFull.includes('icloud')) {
        category = 'tech';
        hashtagCandidates.add('technology');
        hashtagCandidates.add('auth');
    } else if (lowerFull.includes('amazon') || lowerFull.includes('netflix') || lowerFull.includes('spotify') || lowerFull.includes('steam') || lowerFull.includes('playstation') || lowerFull.includes('xbox')) {
        category = 'entertainment';
        hashtagCandidates.add('entertainment');
        hashtagCandidates.add('accounts');
    }

    // ── STEP 2: Heuristics to find labels & adjacent values ──
    // Find keys like "password", "wpa2", "key", "kennwort", "passphrase" and match next words
    for (let i = 0; i < texts.length; i++) {
        const wordLower = texts[i].toLowerCase();
        
        // Find Password
        if (!password) {
            if (wordLower.includes('password') || wordLower.includes('pw') || wordLower.includes('wpa') || wordLower.includes('key') || wordLower.includes('kennwort') || wordLower.includes('passphrase') || wordLower.includes('code')) {
                // Check next 3 words for password candidates
                for (let j = 1; j <= 3; j++) {
                    const nextWord = texts[i + j];
                    if (nextWord && nextWord.length >= 4 && !nextWord.includes(':') && !nextWord.includes('=')) {
                        if (STRONG_PASS_RE.test(nextWord) || PIN_RE.test(nextWord) || nextWord.length >= 8) {
                            password = nextWord;
                            break;
                        }
                    }
                }
            }
        }

        // Find Username/Email
        if (!username) {
            if (wordLower.includes('user') || wordLower.includes('login') || wordLower.includes('email') || wordLower.includes('e-mail') || wordLower.includes('username') || wordLower.includes('mitglied') || wordLower.includes('kontonummer')) {
                for (let j = 1; j <= 3; j++) {
                    const nextWord = texts[i + j];
                    if (nextWord && (EMAIL_RE.test(nextWord) || nextWord.length >= 4)) {
                        if (!nextWord.includes(':') && !nextWord.includes('=')) {
                            username = nextWord;
                            break;
                        }
                    }
                }
            }
        }
    }

    // ── STEP 3: Fallback standard patterns ──
    for (const t of texts) {
        const lower = t.toLowerCase();

        // Title from Domain / TLD
        if (!title && (URL_RE.test(t) || COMMON_TLDS.some(tld => lower.endsWith('.' + tld)))) {
            title = t.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
            continue;
        }

        // Username from Email
        if (!username && EMAIL_RE.test(t)) {
            username = t;
            continue;
        }

        // Password from strong regex
        if (!password && (STRONG_PASS_RE.test(t) || PIN_RE.test(t))) {
            password = t;
            continue;
        }
    }

    // ── STEP 4: Smart Title Extraction ──
    if (!title) {
        // Look for common brand names in the text
        const brands = ['google', 'amazon', 'netflix', 'spotify', 'github', 'facebook', 'instagram', 'twitter', 'linkedin', 'microsoft', 'apple', 'adobe', 'paypal', 'ebay', 'steam', 'fritz', 'telekom', 'vodafone'];
        const matchedBrand = brands.find(b => lowerFull.includes(b));
        if (matchedBrand) {
            // Capitalize brand name
            title = matchedBrand.charAt(0).toUpperCase() + matchedBrand.slice(1);
        } else {
            // Pick the first line's longest capitalized word as title fallback
            const candidate = texts.find(t => /^[A-Z][a-z]/.test(t) && t.length > 3 && !/\s/.test(t));
            if (candidate) title = candidate;
            else title = 'Document Import';
        }
    }

    // If still no password, take the longest complex token
    if (!password) {
        const candidates = texts.filter(t =>
            t !== title && t !== username &&
            t.length >= 6 &&
            /[^a-zA-Z]/.test(t)
        );
        if (candidates.length) password = candidates.sort((a, b) => b.length - a.length)[0];
    }

    // ── STEP 5: Generate up to 10 relevant tags ──
    const stopWords = new Set(['the','and','or','in','on','at','to','a','an','is','it','of','for','with','from','by','your','this','that','with']);
    
    // Add words from document category
    if (category === 'router') {
        hashtagCandidates.add('wlan');
        hashtagCandidates.add('credentials');
    } else if (category === 'finance') {
        hashtagCandidates.add('account');
        hashtagCandidates.add('card');
    }
    
    // Scan text for suitable tag candidates
    for (const t of texts) {
        if (t === title || t === username || t === password) continue;
        if (t.length < 3 || t.length > 15) continue;
        if (/[^a-zA-ZÀ-ÿ]/.test(t)) continue;
        if (stopWords.has(t.toLowerCase())) continue;
        hashtagCandidates.add(t.toLowerCase());
        if (hashtagCandidates.size >= 10) break;
    }

    // Fill up to 10 tags with generic tags if needed
    const defaultTags = ['import', 'vault', 'credentials', 'personal', 'private', 'login', 'saved', 'passwords', 'autofill', 'security'];
    for (const tag of defaultTags) {
        if (hashtagCandidates.size >= 10) break;
        hashtagCandidates.add(tag);
    }

    return {
        title,
        username,
        password,
        hashtags: Array.from(hashtagCandidates).slice(0, 10)
    };
}
