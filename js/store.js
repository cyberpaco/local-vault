// store.js - In-memory state management

let entries = [];
// Entry schema:
// {
//   id: "uuid-string",
//   date: "YYYY-MM-DDTHH:mm:ss.sssZ",
//   title: "Website / Title",
//   username: "User",
//   password: "Password",
//   tags: ["finance", "personal"],
//   customFields: [{ key: "URL", value: "https..." }]
// }

export function setEntries(newEntries) {
    entries = newEntries || [];
}

export function getEntries() {
    return entries;
}

export function addEntry(entry) {
    if (!entry.id) {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
            entry.id = crypto.randomUUID();
        } else {
            // Fallback UUID v4 generator
            entry.id = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
                var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
                return v.toString(16);
            });
        }
    }
    if (!entry.date) {
        entry.date = new Date().toISOString();
    }
    entries.push(entry);
}

export function updateEntry(updatedEntry) {
    const index = entries.findIndex(e => e.id === updatedEntry.id);
    if (index !== -1) {
        entries[index] = updatedEntry;
    }
}

export function deleteEntry(id) {
    entries = entries.filter(e => e.id !== id);
}

export function getAllTags() {
    const tags = new Set();
    entries.forEach(entry => {
        if (entry.tags && Array.isArray(entry.tags)) {
            entry.tags.forEach(tag => tags.add(tag.toLowerCase()));
        }
    });
    return Array.from(tags).sort();
}

export function searchEntries(query) {
    if (!query || query.trim() === '') {
        // Return sorted by date (newest first)
        return [...entries].sort((a, b) => new Date(b.date) - new Date(a.date));
    }

    const lowerQuery = query.toLowerCase();
    
    // Check if query is a hashtag search
    if (lowerQuery.startsWith('#')) {
        const tagSearch = lowerQuery.slice(1).trim();
        return entries.filter(entry => 
            entry.tags && entry.tags.some(tag => tag.toLowerCase().includes(tagSearch))
        ).sort((a, b) => new Date(b.date) - new Date(a.date));
    }

    return entries.filter(entry => {
        return (entry.title && entry.title.toLowerCase().includes(lowerQuery)) ||
               (entry.username && entry.username.toLowerCase().includes(lowerQuery)) ||
               (entry.tags && entry.tags.some(tag => tag.toLowerCase().includes(lowerQuery)));
    }).sort((a, b) => new Date(b.date) - new Date(a.date));
}

export function generateExportText() {
    let text = "SECURE VAULT BACKUP\n";
    text += "Exported on: " + new Date().toLocaleString() + "\n";
    text += "=================================================\n\n";

    const sorted = [...entries].sort((a, b) => new Date(b.date) - new Date(a.date));

    sorted.forEach(entry => {
        text += `Title: ${entry.title || 'N/A'}\n`;
        text += `Username/Email: ${entry.username || 'N/A'}\n`;
        text += `Password: ${entry.password || 'N/A'}\n`;
        if (entry.customFields && entry.customFields.length > 0) {
            entry.customFields.forEach(f => {
                text += `${f.key}: ${f.value}\n`;
            });
        }
        text += `Tags: ${entry.tags ? entry.tags.join(', ') : 'N/A'}\n`;
        text += `Date: ${new Date(entry.date).toLocaleString()}\n`;
        text += `ID: ${entry.id}\n`;
        text += "-------------------------------------------------\n";
    });

    return text;
}
