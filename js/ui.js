export const COLOUR_PRESETS = [
  { hex: '#ffffff', label: 'White', border: '#94a3b8', tint: '#ffffff' },
  { hex: '#fff3c4', label: 'Butter', border: '#eab308', tint: '#fffbeb' },
  { hex: '#d9f99d', label: 'Lime', border: '#84cc16', tint: '#f7fee7' },
  { hex: '#bae6fd', label: 'Sky', border: '#0ea5e9', tint: '#f0f9ff' },
  { hex: '#ddd6fe', label: 'Lavender', border: '#8b5cf6', tint: '#f5f3ff' },
  { hex: '#fbcfe8', label: 'Rose', border: '#ec4899', tint: '#fdf2f8' },
  { hex: '#fed7aa', label: 'Peach', border: '#f97316', tint: '#fff7ed' },
  { hex: '#e2e8f0', label: 'Slate', border: '#64748b', tint: '#f8fafc' }
];

const LEGACY_COLOUR_MAP = {
  default: '#ffffff',
  yellow: '#fff3c4',
  amber: '#fff3c4',
  green: '#d9f99d',
  blue: '#bae6fd',
  teal: '#bae6fd',
  purple: '#ddd6fe',
  red: '#fbcfe8'
};

const EMPTY_MESSAGES = {
  all: 'No notes yet. Click "+ New Note" to create one.',
  pinned: 'No pinned notes yet.',
  archived: 'No archived notes.',
  trash: 'Trash is empty.'
};

export function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeRegExp(s) {
  return String(s ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function highlight(text, q) {
  const safeText = escapeHtml(text);
  const query = String(q ?? '').trim();
  if (!query) return safeText;
  const regex = new RegExp(`(${escapeRegExp(query)})`, 'gi');
  return safeText.replace(regex, '<mark>$1</mark>');
}

export function debounce(fn, wait = 500) {
  let timerId = null;
  return function debounced(...args) {
    clearTimeout(timerId);
    timerId = setTimeout(() => fn.apply(this, args), wait);
  };
}

export function formatRelativeTime(value) {
  const time = typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(time)) return 'just now';

  const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSec < 5) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;

  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function formatSavedStatus(savedAt) {
  if (!savedAt) return 'Saved';
  const label = formatRelativeTime(savedAt);
  return label === 'just now' ? 'Saved just now' : `Saved ${label}`;
}

export function resolveColourPreset(colour) {
  const raw = String(colour || '#ffffff').trim().toLowerCase();
  const hex = LEGACY_COLOUR_MAP[raw] || raw;
  return COLOUR_PRESETS.find((preset) => preset.hex === hex) || COLOUR_PRESETS[0];
}

function getCardStyle(colour) {
  const preset = resolveColourPreset(colour);
  return `border-left-color: ${escapeHtml(preset.border)}; background-color: ${escapeHtml(preset.tint)};`;
}

function createCardQuickActionsHtml(note) {
  if (note.trashedAt != null) {
    return `
      <div class="note-card-actions" style="display:flex;gap:0.25rem;flex-shrink:0;">
        <button
          type="button"
          class="btn btn-ghost"
          style="padding:0.125rem 0.5rem;font-size:0.75rem;"
          data-restore-note="${escapeHtml(note.id)}"
          aria-label="Restore note"
        >Restore</button>
        <button
          type="button"
          class="btn btn-danger-ghost"
          style="padding:0.125rem 0.5rem;font-size:0.75rem;"
          data-delete-forever-note="${escapeHtml(note.id)}"
          aria-label="Delete note forever"
        >Delete Forever</button>
      </div>
    `;
  }

  const pinBtn = !note.archived
    ? `<button
        type="button"
        class="note-pin-btn${note.pinned ? ' is-pinned' : ''}"
        data-pin-note="${escapeHtml(note.id)}"
        aria-label="${note.pinned ? 'Unpin note' : 'Pin note'}"
        aria-pressed="${note.pinned ? 'true' : 'false'}"
        title="${note.pinned ? 'Unpin' : 'Pin'}"
      >&#128204;</button>`
    : '';

  const archiveLabel = note.archived ? 'Unarchive' : 'Archive';
  const archiveBtn = `<button
    type="button"
    class="btn btn-ghost"
    style="padding:0.125rem 0.5rem;font-size:0.75rem;"
    data-archive-note="${escapeHtml(note.id)}"
    aria-label="${archiveLabel} note"
    title="${archiveLabel}"
  >${archiveLabel}</button>`;

  return `<div class="note-card-actions" style="display:flex;align-items:center;gap:0.25rem;flex-shrink:0;">${pinBtn}${archiveBtn}</div>`;
}

function createNoteCardHtml(note, query) {
  const rawTitle = (note.title || '').trim();
  const titleSnippet = rawTitle.length > 80 ? `${rawTitle.slice(0, 80)}...` : rawTitle || 'Untitled note';

  const rawBody = (note.body || '').trim();
  const bodyPreview = rawBody.length > 180 ? `${rawBody.slice(0, 180)}...` : rawBody;

  const tagsHtml = Array.isArray(note.tags) && note.tags.length > 0
    ? `<div class="note-card-tags">${note.tags
        .map((tag) => `<span class="tag-chip">#${escapeHtml(tag)}</span>`)
        .join('')}</div>`
    : '';

  const actionsHtml = createCardQuickActionsHtml(note);
  const bodyHtml = bodyPreview ? `<p class="note-card-body">${highlight(bodyPreview, query)}</p>` : '';
  const timeHtml = `<span class="note-card-time">Edited ${escapeHtml(formatRelativeTime(note.updatedAt))}</span>`;

  return `
    <article
      class="note-card"
      data-note-id="${escapeHtml(note.id)}"
      data-colour="${escapeHtml(resolveColourPreset(note.colour).hex)}"
      style="${getCardStyle(note.colour)}"
    >
      <div class="note-card-header">
        <h3 class="note-card-title">
          <button type="button" class="note-card-title-btn">${highlight(titleSnippet, query)}</button>
        </h3>
        ${actionsHtml}
      </div>
      ${bodyHtml}
      ${tagsHtml}
      ${timeHtml}
    </article>
  `;
}

export function renderTagFilters(container, tags, selectedTags = [], tagMatchMode = 'or') {
  if (tags.length === 0) {
    container.innerHTML = '';
    return;
  }

  const modeBtn = selectedTags.length > 1
    ? `<button type="button" class="tag-mode-btn" data-tag-mode="toggle">Match: ${tagMatchMode.toUpperCase()} (switch)</button>`
    : '';

  const tagButtons = tags
    .map((tag) => {
      const isActive = selectedTags.includes(tag);
      const activeClass = isActive ? ' is-active' : '';
      return `<button type="button" class="tag-filter-btn${activeClass}" data-tag="${escapeHtml(tag)}" aria-pressed="${isActive ? 'true' : 'false'}">#${escapeHtml(tag)}</button>`;
    })
    .join('');

  container.innerHTML = `${modeBtn}${tagButtons}`;
}

export function renderColourPicker(container, activeColour = '#ffffff') {
  const activeHex = resolveColourPreset(activeColour).hex;
  container.innerHTML = COLOUR_PRESETS.map((preset) => {
    const selected = preset.hex === activeHex;
    return `
      <button
        type="button"
        class="colour-swatch${selected ? ' is-selected' : ''}"
        data-colour="${escapeHtml(preset.hex)}"
        aria-label="${escapeHtml(preset.label)} (${escapeHtml(preset.hex)})"
        aria-pressed="${selected ? 'true' : 'false'}"
        style="background-color: ${escapeHtml(preset.hex)}; border-color: ${escapeHtml(preset.border)};"
      ></button>
    `;
  }).join('');
}

function syncTrashToolbar(othersSection, othersGrid, showEmptyTrash) {
  let toolbar = othersSection.querySelector('#trash-toolbar');
  if (!toolbar) {
    toolbar = document.createElement('div');
    toolbar.id = 'trash-toolbar';
    toolbar.style.cssText = 'display:flex;justify-content:flex-end;margin-bottom:0.75rem;';
    toolbar.innerHTML = '<button type="button" class="btn btn-danger-ghost" data-empty-trash>Empty Trash</button>';
    othersSection.insertBefore(toolbar, othersGrid);
  }
  toolbar.hidden = !showEmptyTrash;
}

export function renderNotesGrid(refs, notes, options = {}) {
  const { pinnedSection, pinnedGrid, othersSection, othersGrid, emptyState } = refs;
  const { view = 'all', hasFilter = false, query = '' } = options;

  const pinnedNotes = notes.filter((note) => note.pinned && !note.archived && note.trashedAt == null);
  const otherNotes = notes.filter((note) => !note.pinned || note.archived || note.trashedAt != null);

  pinnedGrid.innerHTML = pinnedNotes.map((note) => createNoteCardHtml(note, query)).join('');
  othersGrid.innerHTML = otherNotes.map((note) => createNoteCardHtml(note, query)).join('');

  pinnedSection.hidden = pinnedNotes.length === 0;
  othersSection.hidden = otherNotes.length === 0;
  syncTrashToolbar(othersSection, othersGrid, view === 'trash' && otherNotes.length > 0);

  if (notes.length === 0) {
    emptyState.textContent = hasFilter
      ? 'No matching notes found.'
      : (EMPTY_MESSAGES[view] || 'No notes found.');
    emptyState.hidden = false;
  } else {
    emptyState.hidden = true;
  }
}

export function renderEditorTags(container, tags) {
  container.innerHTML = (tags || [])
    .map(
      (tag) => `
        <span class="tag-chip">
          <span>#${escapeHtml(tag)}</span>
          <button
            type="button"
            class="tag-chip-remove"
            data-remove-tag="${escapeHtml(tag)}"
            aria-label="Remove tag ${escapeHtml(tag)}"
          >&times;</button>
        </span>
      `
    )
    .join('');
}

export function autoGrowTextarea(textarea) {
  textarea.style.height = 'auto';
  textarea.style.height = `${textarea.scrollHeight}px`;
}
