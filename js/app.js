const $ = s => document.querySelector(s);
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// page key: [menu label, lowest role that may see it, header style]
const PAGES = {
  home: ['Home', 'guest', ''], study: ['Bible Study', 'guest', 'b2'], reels: ['Reels', 'guest', 'b3'], lessons: ['Lessons', 'guest', 'b2'],
  groups: ['Groups & Chat', 'learner', ''], tasks: ['Assignments', 'learner', 'b3'], notes: ['Notifications', 'learner', ''],
  fellowships: ['Fellowships', 'guest', 'b2'], community: ['Community', 'guest', 'b3'],
  teach: ['Teaching', 'teacher', 'b2'], admin: ['Admin', 'admin', 'b3'], login: ['Join / Sign in', 'guest', '']
};
const can = k => store.rank[store.role()] >= store.rank[PAGES[k][1]];
const card = (title, html = '') => `<div class="card"><h3>${esc(title)}</h3>${html}</div>`;
const grid = a => `<div class="grid">${a.join('') || '<p>Nothing here yet.</p>'}</div>`;
const form = (action, title, fields, label, hidden = {}) => `<form class="card" data-do="${action}"><h3>${esc(title)}</h3>${Object.entries(hidden).map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join('')}${fields}<button class="btn">${label}</button></form>`;
const input = (name, label, type = 'text') => `<label>${label}<input name="${name}" type="${type}" required></label>`;
const area = (name, label) => `<label>${label}<textarea name="${name}" rows="3" required></textarea></label>`;
const select = (name, label, opts) => `<label>${label}<select name="${name}">${opts.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></label>`;
const button = (action, label, data) => `<button class="btn" data-do="${action}" data-args="${esc(JSON.stringify(data))}">${label}</button>`;
const verse = (words, ref) => `<div class="card"><blockquote>“${words}”</blockquote><span class="tag">${ref} (KJV)</span></div>`;
const shared = (type, title) => {
  const list = store.db.posts.filter(p => p.type === type && p.status === 'approved').map(p => card(p.title, type === 'video'
    ? `<iframe src="https://www.youtube-nocookie.com/embed/${store.ytId(p.url)}" title="${esc(p.title)}" allowfullscreen></iframe>`
    : `<a class="btn" href="${esc(p.url)}" target="_blank" rel="noopener">Open</a>`));
  const share = store.me() ? form('submit', title, input('title', 'Title') + input('url', type === 'video' ? 'YouTube link' : 'Link (https://…)', 'url'), 'Send for review', { type }) : '<p><a href="#login">Sign in</a> to share.</p>';
  return grid(list) + share;
};
const view = {
  home: () => `<p>${store.me() ? 'Welcome, ' + esc(store.me().name) + '.' : '<a class="btn" href="#login">Join free</a>'}</p>` + verse('Thy word is a lamp unto my feet, and a light unto my path.', 'Psalm 119:105'),
  study: () => grid(['Can I trust the Bible?', 'Knowing Jesus', 'Hope for the future'].map((t, i) => card(`Step ${i + 1}: ${t}`, i ? '<p>Coming soon</p>' : '<a class="btn" href="#lessons">Start</a>'))) + '<h2>Study materials</h2>' + shared('material', 'Share a material'),
  reels: () => shared('video', 'Share a video'),
  lessons: () => '<h2>Lesson 1: Why read the Bible?</h2>' + verse('All scripture is given by inspiration of God, and is profitable for doctrine, for reproof, for correction, for instruction in righteousness.', '2 Timothy 3:16'),
  groups: () => grid(store.db.groups.map(g => card(g.name, store.inGroup(g)
    ? store.db.messages.filter(m => m.group === g.id).map(m => `<p><b>${esc(m.by)}:</b> ${esc(m.body)}</p>`).join('') + form('message', 'Chat', input('body', 'Message'), 'Send', { id: g.id })
    : button('join', 'Join group', { id: g.id })))),
  tasks: () => {
    const u = store.me(), mine = store.db.tasks.filter(t => store.db.groups.find(g => g.id === t.group).members.includes(u.email));
    return grid(mine.map(t => {
      const a = store.db.answers.find(x => x.task === t.id && x.by === u.email);
      return a ? card(t.title, `<p>Your answer: ${esc(a.body)}</p><p><b>Feedback:</b> ${esc(a.feedback || 'waiting')}</p>`) : form('answer', t.title, area('body', 'Your answer'), 'Submit', { id: t.id });
    }));
  },
  notes: () => '<h2>For you</h2>' + grid(store.db.notes.filter(n => n.email === store.me().email).map(n => card(n.msg))) + '<h2>Updates</h2>' + grid(store.db.updates.map(x => card(x))),
  fellowships: () => grid(store.db.events.map(e => card(e.title, `<p>${esc(e.when)}</p>` + (!store.me() ? '<a href="#login">Sign in to respond</a>' : e.going.includes(store.me().email) ? '<b>You are going</b>' : button('going', 'I’m coming', { id: e.id }))))),
  community: () => grid([card('Community service (example)'), card('Health talk (example)'), card('Welcome day (example)')]) + '<a class="btn" href="#fellowships">Where to meet</a>',
  teach: () => form('addTask', 'Set an assignment', select('group', 'Group', store.db.groups.map(g => [g.id, g.name])) + input('title', 'Task'), 'Assign') + '<h2>Answers</h2>' + grid(store.db.answers.map(a => {
    const t = store.db.tasks.find(x => x.id === a.task);
    return card(t.title, `<p>${esc(a.by)}: ${esc(a.body)}</p>` + (a.feedback ? `<p><b>Feedback:</b> ${esc(a.feedback)}</p>` : form('feedback', 'Reply', area('body', 'Feedback'), 'Send', { id: a.id })));
  })),
  admin: () => '<h2>Waiting for review</h2>' + grid(store.db.posts.filter(p => p.status === 'pending').map(p => card(p.title, `<p>${esc(p.type)} from ${esc(p.by)}<br><a href="${esc(p.url)}" target="_blank" rel="noopener">Check link</a></p><div class="row">${button('review', 'Approve', { id: p.id, status: 'approved' })}${button('review', 'Reject', { id: p.id, status: 'rejected' })}</div>`)))
    + grid([form('setRole', 'Teachers', input('email', 'Their email', 'email') + select('role', 'Role', [['teacher', 'Teacher'], ['learner', 'Learner']]), 'Save'),
      form('post', 'Post an update', area('body', 'Message'), 'Post'),
      form('addGroup', 'Create a group', input('name', 'Group name'), 'Create'),
      form('addEvent', 'Add an event', input('title', 'Title') + input('when', 'When and where'), 'Add')]),
  login: () => store.me()
    ? card(store.me().name, `<p>${esc(store.me().email)}</p>` + button('signOut', 'Sign out', {}))
    : form('signIn', 'Join or sign in', input('name', 'Name') + input('email', 'Email', 'email'), 'Continue') + '<p>Preview version: your details stay on this device only.</p>'
};

let installEvent = null;
function setMenu(open) { $('#nav').classList.toggle('open', open); $('#menu').setAttribute('aria-expanded', open) }
function render() {
  let key = location.hash.slice(1);
  if (!Object.hasOwn(PAGES, key) || !can(key)) { key = 'home'; history.replaceState(null, '', '#home') }
  const [label, , style] = PAGES[key];
  $('#nav').innerHTML = '<b>MUSDAA Bible School</b>' + Object.keys(PAGES).filter(can).map(k => `<a href="#${k}"${k === key ? ' aria-current="page"' : ''}>${k === 'login' && store.me() ? 'My account' : PAGES[k][0]}</a>`).join('') + '<button class="btn" id="install">Install app</button>';
  $('#page').innerHTML = `<header class="hero ${style}"><h1>${key === 'home' ? 'Welcome. Come and see.' : label}</h1></header><div class="body">${view[key]()}</div>`;
}
function run(action, data) {
  try { store.do(action, data); if (action === 'signIn') location.hash = 'home'; render() }
  catch (e) { alert(e.message) }
}
document.addEventListener('submit', e => { e.preventDefault(); run(e.target.dataset.do, Object.fromEntries(new FormData(e.target))) });
document.addEventListener('click', async e => {
  const b = e.target.closest('button[data-do]');
  if (b) run(b.dataset.do, JSON.parse(b.dataset.args));
  if (e.target.id === 'install') {
    if (installEvent) { installEvent.prompt(); installEvent = null }
    else alert('Open your browser menu and choose "Add to Home screen" or "Install app".');
  }
});
$('#menu').onclick = () => setMenu(!$('#nav').classList.contains('open'));
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e });
addEventListener('hashchange', () => { setMenu(false); render(); scrollTo(0, 0) });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
