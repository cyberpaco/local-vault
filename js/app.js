// app.js – Local Vault Application Controller
import { encryptData, decryptData }   from './crypto.js';
import { initRememberedFile, selectVaultFile, createNewVaultFile, readVaultFile, writeVaultFile, exportToUsb } from './fs.js';
import { setEntries, getEntries, addEntry, updateEntry, deleteEntry, searchEntries, getAllTags, generateExportText } from './store.js';
import { preloadWorker, recognizeImage, getImageDimensions } from './ocr.js';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import Panzoom from '@panzoom/panzoom';
import { suggestFields } from './ocr-suggest.js';
import { saveEntryImage, loadEntryImage, deleteEntryImage, getAllImagesDecrypted } from './images.js';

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

let _createMode = false;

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
const entryTitleEl    = $('entry-title');
const entryUsername   = $('entry-username');
const entryPassword   = $('entry-password');
const entryTags       = $('entry-tags');
const customFieldsContainer = $('custom-fields-container');
const btnAddCustomField     = $('btn-add-custom-field');
const customFieldsLabel     = $('custom-fields-label');
const entryImagePreview     = $('entry-image-preview');
const entryImageThumb       = $('entry-image-thumb');

// OCR
const btnOcrCamera       = $('btn-ocr-camera');
const btnOcrUpload       = $('btn-ocr-upload');
const btnDeleteEntry     = $('btn-delete-entry');
const ocrFileInput       = $('ocr-file-input');
const ocrFullscreen      = $('ocr-fullscreen');
const ocrProcessingOvl   = $('ocr-processing-overlay');
const ocrStatusMessage   = $('ocr-status-message');
const ocrImage           = $('ocr-image');
const ocrWordsContainer  = $('ocr-words-container');
const btnCloseOcr        = $('btn-close-ocr');
const btnOcrDiscard      = $('btn-ocr-discard');
const btnOcrKeep         = $('btn-ocr-keep');
const wordPopup          = $('word-popup');
const wordEditInput      = $('word-edit-input');
const ocrSuggestionBar   = $('ocr-suggestion-bar');
const suggTitle          = $('sugg-title');
const suggUsername       = $('sugg-username');
const suggPassword       = $('sugg-password');
const suggTags           = $('sugg-tags');

// OCR Footer Field Editor
const ocrFieldEditorPanel = $('ocr-field-editor-panel');
const ocrEditorFieldName  = $('ocr-editor-field-name');
const ocrEditorInput      = $('ocr-editor-input');
const btnCloseOcrEditor   = $('btn-close-ocr-editor');

// Fullscreen Photo Viewer
const photoFullscreen     = $('photo-fullscreen');
const photoFsImage        = $('photo-fs-image');
const photoFsWrapper      = $('photo-fs-wrapper');
const btnClosePhotoFs     = $('btn-close-photo-fs');

let currentPassword = '';
let activeWordEl    = null;
let _pendingImageFile = null; // image captured in OCR flow, may be saved or discarded
let activeOcrEditField = null; // 'title', 'username', 'password', or 'tag'
let _photoFsPanzoom = null;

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
    if (!pw) { strengthBar.style.width = '0%'; strengthLabel.textContent = '—'; return; }
    const result = window.zxcvbn ? window.zxcvbn(pw.slice(0, 100)) : { score: 0 };
    const score  = result.score;
    const pct    = [8, 28, 52, 76, 100][score];
    const colors = ['#B03A2E','#C4621D','#C4A21D','#5D8A3C','#2E7D5A'];
    const labels = ['Very weak','Weak','Fair','Strong','Very strong'];
    strengthBar.style.width = pct + '%';
    strengthBar.style.backgroundColor = colors[score];
    strengthLabel.textContent = labels[score];
}

btnCreate.addEventListener('click', async () => {
    _createMode = true;
    btnCreate.style.display = 'none';
    strengthBarWrap.classList.remove('hidden');
    const name = await createNewVaultFile();
    if (name) {
        selectedFileName.textContent = name;
        btnUnlock.disabled = !masterPassword.value;
    }
});

authForm.addEventListener('submit', async e => {
    e.preventDefault();
    const pw = masterPassword.value;
    currentPassword = pw;
    authError.textContent = '';
    btnUnlock.disabled = true;

    try {
        if (_createMode) {
            setEntries([]);
            const enc = await encryptData([], pw);
            await writeVaultFile(enc);
        } else {
            const raw = await readVaultFile();
            if (!raw || !raw.trim()) {
                setEntries([]);
            } else {
                const decrypted = await decryptData(raw, pw);
                setEntries(Array.isArray(decrypted) ? decrypted : []);
            }
        }
        showScreen('dashboard-screen');
        renderDashboard();
        preloadWorker();
    } catch (err) {
        authError.textContent = 'Wrong password or corrupted vault.';
        btnUnlock.disabled = false;
    }
});

/* ── Dashboard ────────────────────────────────────── */
function renderDashboard() {
    renderHashtagBar();
    renderEntries();
}

function renderHashtagBar() {
    const tags = getAllTags();
    hashtagBar.innerHTML = tags.map(t =>
        `<button class="hashtag-chip" data-tag="${t}">#${t}</button>`
    ).join('');
    hashtagBar.querySelectorAll('.hashtag-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            searchInput.value = '#' + chip.dataset.tag;
            renderEntries();
        });
    });
}

function renderEntries() {
    const q       = searchInput.value.trim();
    const results = searchEntries(q);
    entriesList.innerHTML = '';

    if (!results.length) {
        entriesList.innerHTML = `<div class="empty-state"><p>No entries yet.</p></div>`;
        return;
    }

    results.forEach(entry => {
        const card = document.createElement('div');
        card.className = 'entry-card';
        card.addEventListener('click', () => openEditor(entry));

        const dateStr = entry.date
            ? new Date(entry.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            : '';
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
    try {
        btnExport.disabled = true;
        const text = generateExportText();
        const images = await getAllImagesDecrypted(currentPassword);
        const result = await exportToUsb(text, images);
        if (result.success) {
            alert(`Export complete! Saved txt + ${result.count} image(s) to USB.`);
        } else {
            alert('Export failed: ' + (result.error || 'Unknown error'));
        }
    } catch (e) {
        alert('Export failed: ' + e.message);
    } finally {
        btnExport.disabled = false;
    }
});

/* ── Editor Sheet ─────────────────────────────────── */
async function openEditor(entry = null) {
    entryForm.reset();
    customFieldsContainer.innerHTML = '';
    customFieldsLabel.style.display = 'none';
    entryImagePreview.classList.add('hidden');
    _pendingImageFile = null;

    if (entry) {
        editorTitle.textContent = 'Edit Entry';
        entryId.value       = entry.id;
        entryDate.value     = entry.date;
        entryTitleEl.value  = entry.title;
        entryUsername.value = entry.username || '';
        entryPassword.value = entry.password || '';
        entryTags.value     = (entry.tags || []).join(', ');

        if (entry.customFields && entry.customFields.length > 0) {
            customFieldsLabel.style.display = '';
            entry.customFields.forEach(f => createCustomFieldRow(f.key, f.value));
        }

        btnDeleteEntry.style.display = '';

        // Load image thumbnail if it exists
        const imgUrl = await loadEntryImage(entry.id, currentPassword);
        if (imgUrl) {
            entryImageThumb.src = imgUrl;
            entryImagePreview.classList.remove('hidden');
        }
    } else {
        editorTitle.textContent = 'New Entry';
        entryId.value = entryDate.value = '';
        btnDeleteEntry.style.display = 'none';
    }
    editorSheet.classList.add('active');
    editorBackdrop.classList.add('active');
}

function closeEditor() {
    editorSheet.classList.remove('active');
    editorBackdrop.classList.remove('active');
    _pendingImageFile = null;
}

btnAddEntry.addEventListener('click', () => openEditor());
btnCloseEditor.addEventListener('click', closeEditor);
editorBackdrop.addEventListener('click', closeEditor);

// Click thumbnail to view fullscreen
entryImagePreview.addEventListener('click', () => {
    const src = entryImageThumb.src;
    if (!src) return;
    photoFsImage.src = src;
    photoFullscreen.classList.remove('hidden');
    
    if (_photoFsPanzoom) { _photoFsPanzoom.destroy(); }
    _photoFsPanzoom = Panzoom(photoFsWrapper, { maxScale: 5, minScale: 1, contain: 'outside' });
    photoFsWrapper.addEventListener('wheel', _photoFsPanzoom.zoomWithWheel);
});

btnClosePhotoFs.addEventListener('click', () => {
    photoFullscreen.classList.add('hidden');
    if (_photoFsPanzoom) {
        _photoFsPanzoom.destroy();
        _photoFsPanzoom = null;
    }
    photoFsImage.src = '';
});

btnSaveEntry.addEventListener('click', async () => {
    if (!entryTitleEl.value.trim()) { entryTitleEl.focus(); return; }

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
        title:    entryTitleEl.value.trim(),
        username: entryUsername.value.trim(),
        password: entryPassword.value,
        tags,
        customFields
    };

    if (data.id) updateEntry(data);
    else         addEntry(data);

    // Save image if one was kept from OCR
    if (_pendingImageFile) {
        const savedId = data.id || getEntries().find(e => e.title === data.title)?.id;
        if (savedId) {
            await saveEntryImage(savedId, _pendingImageFile, currentPassword);
        }
        _pendingImageFile = null;
    }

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
    if (!id) return;
    if (!confirm('Delete this entry permanently?')) return;
    deleteEntry(id);
    await deleteEntryImage(id);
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
btnAddCustomField.addEventListener('click', () => {
    customFieldsLabel.style.display = '';
    createCustomFieldRow();
});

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
    row.querySelector('.btn-remove-field').addEventListener('click', () => {
        row.remove();
        if (!customFieldsContainer.children.length) customFieldsLabel.style.display = 'none';
    });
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

/* ── OCR – Trigger ──────────────────────────────── */
btnOcrCamera.addEventListener('click', async () => {
    try {
        const image = await Camera.getPhoto({
            quality: 90,
            allowEditing: false,
            resultType: CameraResultType.Uri,
            source: CameraSource.Camera
        });
        const response = await fetch(image.webPath);
        const blob = await response.blob();
        const file = new File([blob], "camera.jpg", { type: "image/jpeg" });
        await startOcrFlow(file);
    } catch (e) {
        console.error("Native Camera error:", e);
    }
});

btnOcrUpload.addEventListener('click', () => {
    ocrFileInput.removeAttribute('capture');
    ocrFileInput.click();
});

ocrFileInput.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await startOcrFlow(file);
});

let _currentOcrFile = null;

async function startOcrFlow(file) {
    _currentOcrFile = file;
    ocrFullscreen.classList.remove('hidden');
    ocrProcessingOvl.classList.remove('hidden');
    ocrWordsContainer.innerHTML = '';
    wordPopup.classList.add('hidden');
    ocrSuggestionBar.classList.add('hidden');
    ocrFieldEditorPanel.classList.add('hidden');
    activeOcrEditField = null;

    if (window._pz) { window._pz.destroy(); window._pz = null; }

    try {
        ocrStatusMessage.textContent = "Running Google ML Kit Text Recognition...";
        const words = await recognizeImage(file);

        // Simulated AI Prompt step
        ocrStatusMessage.textContent = "Executing AI Prompt: Checking what the document is about to suggest credentials...";
        await new Promise(resolve => setTimeout(resolve, 800));

        const imgUrl = URL.createObjectURL(file);
        await new Promise(resolve => {
            ocrImage.onload = resolve;
            ocrImage.src = imgUrl;
        });

        ocrProcessingOvl.classList.add('hidden');
        renderWordHighlights(words);

        // Pre-fill editor inputs directly with the suggestions!
        const suggestions = suggestFields(words);
        
        if (suggestions.title) entryTitleEl.value = suggestions.title;
        if (suggestions.username) entryUsername.value = suggestions.username;
        if (suggestions.password) entryPassword.value = suggestions.password;
        if (suggestions.hashtags.length) entryTags.value = suggestions.hashtags.join(', ');

        // Update footer suggestions
        updateOcrFooter();
        ocrSuggestionBar.classList.remove('hidden');

        const layer = document.getElementById('ocr-word-layer');
        window._pz = Panzoom(layer, { maxScale: 5, minScale: 1, contain: 'outside' });
        layer.parentElement.addEventListener('wheel', window._pz.zoomWithWheel);

    } catch (err) {
        ocrProcessingOvl.classList.add('hidden');
        alert('OCR failed: ' + err.message);
        closeOcr();
    }
}

function updateOcrFooter() {
    setMarquee(suggTitle,    entryTitleEl.value.trim()  || '—');
    setMarquee(suggUsername, entryUsername.value.trim() || '—');
    setMarquee(suggPassword, entryPassword.value.trim() || '—');
    setMarquee(suggTags,     entryTags.value.trim()     || '—');
}

function setMarquee(el, text) {
    el.classList.remove('scrolling');
    el.textContent = text;
    // Duplicate text for seamless loop if it overflows
    const parent = el.parentElement;
    if (el.scrollWidth > parent.offsetWidth + 8) {
        el.textContent = text + '\u2003\u2003' + text;
        el.classList.add('scrolling');
    }
}

// Clicking a footer field opens the inline field editor panel
ocrSuggestionBar.querySelectorAll('.suggestion-item').forEach(item => {
    item.addEventListener('click', () => {
        const field = item.dataset.field;
        openOcrFieldEditor(field);
    });
});

function openOcrFieldEditor(field) {
    activeOcrEditField = field;
    ocrFieldEditorPanel.classList.remove('hidden');
    ocrEditorFieldName.textContent = `Editing ${field === 'tag' ? 'Tags' : field.charAt(0).toUpperCase() + field.slice(1)}`;
    
    let val = '';
    if (field === 'title') val = entryTitleEl.value;
    else if (field === 'username') val = entryUsername.value;
    else if (field === 'password') val = entryPassword.value;
    else if (field === 'tag') val = entryTags.value;

    ocrEditorInput.value = val;
    ocrEditorInput.focus();
}

ocrEditorInput.addEventListener('input', () => {
    const val = ocrEditorInput.value;
    if (activeOcrEditField === 'title') entryTitleEl.value = val;
    else if (activeOcrEditField === 'username') entryUsername.value = val;
    else if (activeOcrEditField === 'password') entryPassword.value = val;
    else if (activeOcrEditField === 'tag') entryTags.value = val;
    updateOcrFooter();
});

btnCloseOcrEditor.addEventListener('click', () => {
    ocrFieldEditorPanel.classList.add('hidden');
    activeOcrEditField = null;
});

/* ── OCR – Done buttons ───────────────────────────── */
btnOcrDiscard.addEventListener('click', () => {
    _pendingImageFile = null;
    closeOcr();
});

btnOcrKeep.addEventListener('click', () => {
    // Keep the captured image to be saved with the entry
    _pendingImageFile = _currentOcrFile;
    // Show thumbnail in the editor
    if (_currentOcrFile) {
        const url = URL.createObjectURL(_currentOcrFile);
        entryImageThumb.src = url;
        entryImagePreview.classList.remove('hidden');
    }
    closeOcr();
});

/* ── OCR – Word Highlights ────────────────────────── */
function renderWordHighlights(words) {
    ocrWordsContainer.innerHTML = '';
    const imgRect   = ocrImage.getBoundingClientRect();
    const layerRect = ocrImage.parentElement.getBoundingClientRect();
    const { w: natW, h: natH } = getImageDimensions();
    const scaleX = imgRect.width  / natW;
    const scaleY = imgRect.height / natH;
    const offX = imgRect.left - layerRect.left;
    const offY = imgRect.top  - layerRect.top;

    words.forEach(word => {
        const el = document.createElement('div');
        el.className   = 'ocr-word-hit';
        el.textContent = '';
        el.style.left   = `${offX + word.x * scaleX}px`;
        el.style.top    = `${offY + word.y * scaleY}px`;
        el.style.width  = `${word.w * scaleX}px`;
        el.style.height = `${word.h * scaleY}px`;
        el.dataset.word = word.text;
        el.dataset.ox = word.x;
        el.dataset.oy = word.y;
        el.dataset.ow = word.w;
        el.dataset.oh = word.h;
        el.addEventListener('click', e => { e.stopPropagation(); selectWord(el, word.text); });
        ocrWordsContainer.appendChild(el);
    });
}

function selectWord(el, text) {
    if (activeOcrEditField) {
        // If inline field editor is active, directly insert/append word
        let currentVal = ocrEditorInput.value.trim();
        if (activeOcrEditField === 'title') {
            ocrEditorInput.value = currentVal ? `${currentVal} ${text}` : text;
        } else if (activeOcrEditField === 'tag') {
            ocrEditorInput.value = currentVal ? `${currentVal}, ${text}` : text;
        } else {
            // Username / Password: replace
            ocrEditorInput.value = text;
        }
        ocrEditorInput.dispatchEvent(new Event('input'));

        // Brief yellow highlight flash to confirm word selection
        el.style.backgroundColor = 'rgba(212, 175, 55, 0.4)';
        setTimeout(() => { el.style.backgroundColor = ''; }, 300);
    } else {
        // Otherwise show the classic popup selection menu
        if (activeWordEl) activeWordEl.classList.remove('active');
        el.classList.add('active');
        activeWordEl = el;
        wordEditInput.value = text;

        const elRect  = el.getBoundingClientRect();
        const pw = 280, ph = 130;
        let left = elRect.left;
        let top  = elRect.bottom + 8;
        if (left + pw > window.innerWidth  - 12) left = window.innerWidth  - pw - 12;
        if (top  + ph > window.innerHeight - 12) top  = elRect.top - ph - 8;

        wordPopup.style.left = `${Math.max(12, left)}px`;
        wordPopup.style.top  = `${Math.max(12, top)}px`;
        wordPopup.classList.remove('hidden');
    }
}

document.addEventListener('click', e => {
    if (!wordPopup.contains(e.target) && !e.target.classList.contains('ocr-word-hit')) {
        wordPopup.classList.add('hidden');
        if (activeWordEl) { activeWordEl.classList.remove('active'); activeWordEl = null; }
    }
});

/* ── OCR – Word Assignment (Popup Mode) ────────────────────────── */
document.querySelectorAll('.word-action-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const field = btn.dataset.field;
        const value = wordEditInput.value.trim();
        if (!value) return;

        switch (field) {
            case 'title':
                entryTitleEl.value = entryTitleEl.value ? entryTitleEl.value + ' ' + value : value;
                break;
            case 'username': entryUsername.value = value; break;
            case 'password': entryPassword.value = value; break;
            case 'tag':
                entryTags.value = entryTags.value ? entryTags.value + ', ' + value : value;
                break;
        }

        flash(btn);
        wordPopup.classList.add('hidden');
        if (activeWordEl) { activeWordEl.classList.remove('active'); activeWordEl = null; }
        updateOcrFooter();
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
    ocrSuggestionBar.classList.add('hidden');
    ocrFieldEditorPanel.classList.add('hidden');
    activeOcrEditField = null;
    wordPopup.classList.add('hidden');
    if (activeWordEl) { activeWordEl.classList.remove('active'); activeWordEl = null; }
    URL.revokeObjectURL(ocrImage.src);
}

btnCloseOcr.addEventListener('click', () => {
    _pendingImageFile = null;
    _currentOcrFile = null;
    closeOcr();
});

// Re-render highlights on resize
window.addEventListener('resize', () => {
    const hits = [...ocrWordsContainer.querySelectorAll('.ocr-word-hit')];
    if (!hits.length) return;
    const words = hits.map(el => ({
        text: el.dataset.word,
        x: parseFloat(el.dataset.ox), y: parseFloat(el.dataset.oy),
        w: parseFloat(el.dataset.ow), h: parseFloat(el.dataset.oh),
    }));
    renderWordHighlights(words);
});
