// app.js – Vault Application Controller
import { encryptData, decryptData }   from './crypto.js';
import { initRememberedFile, selectVaultFile, createNewVaultFile, readVaultFile, writeVaultFile, exportToTxt } from './fs.js';
import { setEntries, getEntries, addEntry, updateEntry, deleteEntry, searchEntries, getAllTags, generateExportText } from './store.js';
import { preloadWorker, recognizeImage, getImageDimensions } from './ocr.js';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import Panzoom from '@panzoom/panzoom';

/* ── DOM refs ─────────────────────────────────────── */
const $ = id => document.getElementById(id);

// Screens
const authScreen      = $('auth-screen');
const dashboardScreen = $('dashboard-screen');

// Auth
const authForm         = $('auth-form');
const masterPassword   = $('master-password');
const btnSelectFile    = $('btn-select-file');
const btnCreate        = $('btn-create');
const btnUnlock        = $('btn-unlock');
const selectedFileName = $('selected-file-name');
const authError        = $('auth-error');
const strengthBarWrap  = $('strength-bar-wrap');
const strengthBar      = $('strength-bar');
const strengthLabel    = $('strength-label');

let _createMode = false; // true when user clicked "Create new vault"

// Dashboard
const searchInput  = $('search-input');
const entriesList  = $('entries-list');
const hashtagBar   = $('hashtag-bar');
const btnExport    = $('btn-export');
const btnAddEntry  = $('btn-add-entry');

// Editor sheet
const editorSheet     = $('editor-sheet');
const editorBackdrop  = $('editor-backdrop');
const editorTitle     = $('editor-title');
const btnCloseEditor  = $('btn-close-editor');
const btnSaveEntry    = $('btn-save-entry');
const entryForm       = $('entry-form');
const entryId         = $('entry-id');
const entryDate       = $('entry-date');
const entryTitle      = $('entry-title');
const entryUsername   = $('entry-username');
const entryPassword   = $('entry-password');
const entryTags       = $('entry-tags');
const customFieldsContainer = $('custom-fields-container');
const btnAddCustomField     = $('btn-add-custom-field');

// OCR
const btnOcrCamera       = $('btn-ocr-camera');
const btnOcrUpload       = $('btn-ocr-upload');
const btnDeleteEntry     = $('btn-delete-entry');
const ocrFileInput       = $('ocr-file-input');
const ocrFullscreen      = $('ocr-fullscreen');
const ocrProcessingOvl   = $('ocr-processing-overlay');
const ocrImage           = $('ocr-image');
const ocrWordsContainer  = $('ocr-words-container');
const btnCloseOcr        = $('btn-close-ocr');
const btnOcrDone         = $('btn-ocr-done');
const wordPopup          = $('word-popup');
const wordEditInput      = $('word-edit-input');

let currentPassword = '';
let activeWordEl    = null; // currently highlighted word element

/* ── Screen transitions ───────────────────────────── */
function showScreen(id) {
    [authScreen, dashboardScreen].forEach(s => s.classList.remove('active'));
    $(id).classList.add('active');
}

/* ── Auth ─────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
    const name = await initRememberedFile();
    if (name) {
        selectedFileName.textContent = name;
        btnUnlock.disabled = !masterPassword.value;
    }
});
btnSelectFile.addEventListener('click', async () => {
    const name = await selectVaultFile();
    if (name) {
        selectedFileName.textContent = name;
        btnUnlock.disabled = !masterPassword.value;
        authError.textContent = '';
    }
});

masterPassword.addEventListener('input', () => {
    btnUnlock.disabled = selectedFileName.textContent === 'No vault file selected' || !masterPassword.value;
    if (_createMode) updateStrengthBar(masterPassword.value);
});

function updateStrengthBar(pw) {
    if (!pw) {
        strengthBar.style.width = '0%';
        strengthLabel.textContent = '—';
        strengthBar.style.backgroundColor = '';
        return;
    }
    const result = window.zxcvbn ? window.zxcvbn(pw.slice(0, 100)) : { score: 0 };
    const score  = result.score; // 0-4
    const pct    = [8, 28, 52, 76, 100][score];
    const colors = [
        '#B03A2E', // 0 — danger red-warm
        '#C4621D', // 1 — amber warning
        '#C4A21D', // 2 — yellow
        '#2D7A4F', // 3 — green
        '#2D5A3D', // 4 — forest green
    ];
    const labels = ['Very weak', 'Weak', 'Fair', 'Strong', 'Very strong'];
    strengthBar.style.width = pct + '%';
    strengthBar.style.backgroundColor = colors[score];
    strengthLabel.textContent = labels[score];
    strengthLabel.style.color = colors[score];
}

function setCreateMode(on) {
    _createMode = on;
    if (on) {
        strengthBarWrap.classList.remove('hidden');
        updateStrengthBar(masterPassword.value);
    } else {
        strengthBarWrap.classList.add('hidden');
    }
}

btnCreate.addEventListener('click', async () => {
    setCreateMode(true);
    if (!masterPassword.value) {
        masterPassword.focus();
        authError.textContent = 'Enter a master password first.';
        return;
    }
    const name = await createNewVaultFile();
    if (name) {
        selectedFileName.textContent = name;
        const encrypted = await encryptData([], masterPassword.value);
        await writeVaultFile(encrypted);
        btnUnlock.disabled = false;
        authError.textContent = 'New vault created. Now tap Unlock.';
        authError.style.color = 'var(--c-success)';
    }
});

// Entering unlock mode hides strength bar
btnSelectFile.addEventListener('click', () => setCreateMode(false), { once: false });

authForm.addEventListener('submit', async e => {
    e.preventDefault();
    authError.textContent = '';
    authError.style.color = '';
    currentPassword = masterPassword.value;
    try {
        const raw  = await readVaultFile();
        const data = await decryptData(raw, currentPassword);
        setEntries(data);
        showScreen('dashboard-screen');
        renderDashboard();
        // Pre-warm OCR worker in the background so it's ready instantly
        preloadWorker().catch(() => {});
    } catch (err) {
        authError.textContent = err.message || 'Incorrect password or corrupted file.';
    }
});

/* ── Dashboard ────────────────────────────────────── */
function renderDashboard() {
    renderHashtags();
    renderEntries();
}

function renderHashtags() {
    const tags = getAllTags();
    hashtagBar.innerHTML = '';
    tags.forEach(tag => {
        const chip = document.createElement('button');
        chip.className = 'hashtag-chip';
        chip.textContent = `#${tag}`;
        chip.onclick = () => {
            searchInput.value = `#${tag}`;
            renderEntries();
        };
        hashtagBar.appendChild(chip);
    });
}

function renderEntries() {
    const results = searchEntries(searchInput.value);
    entriesList.innerHTML = '';

    if (!results.length) {
        entriesList.innerHTML = '<p class="empty-state">No entries yet. Tap + New Entry to start.</p>';
        return;
    }

    results.forEach(entry => {
        const card = document.createElement('div');
        card.className = 'entry-card';
        card.onclick = () => openEditor(entry);

        const dateStr = new Date(entry.date).toLocaleDateString(undefined, {
            year: 'numeric', month: 'short', day: 'numeric'
        });
        const tagsHtml = (entry.tags || []).map(t => `<span class="entry-tag">#${t}</span>`).join('');

        card.innerHTML = `
            <div class="entry-row">
                <span class="entry-title">${escHtml(entry.title)}</span>
                <span class="entry-date">${dateStr}</span>
            </div>
            ${entry.username ? `<div class="entry-username">${escHtml(entry.username)}</div>` : ''}
            ${tagsHtml ? `<div class="entry-tags">${tagsHtml}</div>` : ''}
        `;
        entriesList.appendChild(card);
    });
}

function escHtml(str) {
    return (str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

searchInput.addEventListener('input', renderEntries);

btnExport.addEventListener('click', async () => {
    await exportToTxt(generateExportText());
});

/* ── Editor Sheet ─────────────────────────────────── */
function openEditor(entry = null) {
    entryForm.reset();
    customFieldsContainer.innerHTML = '';
    if (entry) {
        editorTitle.textContent = 'Edit Entry';
        entryId.value       = entry.id;
        entryDate.value     = entry.date;
        entryTitle.value    = entry.title;
        entryUsername.value = entry.username || '';
        entryPassword.value = entry.password || '';
        entryTags.value     = (entry.tags || []).join(', ');
        
        if (entry.customFields) {
            entry.customFields.forEach(f => createCustomFieldRow(f.key, f.value));
        }

        btnDeleteEntry.style.display = '';
    } else {
        editorTitle.textContent = 'New Entry';
        entryId.value = entryDate.value = '';
        btnDeleteEntry.style.display = 'none';
    }
    editorSheet.classList.add('active');
}

function closeEditor() { editorSheet.classList.remove('active'); }

btnAddEntry.addEventListener('click', () => openEditor());
btnCloseEditor.addEventListener('click', closeEditor);
editorBackdrop.addEventListener('click', closeEditor);

btnSaveEntry.addEventListener('click', async () => {
    if (!entryTitle.value.trim()) { entryTitle.focus(); return; }

    const tags = entryTags.value
        .split(',').map(t => t.trim().replace(/^#/, '')).filter(Boolean);

    const customFields = [];
    customFieldsContainer.querySelectorAll('.custom-field-row').forEach(row => {
        const key = row.querySelector('.cf-key').value.trim();
        const val = row.querySelector('.cf-val').value.trim();
        if (key || val) customFields.push({ key, value: val });
    });

    const data = {
        id:       entryId.value || undefined,
        date:     entryId.value ? entryDate.value : undefined,
        title:    entryTitle.value.trim(),
        username: entryUsername.value.trim(),
        password: entryPassword.value,
        tags,
        customFields
    };

    if (data.id) updateEntry(data);
    else         addEntry(data);

    try {
        const enc = await encryptData(getEntries(), currentPassword);
        await writeVaultFile(enc);
        renderDashboard();
        closeEditor();
    } catch (err) {
        alert('Failed to save: ' + err.message);
    }
});

/* Delete entry */
btnDeleteEntry.addEventListener('click', async () => {
    const id = entryId.value;
    if (!id) return; // can't delete a new unsaved entry
    if (!confirm('Delete this entry permanently?')) return;
    deleteEntry(id);
    try {
        const enc = await encryptData(getEntries(), currentPassword);
        await writeVaultFile(enc);
        renderDashboard();
        closeEditor();
    } catch (err) {
        alert('Failed to delete: ' + err.message);
    }
});

/* Custom Fields */
btnAddCustomField.addEventListener('click', () => createCustomFieldRow());

function createCustomFieldRow(key = '', value = '') {
    const row = document.createElement('div');
    row.className = 'custom-field-row';
    row.innerHTML = `
        <div class="field-pill">
            <input type="text" class="cf-key" placeholder="Key (e.g. PIN)" value="${escHtml(key)}">
        </div>
        <div class="field-pill">
            <input type="text" class="cf-val" placeholder="Value" value="${escHtml(value)}">
        </div>
        <button type="button" class="btn-remove-field">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
    `;
    row.querySelector('.btn-remove-field').addEventListener('click', () => row.remove());
    customFieldsContainer.appendChild(row);
}

/* Password toggle */
document.querySelectorAll('.btn-toggle-password').forEach(btn => {
    btn.addEventListener('click', () => {
        const isPassword = entryPassword.type === 'password';
        entryPassword.type = isPassword ? 'text' : 'password';
        btn.querySelector('.eye-show').style.display = isPassword ? 'none' : '';
        btn.querySelector('.eye-hide').style.display = isPassword ? ''     : 'none';
    });
});

/* ── OCR – Trigger (two separate buttons) ──────────── */
btnOcrCamera.addEventListener('click', async () => {
    try {
        const image = await Camera.getPhoto({
            quality: 90,
            allowEditing: false,
            resultType: CameraResultType.Uri,
            source: CameraSource.Camera
        });
        
        // Convert to File object for the OCR flow
        const response = await fetch(image.webPath);
        const blob = await response.blob();
        const file = new File([blob], "camera.jpg", { type: "image/jpeg" });
        await startOcrFlow(file);
    } catch (e) {
        console.error("Native Camera error:", e);
    }
});

btnOcrUpload.addEventListener('click', () => {
    // Remove capture so it opens file picker
    ocrFileInput.removeAttribute('capture');
    ocrFileInput.click();
});

ocrFileInput.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await startOcrFlow(file);
});

async function startOcrFlow(file) {
    // Show fullscreen first, then process
    ocrFullscreen.classList.remove('hidden');
    ocrProcessingOvl.classList.remove('hidden');
    ocrWordsContainer.innerHTML = '';
    wordPopup.classList.add('hidden');
    
    // Cleanup old Panzoom instance if exists
    if (window._pz) {
        window._pz.destroy();
        window._pz = null;
    }
    
    // Reset transform on container
    ocrWordsContainer.style.transform = '';

    try {
        // Recognize text (returns words with coordinates in original image space)
        const words = await recognizeImage(file);

        // Display original (un-binarized) image in full-screen for a nice look
        const imgUrl = URL.createObjectURL(file);
        await new Promise(resolve => {
            ocrImage.onload = resolve;
            ocrImage.src = imgUrl;
        });

        ocrProcessingOvl.classList.add('hidden');
        renderWordHighlights(words);
        
        // Initialize Panzoom on the entire layer containing the image and words
        const layer = document.getElementById('ocr-word-layer');
        window._pz = Panzoom(layer, {
            maxScale: 5,
            minScale: 1,
            contain: 'outside'
        });
        
        // Enable mouse wheel zooming
        layer.parentElement.addEventListener('wheel', window._pz.zoomWithWheel);

    } catch (err) {
        ocrProcessingOvl.classList.add('hidden');
        alert('OCR failed: ' + err.message);
        closeOcr();
    }
}

/* ── OCR – Word Highlights ────────────────────────── */
function renderWordHighlights(words) {
    ocrWordsContainer.innerHTML = '';

    // We need to position word highlights precisely on top of the displayed image.
    // The image is rendered with object-fit:contain inside the flex layer.
    // We compute the rendered rect of the image and scale accordingly.
    const imgRect  = ocrImage.getBoundingClientRect();
    const layerRect = ocrImage.parentElement.getBoundingClientRect();
    const { w: natW, h: natH } = getImageDimensions();

    const scaleX = imgRect.width  / natW;
    const scaleY = imgRect.height / natH;

    // Offset of image inside the layer
    const offX = imgRect.left - layerRect.left;
    const offY = imgRect.top  - layerRect.top;

    words.forEach(word => {
        const el = document.createElement('div');
        el.className   = 'ocr-word-hit';
        el.textContent = ''; // No text label — just translucent highlight
        el.style.left   = `${offX + word.x * scaleX}px`;
        el.style.top    = `${offY + word.y * scaleY}px`;
        el.style.width  = `${word.w * scaleX}px`;
        el.style.height = `${word.h * scaleY}px`;
        el.dataset.word = word.text;
        el.dataset.ox = word.x;
        el.dataset.oy = word.y;
        el.dataset.ow = word.w;
        el.dataset.oh = word.h;

        el.addEventListener('click', e => {
            e.stopPropagation();
            selectWord(el, word.text);
        });

        ocrWordsContainer.appendChild(el);
    });
}

function selectWord(el, text) {
    // Deactivate previous
    if (activeWordEl) activeWordEl.classList.remove('active');
    el.classList.add('active');
    activeWordEl = el;

    wordEditInput.value = text;

    // Position popup near the word but keep it on screen
    const elRect  = el.getBoundingClientRect();
    const pw = 280, ph = 130; // approx popup size
    let left = elRect.left;
    let top  = elRect.bottom + 8;

    if (left + pw > window.innerWidth  - 12) left = window.innerWidth  - pw - 12;
    if (top  + ph > window.innerHeight - 12) top  = elRect.top - ph - 8;

    wordPopup.style.left = `${Math.max(12, left)}px`;
    wordPopup.style.top  = `${Math.max(12, top)}px`;
    wordPopup.classList.remove('hidden');
    // Don't focus the input — keep the keyboard hidden until user taps the text
}

// Dismiss popup on background tap
document.addEventListener('click', e => {
    if (!wordPopup.contains(e.target) && !e.target.classList.contains('ocr-word-hit')) {
        wordPopup.classList.add('hidden');
        if (activeWordEl) { activeWordEl.classList.remove('active'); activeWordEl = null; }
    }
});

/* ── OCR – Word Assignment ────────────────────────── */
document.querySelectorAll('.word-action-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const field = btn.dataset.field;
        const value = wordEditInput.value.trim();
        if (!value) return;

        switch (field) {
            case 'title':
                entryTitle.value = entryTitle.value
                    ? entryTitle.value + ' ' + value
                    : value;
                break;
            case 'username':
                entryUsername.value = value;
                break;
            case 'password':
                entryPassword.value = value;
                break;
            case 'tag':
                entryTags.value = entryTags.value
                    ? entryTags.value + ', ' + value
                    : value;
                break;
        }

        // Flash confirmation
        flash(btn);

        wordPopup.classList.add('hidden');
        if (activeWordEl) { activeWordEl.classList.remove('active'); activeWordEl = null; }
        // Dismiss keyboard
        if (document.activeElement) document.activeElement.blur();
    });
});

function flash(el) {
    el.style.background = 'var(--c-accent)';
    el.style.color = '#fff';
    setTimeout(() => { el.style.background = ''; el.style.color = ''; }, 400);
}

/* ── OCR – Close ──────────────────────────────────── */
function closeOcr() {
    ocrFullscreen.classList.add('hidden');
    wordPopup.classList.add('hidden');
    if (activeWordEl) { activeWordEl.classList.remove('active'); activeWordEl = null; }
    URL.revokeObjectURL(ocrImage.src);
}

btnCloseOcr.addEventListener('click', closeOcr);
btnOcrDone.addEventListener('click', closeOcr);

// Re-render highlights on resize (image layout changes)
window.addEventListener('resize', () => {
    const hits = [...ocrWordsContainer.querySelectorAll('.ocr-word-hit')];
    if (!hits.length) return;
    // Recompute positions using stored original coordinates
    const words = hits.map(el => ({
        text: el.dataset.word,
        x: parseFloat(el.dataset.ox),
        y: parseFloat(el.dataset.oy),
        w: parseFloat(el.dataset.ow),
        h: parseFloat(el.dataset.oh),
    }));
    renderWordHighlights(words);
});
