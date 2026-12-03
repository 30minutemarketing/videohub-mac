// Recent render files, shared by the home page and the full history page.
import { h, api, toast, AGO, DUR, GB, onHubEvent } from './app.js';
import { inFolder, folderIdOf, folderName, currentFolder, groupBy, groupHeading, picker, pref, setPref } from './folders.js';

const MODE = { full: 'Full film', partial: 'Partial render', preview: 'Preview', final: 'Final', web: 'Web copy', manual: 'Saved manually', command: 'Custom render' };
const SRC = { kuyruk: 'VideoHub queue', sohbet: 'Saved by chat', tarama: 'Found in folder', RenderGuard: 'Outside VideoHub' };
const filename = file => String(file || '').split(/[\\/]/).pop();
const dateText = value => {
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d.toLocaleString('en-US', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Unknown date';
};

const when = it => Date.parse(it.finishedAt) || 0;
const SORTS = {
  newest: (a, b) => when(b) - when(a), oldest: (a, b) => when(a) - when(b),
  project: (a, b) => String(a.projectName || '').localeCompare(String(b.projectName || ''), 'en-US', { numeric: true }),
  longest: (a, b) => (b.dur || 0) - (a.dur || 0), largest: (a, b) => (b.size || 0) - (a.size || 0),
};
export function dayGroup(value, now = new Date()) {
  const d = new Date(value || NaN);
  if (!Number.isFinite(d.getTime())) return 'Unknown date';
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? 'Earlier this week' : d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}
const GROUPS = { folder: it => folderName(it.projectId, it.projectName), project: it => it.projectName || 'Untitled project', date: it => dayGroup(it.finishedAt) };
// sorted rows; folder and project groups run A–Z and date groups in time order, so a group is never split by "Show more"
export function arrange(rows, sort, group) {
  const by = SORTS[sort] || SORTS.newest, key = GROUPS[group];
  const first = !key ? null : group === 'date' ? (sort === 'oldest' ? SORTS.oldest : SORTS.newest) : (a, b) => key(a).localeCompare(key(b), 'en-US', { numeric: true });
  if (group !== 'date') return [...rows].sort((a, b) => (first ? first(a, b) : 0) || by(a, b));
  const days = groupBy([...rows].sort(first), key);
  return days.flatMap(([, items]) => items.sort(by));
}

// Use the same explicit actions on completion notices and in the persistent list.
export function outputActions(it, { compact = false, seen = async it => {
  const r = await api('/api/outputs/seen', { method: 'POST', body: { key: it.key || it.file } });
  window.__vhNewCount?.(r.unseen);
} } = {}) {
  const actions = h('div', { class: 'output-actions' });
  const button = (label, task, cls = '') => {
    const b = h('button', { class: cls, onclick: async () => {
      if (b.disabled) return;
      b.disabled = true;
      try { await task(); } catch (e) { toast(e.message, true); }
      finally { b.disabled = false; }
    } }, label);
    actions.append(b);
  };
  if (it.file && it.exists) {
    button('▶ Open video', async () => {
      await api('/api/open', { method: 'POST', body: { path: it.file, how: 'file' } });
      await seen(it);
    }, 'primary');
    button('Show in folder', () => api('/api/open', { method: 'POST', body: { path: it.file, how: 'folder' } }));
    if (!compact && it.projectId && it.rel) button('Review in VideoHub', () => {
      location.hash = '#/review/' + it.projectId + '/' + encodeURIComponent(it.rel);
    }, 'ghost');
  }
  if (!compact && it.file) button('Copy path', async () => {
    await navigator.clipboard.writeText(it.file); toast('File path copied');
  }, 'ghost');
  if (!compact && it.projectId) button('See leftovers', () => { location.hash = '#/p/' + it.projectId; }, 'ghost');
  if (!compact && it.log) button('Show log', () => api('/api/open', { method: 'POST', body: { path: it.log, how: 'folder' } }), 'ghost');
  return actions;
}

export function outputsPanel({ compact = false, onData = null } = {}) {
  let sort = pref('outputs.sort', 'newest'), group = pref('outputs.group', 'none');
  let data = null, filter = 'done', query = '', visible = 30, stopped = false, pending = null;
  const el = h('section', { class: 'recent-outputs' + (compact ? ' compact' : ''), 'aria-label': 'Recent renders' });
  const list = h('div', { class: 'output-list', 'aria-live': 'polite' });
  const count = h('span', { class: 'sub' });
  const search = h('input', { type: 'search', placeholder: 'Search projects or files…', 'aria-label': 'Search recent renders', oninput: e => { query = e.target.value; visible = 30; draw(); } });
  const select = h('select', { 'aria-label': 'Filter by render status', onchange: e => { filter = e.target.value; visible = 30; draw(); } },
    [['done', 'Completed'], ['all', 'All jobs'], ['new', 'Unwatched'], ['bad', 'Failed / cancelled']].map(([v, label]) => h('option', { value: v, selected: v === filter }, label)));
  const seenButton = h('button', { class: 'ghost', hidden: true, onclick: async () => {
    try { await api('/api/outputs/seen', { method: 'POST', body: { all: true } }); await refresh(); }
    catch (e) { toast(e.message, true); }
  } }, 'Mark all as watched');
  const more = h('button', { hidden: true, onclick: () => { visible += 30; draw(); } }, 'Show more');
  // the global outputs folder: every render as a hard link (the same file, no extra space)
  const cikBtn = h('button', { class: 'ghost', title: 'Folder containing all renders', onclick: () => api('/api/ciktilar/open', { method: 'POST' }).catch(e => toast(e.message, true)) }, '📂 Outputs folder');
  const cikInfo = () => api('/api/ciktilar').then(c => {
    cikBtn.title = c.dir + '\nEvery render appears here automatically. Hard link: the same file, with no extra space used; deleting one leaves the other intact.';
    cikBtn.textContent = `📂 Outputs folder · ${c.count} videos · extra space ${c.extra < 1048576 ? '~0 MB' : GB(c.extra)}`;
  }).catch(() => { });
  if (compact) el.append(h('div', { class: 'row recent-heading' }, h('h2', {}, 'Recent renders'), h('span', { class: 'spacer' }), cikBtn, h('a', { href: '#/outputs' }, 'View all →')));
  else el.append(h('div', { class: 'filters output-filters' }, search, select, cikBtn, h('span', { class: 'spacer' }), seenButton,
    h('button', { onclick: () => refresh(true) }, 'Refresh')),
    h('div', { class: 'filters' },
      picker('Sort', sort, [['newest', 'Newest first'], ['oldest', 'Oldest first'], ['project', 'Project A–Z'], ['longest', 'Longest video'], ['largest', 'Largest file']], v => { sort = v; setPref('outputs.sort', v); visible = 30; draw(); }),
      picker('Group by', group, [['none', 'Nothing'], ['date', 'Date'], ['folder', 'Folder'], ['project', 'Project']], v => { group = v; setPref('outputs.group', v); visible = 30; draw(); })), count);
  el.append(list, more);
  list.append(h('div', { class: 'empty' }, 'Loading recent renders…'));
  async function seen(it) {
    const r = await api('/api/outputs/seen', { method: 'POST', body: { key: it.key || it.file } });
    it.isNew = false; window.__vhNewCount?.(r.unseen); draw();
  }
  function row(it) {
    const ready = it.state === 'done' && it.file && it.exists;
    const label = it.state === 'cancelled' ? 'Cancelled' : it.state !== 'done' ? 'Failed' : !it.file ? 'Output not found' : !it.exists ? 'File moved or deleted' : it.isNew ? 'New' : 'Done';
    return h('article', { class: 'output-card' + (it.isNew ? ' isnew' : ''), 'data-output-key': it.key },
      h('div', { class: 'output-icon', 'aria-hidden': 'true' }, ready ? '▶' : it.state === 'done' ? '—' : '!'),
      h('div', { class: 'output-body' },
        h('div', { class: 'row output-title' }, h('b', {}, it.projectName || 'Untitled project'),
          it.version ? h('span', { class: 'dim' }, 'v' + it.version) : null,
          h('span', { class: 'pill ' + (ready ? 'approved' : it.state === 'done' ? '' : 'reopened') }, label)),
        h('div', { class: 'output-filename', title: it.file || '' }, filename(it.file) || it.error || it.detail || 'No video file was saved for this job.'),
        h('div', { class: 'output-meta' }, h('time', { datetime: it.finishedAt || '', title: dateText(it.finishedAt) }, AGO(it.finishedAt) + ' · ' + dateText(it.finishedAt)),
          !compact && !currentFolder() && group !== 'folder' ? h('span', {}, '📁 ' + folderName(it.projectId, it.projectName)) : null,
          h('span', {}, MODE[it.mode] || it.mode || SRC[it.source] || ''), it.dur ? h('span', {}, DUR(it.dur)) : null, it.size ? h('span', {}, GB(it.size)) : null,
          !compact && it.durationSec ? h('span', {}, 'Took ' + DUR(it.durationSec)) : null),
        !compact && it.session ? h('div', { class: 'sub' }, it.session) : null,
        !compact && it.file ? h('div', { class: 'mono dim outpath', title: it.file }, it.file) : null,
        !compact && it.copiedTo ? h('div', { class: 'mono dim outpath', title: it.copiedTo }, 'Copy: ' + it.copiedTo) : null,
        outputActions(it, { seen, compact })));
  }
  // what the status filter and search let through, before the folder filter
  function matching() {
    const q = query.trim().toLocaleLowerCase('en-US');
    return (data?.items || []).filter(it => (compact ? it.state === 'done' && it.exists : filter === 'all' || (filter === 'done' ? it.state === 'done' : filter === 'new' ? it.isNew : it.state !== 'done'))
      && (!q || [it.projectName, it.file, it.session].join(' ').toLocaleLowerCase('en-US').includes(q)));
  }
  function draw() {
    if (!data || stopped) return;
    const rows = matching().filter(it => inFolder(it.projectId, it.projectName));
    if (compact) list.replaceChildren(...rows.slice(0, 3).map(row));
    else {
      const ordered = arrange(rows, sort, group), groups = groupBy(ordered.slice(0, visible), GROUPS[group]);
      const total = label => ordered.filter(it => GROUPS[group](it) === label).length;
      list.replaceChildren(...groups.flatMap(([label, items]) => [...(label != null ? [groupHeading(label, total(label))] : []), ...items.map(row)]));
    }
    if (!rows.length) list.append(h('div', { class: 'empty' }, query.trim() ? 'No renders match your search.' : filter === 'new' ? 'No unwatched renders.' : currentFolder() ? 'No renders in this folder yet.' : 'No completed renders yet. Videos will appear here when they finish.'));
    more.hidden = compact || rows.length <= visible;
    seenButton.hidden = !data.unseen;
    count.textContent = rows.length + ' records' + (data.unseen ? ' · ' + data.unseen + ' unwatched' : '');
    onData?.();
  }
  async function refresh(manual = false) {
    if (stopped) return;
    if (pending) return pending;
    pending = (async () => {
      try {
        const r = await api('/api/outputs?limit=1000');   // a folder's newest renders can be far down the list
        if (stopped) return;
        data = r; window.__vhNewCount?.(r.unseen); draw(); cikInfo();
      } catch (e) {
        if (!stopped && !data) list.replaceChildren(h('div', { class: 'empty' }, 'Could not load the render list. Click Refresh to try again.'));
        if (!stopped && manual) toast(e.message, true);
      } finally { pending = null; }
    })();
    return pending;
  }
  const offJob = onHubEvent('job', ev => { if (['done', 'failed', 'cancelled'].includes(ev?.type)) refresh(); });
  const offScan = onHubEvent('scan', ev => { if (ev?.phase === 'done' || ev?.type === 'project') refresh(); });
  const timer = setInterval(() => { if (!document.hidden) refresh(); }, 15000);
  refresh();
  return { el, refresh, draw, count: fid => matching().filter(it => !fid || folderIdOf(it.projectId, it.projectName) === fid).length, dispose: () => { stopped = true; offJob(); offScan(); clearInterval(timer); } };
}
