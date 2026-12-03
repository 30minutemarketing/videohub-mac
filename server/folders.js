// Folders that organize projects on the Projects, Renders and Recent renders pages. Two kinds:
//   studio : made automatically from the watched folders. A watched sub-folder with a generic name (tutorials, edits,
//            films, …) belongs to its parent, so "My Studio/tutorials" and "…/edits" are one studio.
//   custom : created by the user, who moves projects into it.
// Folders are labels only: nothing moves on disk. Saved in data/folders.json: { custom, names, assign }.
import fs from 'node:fs';
import path from 'node:path';
import { casePath } from './platform.js';
import { DATA_DIR, DESKTOP, DOCUMENTS, HOME, HUB_DIR, idOf, isInside, norm, readJson, writeJson } from './util.js';

const FILE = path.join(DATA_DIR, 'folders.json');
const GENERIC = new Set(['tutorials', 'edits', 'films', 'content', 'videos', 'projects', 'episodes', 'renders', 'output', 'outputs']);
const fail = (message, code = 400) => Object.assign(new Error(message), { code });

export function load() {
  const d = readJson(FILE, null) || {};
  return { custom: Array.isArray(d.custom) ? d.custom.filter(f => f?.id && f.name) : [], names: d.names || {}, assign: d.assign || {} };
}
const save = d => writeJson(FILE, d);

// the folder a watched root belongs to (never the home, Desktop or Documents folder itself)
export function studioDir(rootPath) {
  const dir = path.resolve(rootPath), parent = path.dirname(dir);
  const tooHigh = [HOME, DESKTOP, DOCUMENTS, path.parse(dir).root].some(x => norm(x) === norm(parent));
  return GENERIC.has(path.basename(dir).toLowerCase()) && !tooHigh ? parent : dir;
}
const studioId = dir => 's-' + idOf(dir);
export const projectKey = p => casePath(p.path + (p.group ? '#' + p.group : ''));

// every folder with its project count, and which folder each project is in
export function overview(roots, projects, data = load()) {
  const folders = new Map();
  for (const r of roots.filter(r => r.enabled !== false)) {
    const dir = studioDir(r.path), id = studioId(dir);
    if (!folders.has(id)) folders.set(id, { id, kind: 'studio', name: data.names[id] || path.basename(dir), path: dir, roots: [], count: 0 });
    folders.get(id).roots.push(r.path);
  }
  for (const f of data.custom) folders.set(f.id, { id: f.id, kind: 'custom', name: f.name, count: 0 });
  const byProject = {}, names = new Map();
  for (const p of projects) {
    const chosen = data.assign[projectKey(p)];
    const id = folders.has(chosen) ? chosen : studioId(studioDir(p.root));
    if (!folders.has(id)) continue;
    byProject[p.id] = id; folders.get(id).count++;
    // renders seen outside the queue know only a folder name: usable when it points at one folder
    for (const n of new Set([p.name, p.title].filter(Boolean).map(n => n.toLowerCase()))) names.set(n, names.has(n) && names.get(n) !== id ? null : id);
  }
  const list = [...folders.values()].sort((a, b) => a.name.localeCompare(b.name, 'en-US'));
  return { folders: list, byProject, byName: Object.fromEntries([...names].filter(([, id]) => id)), moved: projects.filter(p => folders.has(data.assign[projectKey(p)])).map(p => p.id) };
}

const cleanName = name => {
  const n = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!n) throw fail('Give the folder a name.');
  return n;
};
const taken = (folders, name, except) => folders.some(f => f.id !== except && f.name.toLocaleLowerCase('en-US') === name.toLocaleLowerCase('en-US'));

export function create(name, existing) {
  const data = load(), n = cleanName(name);
  if (taken(existing, n)) throw fail(`A folder named "${n}" already exists.`);
  const f = { id: 'f-' + idOf(n + ':' + Date.now() + ':' + Math.random()), name: n };
  data.custom.push(f); save(data); return f;
}
export function rename(id, name, existing) {
  const data = load(), n = cleanName(name);
  if (!existing.some(f => f.id === id)) throw fail('Folder not found', 404);
  if (taken(existing, n, id)) throw fail(`A folder named "${n}" already exists.`);
  const f = data.custom.find(f => f.id === id);
  if (f) f.name = n; else data.names[id] = n;
  save(data); return { ok: true };
}
// only the user's own folders; their projects go back to the studio they live in
export function remove(id) {
  const data = load();
  if (!data.custom.some(f => f.id === id)) throw fail('Only folders you created can be deleted.');
  data.custom = data.custom.filter(f => f.id !== id);
  for (const [k, v] of Object.entries(data.assign)) if (v === id) delete data.assign[k];
  save(data); return { ok: true };
}
// folderId null: back to the studio the project lives in on disk
export function assign(projects, folderId, existing) {
  const data = load();
  if (folderId && !existing.some(f => f.id === folderId)) throw fail('Folder not found', 404);
  for (const p of projects) {
    if (!folderId || folderId === studioId(studioDir(p.root))) delete data.assign[projectKey(p)];
    else data.assign[projectKey(p)] = folderId;
  }
  save(data); return { ok: true };
}

const subDirs = dir => { try { return fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory() && !/^[._]/.test(e.name) && e.name !== 'node_modules'); } catch { return []; } };
// which watched folders to add for a studio folder the user picked: its video sub-folders (My Studio →
// tutorials + edits), else the folder itself (one film, or a folder of films)
export function studioRoots(folder, watched = [], program = HUB_DIR) {
  const value = String(folder || '').trim();
  if (!path.isAbsolute(value)) throw fail('Choose a folder with its full path.');
  const dir = path.resolve(value);
  let st = null; try { st = fs.statSync(dir); } catch { }
  if (!st?.isDirectory()) throw fail('That folder does not exist: ' + dir);
  if ([HOME, DESKTOP, DOCUMENTS, path.parse(dir).root].some(x => norm(x) === norm(dir))) throw fail('Choose a project folder, not your whole home, Desktop or Documents folder.');
  if (isInside(dir, program)) throw fail('That folder is part of the VideoHub program.');
  const video = subDirs(dir).filter(e => GENERIC.has(e.name.toLowerCase()) && !/^(renders|outputs?)$/i.test(e.name) && subDirs(path.join(dir, e.name)).length)
    .map(e => ({ path: path.join(dir, e.name), type: 'container' }));
  const film = ['render.js', 'render.mjs', 'render.py', 'make.mjs', 'index.html'].some(f => fs.existsSync(path.join(dir, f)));
  const found = video.length ? video : [{ path: dir, type: film ? 'project' : 'container' }];
  const on = new Set(watched.filter(r => r.enabled !== false).map(r => norm(r.path)));
  const add = found.filter(r => !on.has(norm(r.path)));
  if (!add.length) throw fail('VideoHub already watches this folder.');
  return add.map(r => ({ ...r, enabled: true }));
}
// the new roots in the config's list; a root that was there but switched off is switched on again
export function mergeRoots(roots, add) {
  const keys = new Set(add.map(r => norm(r.path)));
  return [...roots.filter(r => !keys.has(norm(r.path))), ...add];
}
