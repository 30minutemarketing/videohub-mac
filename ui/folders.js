// Folders on Projects, Renders and Recent renders: the folder bar, the chosen folder (shared by the three pages),
// "move to folder", and the grouping helpers. The folders themselves live on the hub (server/folders.js).
import { h, api, toast, confirmBox, folderButton } from './app.js';

const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { } } };
export const pref = (key, fallback) => store.get('vh.' + key) ?? fallback;
export const setPref = (key, value) => store.set('vh.' + key, value);

let data = { folders: [], byProject: {}, byName: {}, moved: [] };
let chosen = pref('folder', '');
const subs = new Set();
const changed = () => { for (const f of subs) f(); };
export const onFolders = fn => { subs.add(fn); return () => subs.delete(fn); };

export async function loadFolders() {
  try { data = await api('/api/folders'); } catch { return data; }
  if (chosen && !data.folders.some(f => f.id === chosen)) chosen = '';   // deleted elsewhere: show everything
  changed(); return data;
}
export const folders = () => data.folders;
export const currentFolder = () => data.folders.find(f => f.id === chosen) || null;
// a render knows its project's id, or (seen outside the queue) only the project's folder name or path
export const folderIdOf = (projectId, name) => data.byProject[projectId] || data.byName?.[String(name || '').split(/[\\/]/).pop().toLowerCase()] || null;
export const folderName = (projectId, name) => data.folders.find(f => f.id === folderIdOf(projectId, name))?.name || 'No folder';
export const inFolder = (projectId, name) => !currentFolder() || folderIdOf(projectId, name) === chosen;
function choose(id) { chosen = id; setPref('folder', id); changed(); }

// [[group label, items]] in the order the groups first appear (so the sort order carries over), or one unnamed group
export function groupBy(items, keyFn) {
  if (!keyFn) return [[null, items]];
  const groups = new Map();
  for (const it of items) { const k = keyFn(it); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(it); }
  return [...groups];
}
export const groupHeading = (label, n) => h('h3', { class: 'group-head' }, label, h('span', { class: 'dim' }, n));
export function picker(label, value, options, onchange) {
  return h('label', { class: 'pick' }, h('span', { class: 'muted' }, label),
    h('select', { 'aria-label': label, onchange: e => onchange(e.target.value) }, options.map(([v, t]) => h('option', { value: v, selected: v === value }, t))));
}

async function askName(title, value, ok, note) {
  const input = h('input', { type: 'text', value, maxlength: '60', placeholder: 'Folder name', style: { width: '100%' } });
  const done = confirmBox(title, h('div', {}, input, note ? h('p', { class: 'dim', style: { fontSize: '12.5px' } }, note) : null), ok);
  input.focus(); input.select();
  input.addEventListener('keydown', e => { if (e.key === 'Enter') input.closest('.modal').querySelector('button.primary').click(); });
  return await done ? input.value.trim() : null;
}
const task = async fn => { try { await fn(); } catch (e) { toast(e.message, true); } };

const newFolder = () => task(async () => {
  const name = await askName('New folder', '', 'Create', 'Then use 🗂 on a project card to move projects into it. No files move on disk.');
  if (!name) return;
  const f = await api('/api/folders', { method: 'POST', body: { name } });
  await loadFolders(); toast(`Folder "${f.name}" created`);
});
const addStudio = onPick => task(async () => {
  toast('Adding folder and scanning…');
  const r = await api('/api/folders/add-studio', { method: 'POST', body: { path: onPick } });
  await loadFolders(); if (r.folder) choose(r.folder);
  toast('Now watching: ' + r.added.join(', '));
});
const renameFolder = f => task(async () => {
  const name = await askName('Rename folder', f.name, 'Rename', f.kind === 'studio' ? 'Only the name in VideoHub changes; the folder on disk keeps its name.' : null);
  if (!name || name === f.name) return;
  await api(`/api/folders/${f.id}/rename`, { method: 'POST', body: { name } }); await loadFolders();
});
const deleteFolder = f => task(async () => {
  if (!await confirmBox(`Delete the folder "${f.name}"?`, h('p', {}, `Its ${f.count} project(s) go back to the studio they live in. No project or file is deleted.`), 'Delete folder')) return;
  await api(`/api/folders/${f.id}/delete`, { method: 'POST' }); choose(''); await loadFolders();
});

export const moveToFolder = project => task(async () => {
  await loadFolders();
  const now = data.byProject[project.id] || '';
  let target = data.moved.includes(project.id) ? now : '';
  const sel = h('select', { style: { width: '100%' }, onchange: e => { target = e.target.value; } },
    h('option', { value: '', selected: !target }, 'Where it lives on disk (automatic)'),
    data.folders.map(f => h('option', { value: f.id, selected: f.id === target }, f.name)));
  const fresh = h('input', { type: 'text', maxlength: '60', placeholder: 'or type a new folder name', style: { width: '100%', marginTop: '8px' } });
  if (!await confirmBox(`Move "${project.title || project.name}" to a folder`, h('div', {}, sel, fresh,
    h('p', { class: 'dim', style: { fontSize: '12.5px' } }, 'This only organizes VideoHub. The project stays where it is on disk.')), 'Move')) return;
  if (fresh.value.trim()) target = (await api('/api/folders', { method: 'POST', body: { name: fresh.value } })).id;
  await api('/api/folders/assign', { method: 'POST', body: { projects: [project.id], folder: target || null } });
  await loadFolders(); toast('Folder saved');
});

// The row of folder chips. count(folderId | '') gives the number on a chip (default: projects in the folder).
export function folderBar({ count } = {}) {
  const el = h('div', { class: 'folderbar', role: 'toolbar', 'aria-label': 'Folders' });
  const draw = () => {
    const cur = currentFolder();
    const n = id => count ? count(id) : id ? data.folders.find(f => f.id === id).count : data.folders.reduce((s, f) => s + f.count, 0);
    const chip = (id, name, title) => h('button', { class: 'chip' + ((cur?.id || '') === id ? ' on' : ''), 'aria-pressed': String((cur?.id || '') === id), title, 'data-folder': id, onclick: () => choose(id) },
      name, h('span', { class: 'n' }, n(id)));
    el.replaceChildren(chip('', 'All', 'Every folder'),
      ...data.folders.map(f => chip(f.id, (f.kind === 'studio' ? '🎬 ' : '📁 ') + f.name, f.roots ? f.roots.join('\n') : 'Your folder')),
      h('button', { class: 'ghost', title: 'Create your own folder', onclick: newFolder }, '+ New folder'),
      folderButton(() => cur?.path || '', addStudio, 'Choose a video studio or project folder', '+ Add from disk…'),
      ...(cur ? [h('span', { class: 'spacer' }), h('button', { class: 'ghost', onclick: () => renameFolder(cur) }, 'Rename'),
        cur.kind === 'custom' ? h('button', { class: 'ghost danger', onclick: () => deleteFolder(cur) }, 'Delete folder') : null].filter(Boolean) : []));
  };
  const off = onFolders(draw);
  draw();
  return { el, draw, dispose: off };
}
