const STORAGE_KEY = 'notes:items';
const SEED_URL = './data/seed.json';

let memoryNotes = [];
let hasFetchedSeed = false;

function readStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveNotes(notes) {
  memoryNotes = notes;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore when localStorage is blocked or full
  }
}

export async function loadNotes() {
  const stored = readStorage();
  if (stored && stored.length > 0) {
    memoryNotes = stored;
    return stored;
  }

  if (stored && stored.length === 0 && hasFetchedSeed) {
    return [];
  }

  if (!hasFetchedSeed) {
    hasFetchedSeed = true;
    try {
      const res = await fetch(SEED_URL);
      if (res.ok) {
        const seed = await res.json();
        const notes = Array.isArray(seed) ? seed : [];
        saveNotes(notes);
        return notes;
      }
    } catch {
      // Ignore fetch failure and return fallback
    }
  }

  return stored ?? memoryNotes;
}

export function createNote() {
  const now = Date.now();
  const id = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `note-${now}-${Math.random().toString(36).slice(2, 8)}`;

  const note = {
    id,
    title: '',
    body: '',
    tags: [],
    colour: '#ffffff',
    pinned: false,
    archived: false,
    trashedAt: null,
    createdAt: now,
    updatedAt: now
  };

  const notes = readStorage() ?? memoryNotes;
  const next = [note, ...notes];
  saveNotes(next);
  return note;
}

export function updateNote(id, patch) {
  const notes = readStorage() ?? memoryNotes;
  let updated = null;
  const next = notes.map((note) => {
    if (note.id !== id) return note;
    updated = { ...note, ...patch, updatedAt: Date.now() };
    return updated;
  });
  if (updated) saveNotes(next);
  return updated;
}

export function trashNote(id) {
  return updateNote(id, { trashedAt: Date.now(), pinned: false });
}

export function restoreNote(id) {
  return updateNote(id, { trashedAt: null });
}

export function deleteForever(id) {
  const notes = readStorage() ?? memoryNotes;
  const next = notes.filter((note) => note.id !== id);
  saveNotes(next);
  return next;
}

export function emptyTrash() {
  const notes = readStorage() ?? memoryNotes;
  const next = notes.filter((note) => note.trashedAt === null);
  saveNotes(next);
  return next;
}
