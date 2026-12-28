import {
  createNote,
  deleteForever,
  emptyTrash,
  hasSaveError,
  loadNotes,
  restoreNote,
  trashNote,
  updateNote
} from './storage.js';
import {
  autoGrowTextarea,
  debounce,
  escapeRegExp,
  formatSavedStatus,
  renderColourPicker,
  renderEditorTags,
  renderNotesGrid,
  renderTagFilters,
  resolveColourPreset
} from './ui.js';

const state = {
  notes: [],
  view: 'all',
  selectedTags: [],
  tagMatchMode: 'or',
  search: '',
  sort: 'updated-desc',
  editingId: null,
  lastSavedAt: null
};

let statusTimer = null;

const els = {
  sidebarToggle: document.getElementById('sidebar-toggle'),
  sidebar: document.getElementById('app-sidebar'),
  navItems: document.querySelectorAll('.nav-item'),
  tagFilterList: document.getElementById('tag-filter-list'),
  searchInput: document.getElementById('search-input'),
  sortSelect: document.getElementById('sort-select'),
  newNoteBtn: document.getElementById('new-note-btn'),
  mainContent: document.getElementById('main-content'),
  appStatus: document.getElementById('app-status'),
  pinnedSection: document.getElementById('pinned-section'),
  pinnedGrid: document.getElementById('pinned-grid'),
  othersSection: document.getElementById('others-section'),
  othersGrid: document.getElementById('others-grid'),
  emptyState: document.getElementById('empty-state'),
  editorBackdrop: document.getElementById('editor-backdrop'),
  editorModal: document.getElementById('editor-modal'),
  editorTitle: document.getElementById('editor-title'),
  editorBody: document.getElementById('editor-body'),
  editorTagChips: document.getElementById('editor-tag-chips'),
  editorTagInput: document.getElementById('editor-tag-input'),
  editorColoursContainer: document.querySelector('.editor-colours'),
  editorPinBtn: document.getElementById('editor-pin-btn'),
  editorArchiveBtn: document.getElementById('editor-archive-btn'),
  editorDeleteBtn: document.getElementById('editor-delete-btn'),
  editorCloseBtn: document.getElementById('editor-close-btn'),
  editorSavedStatus: document.getElementById('editor-saved-status')
};

function getVisibleNotes() {
  const query = state.search.trim();
  const queryRegex = query ? new RegExp(escapeRegExp(query), 'i') : null;

  const filtered = state.notes.filter((note) => {
    const isTrashed = note.trashedAt != null;
    if (state.view === 'trash' && !isTrashed) return false;
    if (state.view !== 'trash' && isTrashed) return false;
    if (state.view === 'archived' && !note.archived) return false;
    if (state.view === 'all' && note.archived) return false;
    if (state.view === 'pinned' && (!note.pinned || note.archived)) return false;

    if (state.selectedTags.length > 0) {
      const noteTags = note.tags || [];
      const matches = state.tagMatchMode === 'and'
        ? state.selectedTags.every((tag) => noteTags.includes(tag))
        : state.selectedTags.some((tag) => noteTags.includes(tag));
      if (!matches) return false;
    }

    if (queryRegex) {
      const haystack = `${note.title}\n${note.body}`;
      if (!queryRegex.test(haystack)) return false;
    }

    return true;
  });

  return filtered.sort((a, b) => {
    if (state.sort === 'title-asc') {
      return (a.title || '').localeCompare(b.title || '');
    }
    if (state.sort === 'created-desc') {
      return new Date(b.createdAt) - new Date(a.createdAt);
    }
    return new Date(b.updatedAt) - new Date(a.updatedAt);
  });
}

function getAllTags() {
  const tagSet = new Set();
  for (const note of state.notes) {
    if (note.trashedAt != null) continue;
    for (const tag of note.tags || []) {
      tagSet.add(tag);
    }
  }
  return Array.from(tagSet).sort((a, b) => a.localeCompare(b));
}

function render() {
  const allTags = getAllTags();
  state.selectedTags = state.selectedTags.filter((tag) => allTags.includes(tag));

  renderTagFilters(els.tagFilterList, allTags, state.selectedTags, state.tagMatchMode);
  renderNotesGrid(
    {
      pinnedSection: els.pinnedSection,
      pinnedGrid: els.pinnedGrid,
      othersSection: els.othersSection,
      othersGrid: els.othersGrid,
      emptyState: els.emptyState
    },
    getVisibleNotes(),
    {
      view: state.view,
      hasFilter: Boolean(state.selectedTags.length > 0 || state.search.trim()),
      query: state.search
    }
  );
}

function getEditingNote() {
  return state.notes.find((note) => note.id === state.editingId) || null;
}

function replaceNoteInState(updated) {
  if (!updated) return;
  state.notes = state.notes.map((note) => (note.id === updated.id ? updated : note));
}

function showStatus(message, isError = false) {
  els.appStatus.textContent = message;
  els.appStatus.classList.toggle('is-error', isError);
  els.appStatus.hidden = !message;
}

function checkSaveStatus() {
  if (hasSaveError()) {
    showStatus('Failed to save notes to local storage.', true);
    els.editorSavedStatus.textContent = 'Save failed';
  } else if (els.appStatus.classList.contains('is-error')) {
    showStatus('');
  }
}

function updateSavedIndicator() {
  els.editorSavedStatus.textContent = hasSaveError()
    ? 'Save failed'
    : formatSavedStatus(state.lastSavedAt);
}

function syncEditorUI(note) {
  const isTrashed = note.trashedAt != null;

  els.editorTitle.value = note.title || '';
  els.editorBody.value = note.body || '';
  els.editorTitle.readOnly = isTrashed;
  els.editorBody.readOnly = isTrashed;
  els.editorTagInput.disabled = isTrashed;
  autoGrowTextarea(els.editorBody);

  const preset = resolveColourPreset(note.colour);
  els.editorModal.dataset.colour = preset.hex;
  els.editorModal.style.backgroundColor = preset.tint;
  renderColourPicker(els.editorColoursContainer, preset.hex);

  els.editorPinBtn.hidden = isTrashed;
  els.editorPinBtn.setAttribute('aria-pressed', String(Boolean(note.pinned)));
  els.editorPinBtn.textContent = note.pinned ? 'Unpin' : 'Pin';

  if (isTrashed) {
    els.editorArchiveBtn.textContent = 'Restore';
    els.editorArchiveBtn.setAttribute('aria-pressed', 'false');
    els.editorDeleteBtn.textContent = 'Delete Forever';
  } else {
    els.editorArchiveBtn.setAttribute('aria-pressed', String(Boolean(note.archived)));
    els.editorArchiveBtn.textContent = note.archived ? 'Unarchive' : 'Archive';
    els.editorDeleteBtn.textContent = 'Delete';
  }

  renderEditorTags(els.editorTagChips, note.tags || []);
}

function openEditor(noteId) {
  const note = state.notes.find((item) => item.id === noteId);
  if (!note) return;

  state.editingId = note.id;
  state.lastSavedAt = note.updatedAt || Date.now();
  syncEditorUI(note);
  updateSavedIndicator();

  clearInterval(statusTimer);
  statusTimer = setInterval(updateSavedIndicator, 5000);

  els.editorBackdrop.hidden = false;
  els.editorTitle.focus();
}

function savePendingTextInputs() {
  const note = getEditingNote();
  if (!note || note.trashedAt != null) return;
  const title = els.editorTitle.value;
  const body = els.editorBody.value;
  if (title === note.title && body === note.body) return;

  const updated = updateNote(note.id, { title, body });
  replaceNoteInState(updated);
  state.lastSavedAt = Date.now();
  checkSaveStatus();
  updateSavedIndicator();
}

function closeEditor() {
  savePendingTextInputs();
  clearInterval(statusTimer);
  statusTimer = null;
  state.editingId = null;
  els.editorBackdrop.hidden = true;
  els.editorTagInput.value = '';
  render();
}

const debouncedTextSave = debounce(() => {
  savePendingTextInputs();
}, 500);

const debouncedSearch = debounce((value) => {
  state.search = value;
  render();
}, 200);

function applyPatch(patch) {
  savePendingTextInputs();
  const note = getEditingNote();
  if (!note) return;
  const updated = updateNote(note.id, patch);
  replaceNoteInState(updated);
  state.lastSavedAt = Date.now();
  checkSaveStatus();
  updateSavedIndicator();
  return updated;
}

function addTagsFromRaw(rawText) {
  const note = getEditingNote();
  if (!note || note.trashedAt != null) return;
  const candidates = rawText
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
  if (candidates.length === 0) return;

  const tags = new Set(note.tags || []);
  for (const tag of candidates) {
    tags.add(tag);
  }
  const updated = applyPatch({ tags: Array.from(tags) });
  if (updated) renderEditorTags(els.editorTagChips, updated.tags);
}

function handleDeleteForever(id) {
  if (!window.confirm('Delete this note forever? This cannot be undone.')) return false;
  state.notes = deleteForever(id);
  return true;
}

function bindEvents() {
  els.sidebarToggle.addEventListener('click', () => {
    const isOpen = els.sidebar.classList.toggle('is-open');
    els.sidebarToggle.setAttribute('aria-expanded', String(isOpen));
  });

  els.sidebar.addEventListener('click', (event) => {
    const navBtn = event.target.closest('.nav-item[data-view]');
    if (navBtn) {
      state.view = navBtn.dataset.view;
      for (const item of els.navItems) {
        item.classList.toggle('is-active', item === navBtn);
      }
      render();
      return;
    }

    const modeBtn = event.target.closest('[data-tag-mode]');
    if (modeBtn) {
      state.tagMatchMode = state.tagMatchMode === 'or' ? 'and' : 'or';
      render();
      return;
    }

    const tagBtn = event.target.closest('[data-tag]');
    if (tagBtn) {
      const tag = tagBtn.dataset.tag;
      if (state.selectedTags.includes(tag)) {
        state.selectedTags = state.selectedTags.filter((t) => t !== tag);
      } else {
        state.selectedTags = [...state.selectedTags, tag];
      }
      render();
    }
  });

  els.searchInput.addEventListener('input', (event) => {
    debouncedSearch(event.target.value);
  });

  els.sortSelect.addEventListener('change', (event) => {
    state.sort = event.target.value;
    render();
  });

  els.newNoteBtn.addEventListener('click', () => {
    const note = createNote();
    state.notes.unshift(note);
    checkSaveStatus();
    render();
    openEditor(note.id);
  });

  // Event delegation on main content (Empty Trash + card quick actions + open editor)
  els.mainContent.addEventListener('click', (event) => {
    if (event.target.closest('[data-empty-trash]')) {
      if (window.confirm('Empty Trash? All trashed notes will be permanently deleted.')) {
        state.notes = emptyTrash();
        checkSaveStatus();
        render();
      }
      return;
    }

    const pinBtn = event.target.closest('[data-pin-note]');
    if (pinBtn) {
      const id = pinBtn.dataset.pinNote;
      const target = state.notes.find((n) => n.id === id);
      if (target && !target.archived && target.trashedAt == null) {
        replaceNoteInState(updateNote(id, { pinned: !target.pinned }));
        checkSaveStatus();
        render();
      }
      return;
    }

    const archiveBtn = event.target.closest('[data-archive-note]');
    if (archiveBtn) {
      const id = archiveBtn.dataset.archiveNote;
      const target = state.notes.find((n) => n.id === id);
      if (target && target.trashedAt == null) {
        const nextArchived = !target.archived;
        replaceNoteInState(
          updateNote(id, {
            archived: nextArchived,
            pinned: nextArchived ? false : target.pinned
          })
        );
        checkSaveStatus();
        render();
      }
      return;
    }

    const restoreBtn = event.target.closest('[data-restore-note]');
    if (restoreBtn) {
      replaceNoteInState(restoreNote(restoreBtn.dataset.restoreNote));
      checkSaveStatus();
      render();
      return;
    }

    const deleteForeverBtn = event.target.closest('[data-delete-forever-note]');
    if (deleteForeverBtn) {
      if (handleDeleteForever(deleteForeverBtn.dataset.deleteForeverNote)) {
        checkSaveStatus();
        render();
      }
      return;
    }

    const card = event.target.closest('[data-note-id]');
    if (!card) return;
    openEditor(card.dataset.noteId);
  });

  els.editorTitle.addEventListener('input', () => {
    els.editorSavedStatus.textContent = 'Saving...';
    debouncedTextSave();
  });

  els.editorBody.addEventListener('input', () => {
    autoGrowTextarea(els.editorBody);
    els.editorSavedStatus.textContent = 'Saving...';
    debouncedTextSave();
  });

  els.editorTagInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ',') return;
    event.preventDefault();
    addTagsFromRaw(els.editorTagInput.value);
    els.editorTagInput.value = '';
  });

  els.editorTagInput.addEventListener('input', () => {
    const val = els.editorTagInput.value;
    if (!val.includes(',')) return;
    const parts = val.split(',');
    const remainder = parts.pop();
    addTagsFromRaw(parts.join(','));
    els.editorTagInput.value = remainder;
  });

  els.editorTagChips.addEventListener('click', (event) => {
    const removeBtn = event.target.closest('[data-remove-tag]');
    if (!removeBtn) return;
    const note = getEditingNote();
    if (!note || note.trashedAt != null) return;

    const tagToRemove = removeBtn.dataset.removeTag;
    const updated = applyPatch({
      tags: (note.tags || []).filter((tag) => tag !== tagToRemove)
    });
    if (updated) renderEditorTags(els.editorTagChips, updated.tags);
  });

  els.editorColoursContainer.addEventListener('click', (event) => {
    const note = getEditingNote();
    if (!note || note.trashedAt != null) return;
    const swatch = event.target.closest('.colour-swatch[data-colour]');
    if (!swatch) return;
    const updated = applyPatch({ colour: swatch.dataset.colour });
    if (updated) syncEditorUI(updated);
  });

  els.editorPinBtn.addEventListener('click', () => {
    const note = getEditingNote();
    if (!note || note.trashedAt != null) return;
    const updated = applyPatch({ pinned: !note.pinned });
    if (updated) syncEditorUI(updated);
  });

  els.editorArchiveBtn.addEventListener('click', () => {
    const note = getEditingNote();
    if (!note) return;

    if (note.trashedAt != null) {
      const restored = restoreNote(note.id);
      replaceNoteInState(restored);
      syncEditorUI(restored);
      return;
    }

    const nextArchived = !note.archived;
    const updated = applyPatch({
      archived: nextArchived,
      pinned: nextArchived ? false : note.pinned
    });
    if (updated) syncEditorUI(updated);
  });

  els.editorDeleteBtn.addEventListener('click', () => {
    const note = getEditingNote();
    if (!note) return;
    savePendingTextInputs();

    if (note.trashedAt != null) {
      if (handleDeleteForever(note.id)) {
        closeEditor();
      }
      return;
    }

    replaceNoteInState(trashNote(note.id));
    closeEditor();
  });

  els.editorCloseBtn.addEventListener('click', closeEditor);
  els.editorBackdrop.addEventListener('click', (event) => {
    if (event.target === els.editorBackdrop) {
      closeEditor();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !els.editorBackdrop.hidden) {
      closeEditor();
    }
  });
}

async function init() {
  bindEvents();
  showStatus('Loading notes...');
  try {
    state.notes = await loadNotes();
    showStatus('');
    checkSaveStatus();
  } catch {
    state.notes = [];
    showStatus('Failed to load notes.', true);
  }
  render();
}

init();
