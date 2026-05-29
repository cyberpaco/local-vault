// ocr-suggest.js — On-device Intelligent Document Classifier and Field Suggester
// Analyzes "what the document is about" and suggests: Title, Username, Password, and up to 3 context-aware tags using Google AI Edge SDK (Gemini Nano) via AICore.

import { registerPlugin } from '@capacitor/core';
const AiCore = registerPlugin('AiCore');

export async function suggestFields(words) {
    const texts = words.map(w => w.text.trim()).filter(t => t.length > 0);
    const fullText = texts.join(' ');

    const defaultResult = {
        title: '',
        username: '',
        password: '',
        hashtags: []
    };

    if (!fullText) return defaultResult;

    try {
        const prompt = `Summarize the document text below in one comprehensive sentence.
1. what would be the title of the text? whom is the text affecting (username), what is the main information like a certain number/code/ID (password), which short hashtags describe the text?
2. Output ONLY a valid JSON object with the keys "title", "username", "password", "hashtags" (array of strings). Do NOT wrap in markdown or backticks.

Document text:
"""
${fullText}
"""`;

        console.log("Calling native AiCore Gemini Nano with prompt length:", prompt.length);
        const responseObj = await AiCore.generateContent({ prompt });
        const response = responseObj.text;
        console.log("AICore Gemini Nano Response:", response);
        
        // Clean up response if it has markdown JSON wrapping
        let cleanResponse = response.trim();
        if (cleanResponse.startsWith('```json')) cleanResponse = cleanResponse.substring(7);
        if (cleanResponse.startsWith('```')) cleanResponse = cleanResponse.substring(3);
        if (cleanResponse.endsWith('```')) cleanResponse = cleanResponse.substring(0, cleanResponse.length - 3);
        
        const jsonMatch = cleanResponse.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            return {
                title: parsed.title || '',
                username: parsed.username || '',
                password: parsed.password || '',
                hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags.slice(0, 3) : []
            };
        }
        
        return defaultResult;

    } catch (err) {
        console.warn("AICore Gemini Nano suggestion failed, falling back to smart regex/keyword extraction.", err);
        return suggestFieldsFallback(words);
    }
}

// ── Smart Regex/Keyword Fallback Extractor ──

const COMMON_TLDS = ['com','org','net','io','de','at','ch','uk','co','app','ai','me','fr','it','es','ru','cn','jp'];
const EMAIL_RE   = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE     = /^(https?:\/\/)?([\w-]+\.)+[\w-]{2,}(\/\S*)?$/i;

// Password heuristics: mixed case + digits + symbols, 6+ chars
const STRONG_PASS_RE = /^(?=.*[A-Z])(?=.*[a-z])(?=.*[\d!@#$%^&*\-_+=]).{6,}$/;
// Numeric codes/PINs
const PIN_RE = /^\d{4,10}$/;

function suggestFieldsFallback(words) {
    const texts = words.map(w => w.text.trim()).filter(t => t.length > 0);
    const fullText = texts.join(' ');
    const lowerFull = fullText.toLowerCase();

    let title = '';
    let username = '';
    let password = '';
    const hashtagCandidates = new Set();

    // Determine category
    let category = 'other';

    const healthKeywords = ['insurance', 'health', 'krankenkasse', 'arzt', 'doctor', 'medical', 'prescription', 'aok', 'barmer', 'tk', 'techniker', 'hallesche', 'allianz', 'bupa', 'patient', 'dentist', 'krankenversicherung', 'versichert', 'hospital', 'care', 'clinic'];
    const wifiKeywords = ['wifi', 'wlan', 'router', 'fritz', 'ssid', 'wpa', 'wpa2', 'wpa3', 'security key', 'network name', 'speedport', 'passphrase', 'schlüssel'];
    const financeKeywords = ['bank', 'credit', 'card', 'iban', 'swift', 'bic', 'visa', 'mastercard', 'sparkasse', 'deutsche bank', 'commerzbank', 'n26', 'revolut', 'payment', 'account', 'geld', 'billing', 'invoice', 'konto', 'depot'];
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

    // Title suggestions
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

    if (!title) {
        for (const t of texts) {
            const lower = t.toLowerCase();
            if (URL_RE.test(t) || COMMON_TLDS.some(tld => lower.endsWith('.' + tld))) {
                title = t.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
                break;
            }
        }
    }

    if (!title && texts.length > 0) {
        const candidate = texts.find(t => /^[A-Z][a-z]/.test(t) && t.length > 3 && !/\s/.test(t));
        title = candidate ? candidate : 'Document Import';
    }

    // Username & Password suggestions
    if (category === 'wifi') {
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

    if (category === 'health') {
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

    if (!username) {
        for (const t of texts) {
            if (EMAIL_RE.test(t)) {
                username = t;
                break;
            }
        }
    }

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

    // Populate tags
    const stopWords = new Set(['the','and','or','in','on','at','to','a','an','is','it','of','for','with','from','by','your','this','that','with','me','my']);
    for (const t of texts) {
        if (t === title || t === username || t === password) continue;
        if (t.length < 3 || t.length > 15) continue;
        if (/[^a-zA-ZÀ-ÿ]/.test(t)) continue;
        if (stopWords.has(t.toLowerCase())) continue;
        hashtagCandidates.add(t.toLowerCase());
        if (hashtagCandidates.size >= 3) break;
    }

    const categoryFallbacks = {
        health: ['health', 'insurance', 'medical', 'doc', 'personal', 'family', 'card', 'id', 'private', 'records'],
        wifi: ['wifi', 'network', 'router', 'wlan', 'internet', 'connection', 'setup', 'access', 'home', 'credentials'],
        finance: ['finance', 'banking', 'bank', 'credit', 'payment', 'card', 'secure', 'account', 'statement', 'billing'],
        tech: ['tech', 'account', 'login', 'security', 'auth', 'credentials', 'online', 'profile', 'saved', 'passwords'],
        other: ['import', 'vault', 'credentials', 'personal', 'private', 'document', 'scan', 'ocr', 'security', 'file']
    };

    const fallbackList = categoryFallbacks[category] || categoryFallbacks['other'];
    for (const tag of fallbackList) {
        if (hashtagCandidates.size >= 3) break;
        hashtagCandidates.add(tag);
    }

    return {
        title,
        username,
        password,
        hashtags: Array.from(hashtagCandidates).slice(0, 3)
    };
}
