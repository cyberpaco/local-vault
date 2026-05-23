// ocr-suggest.js — On-device Intelligent Document Classifier and Field Suggester
// Analyzes "what the document is about" and suggests: Title, Username, Password, and up to 10 context-aware tags.

const COMMON_TLDS = ['com','org','net','io','de','at','ch','uk','co','app','ai','me','fr','it','es','ru','cn','jp'];
const EMAIL_RE   = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE     = /^(https?:\/\/)?([\w-]+\.)+[\w-]{2,}(\/\S*)?$/i;

// Password heuristics: mixed case + digits + symbols, 6+ chars
const STRONG_PASS_RE = /^(?=.*[A-Z])(?=.*[a-z])(?=.*[\d!@#$%^&*\-_+=]).{6,}$/;
// Numeric codes/PINs
const PIN_RE = /^\d{4,10}$/;

export function suggestFields(words) {
    const texts = words.map(w => w.text.trim()).filter(t => t.length > 0);
    const fullText = texts.join(' ');
    const lowerFull = fullText.toLowerCase();

    let title = '';
    let username = '';
    let password = '';
    const hashtagCandidates = new Set();

    // ── STEP 1: Determine what the document is about (AI Document Classifier) ──
    let category = 'other';

    // 1. Health / Insurance
    const healthKeywords = ['insurance', 'health', 'krankenkasse', 'arzt', 'doctor', 'medical', 'prescription', 'aok', 'barmer', 'tk', 'techniker', 'hallesche', 'allianz', 'bupa', 'patient', 'dentist', 'krankenversicherung', 'versichert', 'hospital', 'care', 'clinic'];
    // 2. WiFi / Router
    const wifiKeywords = ['wifi', 'wlan', 'router', 'fritz', 'ssid', 'wpa', 'wpa2', 'wpa3', 'security key', 'network name', 'speedport', 'passphrase', 'schlüssel'];
    // 3. Finance / Banking
    const financeKeywords = ['bank', 'credit', 'card', 'iban', 'swift', 'bic', 'visa', 'mastercard', 'sparkasse', 'deutsche bank', 'commerzbank', 'n26', 'revolut', 'payment', 'account', 'geld', 'billing', 'invoice', 'konto', 'depot'];
    // 4. Tech / Entertainment
    const techKeywords = ['google', 'gmail', 'amazon', 'github', 'microsoft', 'apple', 'icloud', 'netflix', 'spotify', 'instagram', 'facebook', 'login', 'account', 'steam', 'playstation', 'xbox', 'discord'];

    if (healthKeywords.some(kw => lowerFull.includes(kw))) {
        category = 'health';
        hashtagCandidates.add('health');
        hashtagCandidates.add('insurance');
        hashtagCandidates.add('medical');
        hashtagCandidates.add('personal');
        hashtagCandidates.add('important');
    } else if (wifiKeywords.some(kw => lowerFull.includes(kw))) {
        category = 'wifi';
        hashtagCandidates.add('wifi');
        hashtagCandidates.add('router');
        hashtagCandidates.add('network');
        hashtagCandidates.add('wlan');
        hashtagCandidates.add('internet');
        hashtagCandidates.add('credentials');
    } else if (financeKeywords.some(kw => lowerFull.includes(kw))) {
        category = 'finance';
        hashtagCandidates.add('finance');
        hashtagCandidates.add('banking');
        hashtagCandidates.add('bank');
        hashtagCandidates.add('credit-card');
        hashtagCandidates.add('payment');
        hashtagCandidates.add('secure');
    } else if (techKeywords.some(kw => lowerFull.includes(kw))) {
        category = 'tech';
        hashtagCandidates.add('tech');
        hashtagCandidates.add('login');
        hashtagCandidates.add('account');
        hashtagCandidates.add('auth');
        hashtagCandidates.add('credentials');
    }

    // ── STEP 2: Smart Title Extraction based on classification ──
    if (category === 'health') {
        const insuranceNames = ['aok', 'barmer', 'techniker krankenkasse', 'tk', 'hallesche', 'allianz', 'bupa', 'dak', 'ikm', 'huk-coburg', 'signal iduna'];
        const matched = insuranceNames.find(name => lowerFull.includes(name));
        if (matched) {
            title = matched.toUpperCase() + ' Health Insurance';
        } else {
            title = 'Health Insurance';
        }
    } else if (category === 'wifi') {
        const routerNames = ['fritz!box', 'fritzbox', 'speedport', 'tp-link', 'netgear', 'asus', 'linksys'];
        const matched = routerNames.find(name => lowerFull.includes(name));
        if (matched) {
            title = matched.toUpperCase() + ' WiFi';
        } else {
            title = 'Home WiFi';
        }
    } else if (category === 'finance') {
        const bankNames = ['sparkasse', 'deutsche bank', 'commerzbank', 'n26', 'revolut', 'paypal', 'barclays', 'chase', 'hsbc', 'visa', 'mastercard'];
        const matched = bankNames.find(name => lowerFull.includes(name));
        if (matched) {
            title = matched.charAt(0).toUpperCase() + matched.slice(1) + ' Bank';
        } else {
            title = 'Bank Account';
        }
    } else if (category === 'tech') {
        const brandNames = ['google', 'amazon', 'github', 'microsoft', 'apple', 'icloud', 'netflix', 'spotify', 'instagram', 'facebook', 'steam', 'playstation', 'xbox', 'discord'];
        const matched = brandNames.find(name => lowerFull.includes(name));
        if (matched) {
            title = matched.charAt(0).toUpperCase() + matched.slice(1);
        } else {
            title = 'Online Account';
        }
    }

    // Fallback title from TLD or URL if we don't have a title yet
    if (!title) {
        for (const t of texts) {
            const lower = t.toLowerCase();
            if (URL_RE.test(t) || COMMON_TLDS.some(tld => lower.endsWith('.' + tld))) {
                title = t.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
                break;
            }
        }
    }

    // Fallback: use first line's capitalized words
    if (!title && texts.length > 0) {
        const candidate = texts.find(t => /^[A-Z][a-z]/.test(t) && t.length > 3 && !/\s/.test(t));
        title = candidate ? candidate : 'Document Import';
    }

    // ── STEP 3: Smart Username & Password Extraction ──
    // WiFi / Router Specific
    if (category === 'wifi') {
        // Look for SSID as username
        for (let i = 0; i < texts.length; i++) {
            const wLower = texts[i].toLowerCase();
            if (wLower.includes('ssid') || wLower.includes('network name') || wLower.includes('name:')) {
                for (let j = 1; j <= 3; j++) {
                    const nextWord = texts[i + j];
                    if (nextWord && !nextWord.includes(':') && !nextWord.includes('=')) {
                        username = nextWord;
                        break;
                    }
                }
                if (username) break;
            }
        }
        // Look for WPA key / password
        for (let i = 0; i < texts.length; i++) {
            const wLower = texts[i].toLowerCase();
            if (wLower.includes('wpa') || wLower.includes('key') || wLower.includes('schlüssel') || wLower.includes('password') || wLower.includes('passphrase') || wLower.includes('code')) {
                for (let j = 1; j <= 3; j++) {
                    const nextWord = texts[i + j];
                    if (nextWord && nextWord.length >= 6) {
                        password = nextWord;
                        break;
                    }
                }
                if (password) break;
            }
        }
    }

    // Health / Insurance Specific
    if (category === 'health') {
        // Look for policy number or member ID
        for (let i = 0; i < texts.length; i++) {
            const wLower = texts[i].toLowerCase();
            if (wLower.includes('number') || wLower.includes('id') || wLower.includes('nr') || wLower.includes('policy') || wLower.includes('versicherten')) {
                for (let j = 1; j <= 3; j++) {
                    const nextWord = texts[i + j];
                    if (nextWord && /^\d+$/.test(nextWord) && nextWord.length >= 6) {
                        username = nextWord;
                        break;
                    }
                }
                if (username) break;
            }
        }
    }

    // Generic fallback for username (Email search)
    if (!username) {
        for (const t of texts) {
            if (EMAIL_RE.test(t)) {
                username = t;
                break;
            }
        }
    }

    // Generic fallback for password (Strong string search)
    if (!password) {
        for (const t of texts) {
            if (t !== title && t !== username) {
                if (STRONG_PASS_RE.test(t) || PIN_RE.test(t)) {
                    password = t;
                    break;
                }
            }
        }
    }

    // ── STEP 4: Populate Tags ──
    const stopWords = new Set(['the','and','or','in','on','at','to','a','an','is','it','of','for','with','from','by','your','this','that','with','me','my']);
    
    // Add words from document that are not already keywords or stop words
    for (const t of texts) {
        if (t === title || t === username || t === password) continue;
        if (t.length < 3 || t.length > 15) continue;
        if (/[^a-zA-ZÀ-ÿ]/.test(t)) continue;
        if (stopWords.has(t.toLowerCase())) continue;
        hashtagCandidates.add(t.toLowerCase());
        if (hashtagCandidates.size >= 10) break;
    }

    // Fill up to 10 tags with fallback tags matching category
    const categoryFallbacks = {
        health: ['health', 'insurance', 'medical', 'doc', 'personal', 'family', 'card', 'id', 'private', 'records'],
        wifi: ['wifi', 'network', 'router', 'wlan', 'internet', 'connection', 'setup', 'access', 'home', 'credentials'],
        finance: ['finance', 'banking', 'bank', 'credit', 'payment', 'card', 'secure', 'account', 'statement', 'billing'],
        tech: ['tech', 'account', 'login', 'security', 'auth', 'credentials', 'online', 'profile', 'saved', 'passwords'],
        other: ['import', 'vault', 'credentials', 'personal', 'private', 'document', 'scan', 'ocr', 'security', 'file']
    };

    const fallbackList = categoryFallbacks[category] || categoryFallbacks['other'];
    for (const tag of fallbackList) {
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
