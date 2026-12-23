// The "Today" screen: open tasks, chores and coming charges from "היום שלי", "שנינו" and "בקבוע".
// Read only: nothing here writes to the other apps' data. Signing in is separate from the other apps,
// because Android does not let one app read another app's session.
(function (root) {
'use strict';

// Public client keys, the same ones that ship inside the apps themselves. Access is limited by each server's rules.
const SUPA_URL = 'https://kfwjenyihmnjjbdnqcvs.supabase.co';       // שנינו + בקבוע (one account for both)
const SUPA_KEY = 'sb_publishable_eOKktU0OotpClK3YePwLFg_9HUpNqel';
const FB_KEY = 'AIzaSyBcSXMgvI_d28gKkt_n-oqAiqrZLyRF2dY';          // היום שלי
const FB_DOC = 'https://firestore.googleapis.com/v1/projects/sport-cfddd/databases/(default)/documents/users/';

const SOON_DAYS = 7;     // tasks and chores this far ahead
const CHARGE_DAYS = 14;  // charges this far ahead (as in בקבוע)

// ---------- Dates (local time of the phone) ----------
const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const parseDate = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const isoDate = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const daysFrom = (today, d) => Math.round((startOfDay(d) - today) / 86400000);
const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
const clock = d => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');

const CYCLE_MONTHS = { monthly: 1, bimonthly: 2, quarterly: 3, yearly: 12 };
function addCycle(d, cycle) {
  const r = new Date(d);
  if (cycle === 'weekly') { r.setDate(r.getDate() + 7); return r; }
  const day = r.getDate();
  r.setDate(1); r.setMonth(r.getMonth() + (CYCLE_MONTHS[cycle] || 1));
  r.setDate(Math.min(day, daysInMonth(r.getFullYear(), r.getMonth())));
  return r;
}

const SYMBOL = { ILS: '₪', USD: '$', EUR: '€' };
const money = (n, cur) => (SYMBOL[cur] || '₪') + Number(n).toLocaleString('he-IL', { maximumFractionDigits: 2 });

// ---------- What each app's data means today ----------
// Every item: { app, kind, title, date (or null), time, who, amount, note }

/** היום שלי: the task list as that app saves it. Open tasks up to a week ahead, and the undated ones. */
function taskItems(tasks, today) {
  return (Array.isArray(tasks) ? tasks : []).filter(t => t && !t.done).map(t => {
    const due = t.due ? new Date(t.due) : null;
    return { app: 'goals', kind: 'task', title: t.title || '', date: due && startOfDay(due), time: due && t.hasTime ? clock(due) : '' };
  }).filter(i => !i.date || daysFrom(today, i.date) <= SOON_DAYS);
}

/** שנינו, chores: everything due up to a week ahead. Chores without a date are left out. */
function choreItems(chores, members, myId, today) {
  const names = new Map((members || []).map(m => [m.user_id, m.display_name]));
  return (chores || []).filter(c => c.next_due).map(c => {
    const done = c.times_per_day > 1 && c.done_day === isoDate(today) ? c.done_today : 0;
    return {
      app: 'yachad', kind: 'chore', title: c.name, date: parseDate(c.next_due),
      time: c.due_time ? c.due_time.slice(0, 5) : '',
      who: !c.assigned_to ? 'של שנינו' : c.assigned_to === myId ? 'התור שלי' : 'התור של ' + (names.get(c.assigned_to) || 'בן/בת הזוג'),
      note: c.times_per_day > 1 ? done + ' מתוך ' + c.times_per_day + ' היום' : '',
    };
  }).filter(i => daysFrom(today, i.date) <= SOON_DAYS);
}

/** When a bill of שנינו is next to be paid (the same rule as in that app). */
function billDue(bill, today) {
  const paid = bill.last_paid_month ? parseDate(bill.last_paid_month) : null;
  const paidThisMonth = paid && paid >= new Date(today.getFullYear(), today.getMonth(), 1);
  const month = new Date(today.getFullYear(), today.getMonth() + (paidThisMonth ? 1 : 0), 1);
  month.setDate(Math.min(bill.due_day, daysInMonth(month.getFullYear(), month.getMonth())));
  return month;
}
function billItems(bills, today) {
  return (bills || []).map(b => ({
    app: 'yachad', kind: 'charge', title: b.title, date: billDue(b, today), time: '',
    amount: b.amount == null ? '' : money(b.amount, 'ILS'),
  })).filter(i => daysFrom(today, i.date) <= CHARGE_DAYS);
}

/** בקבוע: the next charge. A date that passed is rolled forward for display only (the app itself saves it). */
function chargeItems(subs, today) {
  return (subs || []).filter(s => s.active !== false && s.next_charge).map(s => {
    let d = parseDate(s.next_charge);
    if (!s.is_trial) while (d < today) d = addCycle(d, s.billing_cycle);
    return {
      app: 'minuyim', kind: 'charge', title: s.name, date: d, time: '',
      amount: (s.amount_variable ? '~' : '') + money(s.amount, s.currency),
      note: s.is_trial ? 'סוף תקופת ניסיון' : '',
    };
  }).filter(i => daysFrom(today, i.date) <= CHARGE_DAYS);
}

const GROUPS = ['באיחור', 'היום', 'מחר', 'בשבוע הקרוב', 'בהמשך', 'בלי תאריך'];
function groupItems(items, today) {
  const groupOf = i => {
    if (!i.date) return 5;
    const n = daysFrom(today, i.date);
    return n < 0 ? 0 : n === 0 ? 1 : n === 1 ? 2 : n <= SOON_DAYS ? 3 : 4;
  };
  const sorted = items.slice().sort((a, b) =>
    (a.date ? +a.date : Infinity) - (b.date ? +b.date : Infinity) ||
    (a.time || '99').localeCompare(b.time || '99') || a.title.localeCompare(b.title, 'he'));
  return GROUPS.map((name, g) => ({ name, items: sorted.filter(i => groupOf(i) === g) })).filter(g => g.items.length);
}

// ---------- Signing in and reading ----------
class SignedOut extends Error {}

function createClient(storage, http) {
  const get = k => { try { return JSON.parse(storage.getItem('home.' + k)); } catch (e) { return null; } };
  const put = (k, v) => v == null ? storage.removeItem('home.' + k) : storage.setItem('home.' + k, JSON.stringify(v));

  async function call(url, options) {
    const r = await http(url, Object.assign({ cache: 'no-store' }, options));
    const text = await r.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch (e) {}
    if (!r.ok) {
      const err = new Error((body && (body.error_code || body.msg || body.error_description || (body.error && body.error.message))) || 'HTTP ' + r.status);
      err.status = r.status;
      throw err;
    }
    return body;
  }
  const json = (body, headers) => ({ method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers), body: JSON.stringify(body) });

  // One entry per account: how to sign in, and how to renew the session.
  const accounts = {
    supa: {
      async signIn(email, password) {
        const j = await call(SUPA_URL + '/auth/v1/token?grant_type=password', json({ email, password }, { apikey: SUPA_KEY }));
        return { token: j.access_token, refresh: j.refresh_token, exp: Date.now() + j.expires_in * 1000 - 60000, uid: j.user.id, email };
      },
      async renew(s) {
        const j = await call(SUPA_URL + '/auth/v1/token?grant_type=refresh_token', json({ refresh_token: s.refresh }, { apikey: SUPA_KEY }));
        return Object.assign({}, s, { token: j.access_token, refresh: j.refresh_token, exp: Date.now() + j.expires_in * 1000 - 60000 });
      },
    },
    fb: {
      async signIn(email, password) {
        const j = await call('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + FB_KEY, json({ email, password, returnSecureToken: true }));
        return { token: j.idToken, refresh: j.refreshToken, exp: Date.now() + j.expiresIn * 1000 - 60000, uid: j.localId, email };
      },
      async renew(s) {
        const j = await call('https://securetoken.googleapis.com/v1/token?key=' + FB_KEY, {
          method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(s.refresh),
        });
        return Object.assign({}, s, { token: j.id_token, refresh: j.refresh_token, exp: Date.now() + j.expires_in * 1000 - 60000 });
      },
    },
  };

  const session = name => get('auth.' + name);

  async function signIn(name, email, password) {
    put('auth.' + name, await accounts[name].signIn(email, password));
    put('today.' + name, null);
  }

  function signOut(name) {
    const s = session(name);
    put('auth.' + name, null);
    put('today.' + name, null);
    // scope=local: end only this app's session, so שנינו and בקבוע stay signed in.
    if (name === 'supa' && s) call(SUPA_URL + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: SUPA_KEY, Authorization: 'Bearer ' + s.token } }).catch(() => {});
  }

  async function fresh(name) {
    const s = session(name);
    if (!s) throw new SignedOut();
    if (Date.now() < s.exp) return s;
    let next;
    try {
      next = await accounts[name].renew(s);
    } catch (e) {
      // The server refused the session (password changed, account deleted). A network error keeps it.
      if (e.status >= 400 && e.status < 500 && e.status !== 429) { put('auth.' + name, null); put('today.' + name, null); throw new SignedOut(); }
      throw e;
    }
    if (!session(name)) throw new SignedOut(); // signed out while we were renewing
    put('auth.' + name, next);
    return next;
  }

  const readers = {
    async supa(s) {
      const rows = q => call(SUPA_URL + '/rest/v1/' + q, { headers: { apikey: SUPA_KEY, Authorization: 'Bearer ' + s.token } });
      const [chores, bills, members, subs] = await Promise.all([
        rows('chores?select=name,next_due,due_time,assigned_to,times_per_day,done_today,done_day'),
        rows('bills?select=title,amount,due_day,last_paid_month'),
        rows('members?select=user_id,display_name'),
        rows('minuyim_subscriptions?select=name,amount,amount_variable,currency,billing_cycle,next_charge,is_trial,active&active=eq.true'),
      ]);
      return { chores, bills, members, subs, uid: s.uid };
    },
    async fb(s) {
      try {
        const doc = await call(FB_DOC + encodeURIComponent(s.uid), { headers: { Authorization: 'Bearer ' + s.token } });
        const field = doc.fields && doc.fields.tasks;
        return { tasks: JSON.parse((field && field.stringValue) || '[]') };
      } catch (e) {
        if (e.status === 404) return { tasks: [], empty: true }; // היום שלי never synced to this account
        throw e;
      }
    },
  };

  /** Reads one account. The last answer is kept, to show something without a connection. */
  async function load(name) {
    const s = await fresh(name);
    const data = await readers[name](s);
    const now = session(name);
    if (!now || now.uid !== s.uid) throw new SignedOut();
    put('today.' + name, { at: Date.now(), data });
    return data;
  }

  return { session, signIn, signOut, load, cached: name => get('today.' + name) };
}

function itemsFrom(supa, fb, now) {
  const today = startOfDay(now);
  return [].concat(
    fb ? taskItems(fb.tasks, today) : [],
    supa ? choreItems(supa.chores, supa.members, supa.uid, today) : [],
    supa ? billItems(supa.bills, today) : [],
    supa ? chargeItems(supa.subs, today) : []);
}

const api = { createClient, SignedOut, itemsFrom, groupItems, taskItems, choreItems, billDue, billItems, chargeItems, addCycle, parseDate, daysFrom, startOfDay };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Today = api;
})(this);
