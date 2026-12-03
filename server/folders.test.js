import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import * as folders from './folders.js';

const box = () => fs.mkdtempSync(path.join(os.tmpdir(), 'folders-'));
const mk = (...p) => { fs.mkdirSync(path.join(...p), { recursive: true }); return path.join(...p); };
const root = (p, extra = {}) => ({ path: p, type: 'container', enabled: true, ...extra });
const film = (id, r) => ({ id, name: id, title: id, path: path.join(r, id), root: r });

test('tutorials and edits sub-folders form one studio; switched-off folders make none', () => {
  const studio = path.join(box(), 'My Studio'), a = path.join(studio, 'tutorials'), b = path.join(studio, 'edits');
  const o = folders.overview([root(a), root(b), root(path.join(studio, 'other'), { enabled: false })], [film('one', a), film('two', b)], { custom: [], names: {}, assign: {} });
  assert.deepEqual(o.folders.map(f => [f.name, f.kind, f.count]), [['My Studio', 'studio', 2]]);
  assert.equal(o.byProject.one, o.byProject.two); assert.equal(o.byName.two, o.byProject.two);
});

test('a name shared by projects in two folders identifies neither', () => {
  const dir = box(), a = path.join(dir, 'A'), b = path.join(dir, 'B');
  const o = folders.overview([root(a), root(b)], [film('same', a), { ...film('x', b), name: 'same', title: 'same' }], { custom: [], names: {}, assign: {} });
  assert.equal(o.byName.same, undefined);
});

test('own folders: create, move, rename, delete returns the project to its studio', () => {
  const a = path.join(box(), 'Studio'), p = film('one', a), view = () => folders.overview([root(a)], [p]);
  const f = folders.create('  Client   work ', view().folders);
  assert.equal(f.name, 'Client work');
  assert.throws(() => folders.create('client WORK', view().folders), /already exists/);
  assert.throws(() => folders.create('  ', view().folders), /name/);
  folders.assign([p], f.id, view().folders);
  assert.equal(view().byProject.one, f.id); assert.deepEqual(view().moved, ['one']);
  const studio = view().folders.find(x => x.kind === 'studio');
  folders.rename(studio.id, 'My studio', view().folders);
  assert.ok(view().folders.some(x => x.name === 'My studio'));
  assert.throws(() => folders.remove(studio.id), /you created/);
  folders.remove(f.id);
  assert.equal(view().byProject.one, studio.id); assert.deepEqual(view().moved, []);
  assert.throws(() => folders.assign([p], f.id, view().folders), /not found/i);
});

test('adding a studio watches its video sub-folders, else the folder itself, and never twice', () => {
  const studio = mk(box(), 'Studio'), program = path.join(studio, 'not-here'), roots = (f, watched) => folders.studioRoots(f, watched, program);
  mk(studio, 'tutorials', 'one'); mk(studio, 'edits', 'two'); mk(studio, 'out', 'chk'); mk(studio, 'videos');
  const add = roots(studio);
  assert.deepEqual(add.map(r => path.basename(r.path)).sort(), ['edits', 'tutorials']);
  assert.throws(() => roots(studio, add), /already watches/);
  const one = mk(box(), 'film'); fs.writeFileSync(path.join(one, 'render.js'), '');
  assert.equal(roots(one)[0].type, 'project');
  assert.throws(() => roots('relative/folder'), /full path/);
  assert.throws(() => roots(path.join(one, 'missing')), /does not exist/);
  assert.throws(() => roots(os.homedir()), /not your whole home/);
  assert.throws(() => folders.studioRoots(one, [], path.dirname(one)), /VideoHub program/);
  assert.equal(folders.mergeRoots([root(one, { enabled: false })], [root(one)]).length, 1);
});

test('recent renders sort and keep each group together', () => {
  const source = fs.readFileSync(new URL('../ui/outputs-panel.js', import.meta.url), 'utf8');
  const code = source.slice(source.indexOf('const when ='), source.indexOf('// Use the same explicit')).replaceAll('export function', 'function');
  const ctx = vm.createContext({ folderName: id => id, groupBy: (items, key) => { const m = new Map(); for (const i of items) { const k = key(i); if (!m.has(k)) m.set(k, []); m.get(k).push(i); } return [...m]; } });
  vm.runInContext(code, ctx);
  const rows = [{ projectId: 'b', finishedAt: '2026-01-03', size: 1 }, { projectId: 'a', finishedAt: '2026-01-01', size: 3 }, { projectId: 'b', finishedAt: '2026-01-02', size: 2 }];
  const sizes = (sort, group) => Array.from(ctx.arrange(rows, sort, group), r => r.size);
  assert.deepEqual(sizes('newest', 'none'), [1, 2, 3]);
  assert.deepEqual(sizes('oldest', 'none'), [3, 2, 1]);
  assert.deepEqual(sizes('largest', 'folder'), [3, 2, 1]);
  assert.deepEqual(sizes('oldest', 'date'), [3, 2, 1]);
  assert.equal(ctx.dayGroup('2026-03-10T08:00:00', '2026-03-10T20:00:00'), 'Today');
  assert.equal(ctx.dayGroup(null), 'Unknown date');
});
