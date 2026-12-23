const test = require('node:test');
const assert = require('node:assert');
const T = require('../android/app/src/main/assets/today.js');

const today = new Date(2026, 11, 23);
const titles = items => items.map(i => i.title);
const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');

test('tasks: open ones up to a week ahead, and undated', () => {
  const at = (d, h = 9) => new Date(2026, 11, d, h).getTime();
  const items = T.taskItems([
    { title: 'late', due: at(20) }, { title: 'today', due: at(23, 17), hasTime: true },
    { title: 'edge', due: at(30, 23) }, { title: 'far', due: at(31) },
    { title: 'done', due: at(23), done: true }, { title: 'undated', due: null },
  ], today);
  assert.deepStrictEqual(titles(items), ['late', 'today', 'edge', 'undated']);
  assert.strictEqual(items[1].time, '17:00');
});

test('chores: whose turn, repeats per day, undated left out', () => {
  const members = [{ user_id: 'me', display_name: 'א' }, { user_id: 'you', display_name: 'ב' }];
  const items = T.choreItems([
    { name: 'mine', next_due: '2026-12-23', assigned_to: 'me', times_per_day: 1 },
    { name: 'theirs', next_due: '2026-12-22', due_time: '18:30:00', assigned_to: 'you', times_per_day: 1 },
    { name: 'both', next_due: '2026-12-23', assigned_to: null, times_per_day: 3, done_today: 2, done_day: '2026-12-23' },
    { name: 'undated', next_due: null }, { name: 'far', next_due: '2027-01-05' },
  ], members, 'me', today);
  assert.deepStrictEqual(items.map(i => i.who), ['התור שלי', 'התור של ב', 'של שנינו']);
  assert.strictEqual(items[1].time, '18:30');
  assert.strictEqual(items[2].note, '2 מתוך 3 היום');
});

test('bills: paid month, overdue, short months', () => {
  assert.strictEqual(iso(T.billDue({ due_day: 10 }, today)), '2026-12-10');
  assert.strictEqual(iso(T.billDue({ due_day: 10, last_paid_month: '2026-12-01' }, today)), '2027-1-10');
  assert.strictEqual(iso(T.billDue({ due_day: 10, last_paid_month: '2026-11-01' }, today)), '2026-12-10');
  assert.strictEqual(iso(T.billDue({ due_day: 31, last_paid_month: '2027-01-01' }, new Date(2027, 0, 5))), '2027-2-28');
});

test('charges: passed dates roll forward, ended trials stay, amounts', () => {
  const items = T.chargeItems([
    { name: 'monthly', next_charge: '2026-11-25', billing_cycle: 'monthly', amount: '54.90', currency: 'ILS', active: true },
    { name: 'trial', next_charge: '2026-12-20', billing_cycle: 'monthly', amount: 20, currency: 'USD', is_trial: true, active: true },
    { name: 'about', next_charge: '2027-01-01', billing_cycle: 'yearly', amount: 300, amount_variable: true, currency: 'ILS', active: true },
    { name: 'paused', next_charge: '2026-12-24', billing_cycle: 'monthly', amount: 1, active: false },
    { name: 'far', next_charge: '2027-02-01', billing_cycle: 'monthly', amount: 1, active: true },
  ], today);
  assert.deepStrictEqual(titles(items), ['monthly', 'trial', 'about']);
  assert.strictEqual(iso(items[0].date), '2026-12-25');
  assert.strictEqual(items[0].amount, '₪54.9');
  assert.strictEqual(items[1].amount, '$20');
  assert.strictEqual(items[2].amount, '~₪300');
});

test('groups by how soon, in order', () => {
  const item = (title, d) => ({ title, date: d && new Date(2026, 11, d), time: '' });
  const groups = T.groupItems([item('later', 36), item('none', null), item('late', 1), item('week', 30), item('tomorrow', 24), item('today', 23)], today);
  assert.deepStrictEqual(groups.map(g => titles(g.items)[0]), ['late', 'today', 'tomorrow', 'week', 'later', 'none']);
});

// ---------- the client, against a fake server ----------
function fake(handler) {
  const data = new Map();
  const storage = { getItem: k => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
  const calls = [];
  const http = async (url, options = {}) => {
    calls.push(url);
    const [status, body] = handler(url, options);
    return { ok: status < 300, status, text: async () => JSON.stringify(body) };
  };
  return { client: T.createClient(storage, http), calls, data };
}
const signedIn = [200, { access_token: 'a', refresh_token: 'r', expires_in: 3600, user: { id: 'me' } }];

test('signs in without keeping the password; sign-out is local and clears the data', async () => {
  const { client, calls, data } = fake(url => url.includes('/auth/') ? signedIn : [200, []]);
  await client.signIn('supa', 'a@example.com', 'secret-password');
  await client.load('supa');
  assert.ok(![...data.values()].join().includes('secret-password'));
  client.signOut('supa');
  assert.strictEqual(data.size, 0);
  assert.ok(calls.at(-1).endsWith('/logout?scope=local'));
});

test('a refused renewal signs out, a server error does not', async () => {
  for (const [status, stays] of [[400, false], [500, true], [429, true]]) {
    let expired = true;
    const { client } = fake(url => url.includes('grant_type=password')
      ? [200, { ...signedIn[1], expires_in: expired ? 0 : 3600 }] : [status, { msg: 'x' }]);
    await client.signIn('supa', 'a@example.com', 'p');
    await assert.rejects(client.load('supa'));
    assert.strictEqual(!!client.session('supa'), stays, String(status));
  }
});

test('an account that never synced tasks reads as empty', async () => {
  const { client } = fake(url => url.includes('identitytoolkit')
    ? [200, { idToken: 'a', refreshToken: 'r', expiresIn: '3600', localId: 'me' }] : [404, {}]);
  await client.signIn('fb', 'a@example.com', 'p');
  assert.deepStrictEqual(await client.load('fb'), { tasks: [], empty: true });
});
