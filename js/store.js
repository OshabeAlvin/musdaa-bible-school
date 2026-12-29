// DEMO data layer: saved only in this browser. Every permission check lives here.
// supabase/schema.sql enforces the same rules on the real database (next step).
(function (root) {
  const KEY = 'musdaa-v1';
  const mem = {};
  const ls = root.localStorage || { getItem: k => mem[k] || null, setItem: (k, v) => { mem[k] = v } };
  const seed = () => ({
    me: null, n: 100,
    users: [
      { email: 'admin@demo.musdaa', name: 'Demo Admin', role: 'admin' },
      { email: 'teacher@demo.musdaa', name: 'Demo Teacher', role: 'teacher' }],
    groups: [{ id: 1, name: 'New to the Bible', members: [] }],
    messages: [], tasks: [], answers: [], posts: [], updates: [], notes: [],
    events: [{ id: 2, title: 'Prayer meeting (example)', when: 'Wednesday evening, venue to be confirmed', going: [] }]
  });
  let db;
  try { db = JSON.parse(ls.getItem(KEY)) } catch (e) {}
  db = db || seed();
  const save = () => ls.setItem(KEY, JSON.stringify(db));
  const me = () => db.users.find(u => u.email === db.me) || null;
  const rank = { guest: 0, learner: 1, teacher: 2, admin: 3 };
  const role = () => me() ? me().role : 'guest';
  const need = r => { if (rank[role()] < rank[r]) throw new Error('You are not allowed to do that.'); return me() };
  const text = v => { v = String(v || '').trim(); if (!v) throw new Error('Please fill in every field.'); return v.slice(0, 2000) };
  const link = v => { v = text(v); if (!/^https:\/\//i.test(v)) throw new Error('The link must start with https://'); return v };
  const ytId = url => (String(url).match(/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/) || [])[1];
  const note = (email, msg) => db.notes.unshift({ email, msg });
  const find = (list, id) => { const x = db[list].find(i => i.id === +id); if (!x) throw new Error('Not found.'); return x };
  const inGroup = g => role() === 'teacher' || role() === 'admin' || (me() && g.members.includes(me().email));

  const actions = {
    signIn({ email, name }) {
      email = text(email).toLowerCase();
      let u = db.users.find(x => x.email === email);
      if (!u) { u = { email, name: text(name), role: 'learner' }; db.users.push(u) } // new accounts are ALWAYS learners
      db.me = email;
    },
    signOut() { db.me = null },
    join({ id }) { const u = need('learner'), g = find('groups', id); if (!g.members.includes(u.email)) g.members.push(u.email) },
    message({ id, body }) {
      const u = need('learner'), g = find('groups', id);
      if (!inGroup(g)) throw new Error('Join the group first.');
      db.messages.push({ group: g.id, by: u.name, body: text(body) });
    },
    submit({ type, title, url }) {
      const u = need('learner');
      url = link(url);
      if (type === 'video' && !ytId(url)) throw new Error('Please paste a YouTube link.');
      const status = u.role === 'admin' ? 'approved' : 'pending';
      db.posts.push({ id: ++db.n, type: type === 'video' ? 'video' : 'material', title: text(title), url, by: u.email, status });
      if (status === 'pending') db.users.filter(x => x.role === 'admin').forEach(a => note(a.email, 'New item waiting for review: ' + title));
    },
    review({ id, status }) {
      need('admin');
      const p = find('posts', id);
      p.status = status === 'approved' ? 'approved' : 'rejected';
      note(p.by, `Your item "${p.title}" was ${p.status}.`);
    },
    addTask({ group, title }) {
      need('teacher');
      const g = find('groups', group);
      db.tasks.push({ id: ++db.n, group: g.id, title: text(title) });
      g.members.forEach(e => note(e, 'New assignment: ' + title));
    },
    answer({ id, body }) {
      const u = need('learner'), t = find('tasks', id);
      if (!find('groups', t.group).members.includes(u.email)) throw new Error('This assignment is for another group.');
      if (db.answers.some(a => a.task === t.id && a.by === u.email)) throw new Error('You already submitted this.');
      db.answers.push({ id: ++db.n, task: t.id, by: u.email, body: text(body), feedback: '' });
      db.users.filter(x => x.role !== 'learner').forEach(x => note(x.email, u.name + ' submitted: ' + t.title));
    },
    feedback({ id, body }) { need('teacher'); const a = find('answers', id); a.feedback = text(body); note(a.by, 'Your teacher replied to your assignment.') },
    setRole({ email, role: r }) {
      const boss = need('admin');
      const u = db.users.find(x => x.email === text(email).toLowerCase());
      if (!u) throw new Error('That person must sign up first.');
      if (u.email === boss.email) throw new Error('You cannot change your own role.');
      u.role = r === 'teacher' ? 'teacher' : 'learner';
      note(u.email, 'Your role is now ' + u.role + '.');
    },
    addGroup({ name }) { need('admin'); db.groups.push({ id: ++db.n, name: text(name), members: [] }) },
    addEvent({ title, when }) { need('admin'); db.events.push({ id: ++db.n, title: text(title), when: text(when), going: [] }) },
    going({ id }) { const u = need('learner'), e = find('events', id); if (!e.going.includes(u.email)) e.going.push(u.email) },
    post({ body }) { need('admin'); db.updates.unshift(text(body)) }
  };

  const store = {
    me, role, rank, inGroup, ytId,
    get db() { return db },
    do(name, data) { if (!Object.hasOwn(actions, name)) throw new Error('Unknown action'); actions[name](data || {}); save() }
  };
  if (typeof module !== 'undefined') module.exports = store; else root.store = store;
})(typeof window !== 'undefined' ? window : globalThis);
