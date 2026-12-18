const request = require('supertest');
const db = require('./helpers/db');
const createApp = require('../src/app');

const app = createApp();
const api = () => request(app);

beforeAll(db.connect);
afterEach(db.clear);
afterAll(db.close);

/** Registers a user and returns { token, user, auth } where auth is the header value. */
async function registerUser(name, email = `${name.toLowerCase()}@test.com`) {
  const res = await api().post('/api/auth/register').send({ name, email, password: 'password123' });
  expect(res.status).toBe(201);
  return { ...res.body, auth: `Bearer ${res.body.token}` };
}

/** Alice creates a group and adds Bob and Carol. */
async function setupGroup() {
  const alice = await registerUser('Alice');
  const bob = await registerUser('Bob');
  const carol = await registerUser('Carol');

  const created = await api().post('/api/groups').set('Authorization', alice.auth).send({ name: 'Goa Trip' });
  const groupId = created.body.group.id;
  await api().post(`/api/groups/${groupId}/members`).set('Authorization', alice.auth).send({ email: bob.user.email });
  await api().post(`/api/groups/${groupId}/members`).set('Authorization', alice.auth).send({ email: carol.user.email });

  return { alice, bob, carol, groupId };
}

describe('health and unknown routes', () => {
  test('GET /api/health reports db status', async () => {
    const res = await api().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'connected' });
  });

  test('unknown route returns 404 in the standard error shape', async () => {
    const res = await api().get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toMatch(/Route not found/);
  });

  test('malformed JSON returns 400', async () => {
    const res = await api().post('/api/auth/login').set('Content-Type', 'application/json').send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Malformed JSON in request body');
  });
});

describe('auth', () => {
  test('register returns a token and never exposes the password', async () => {
    const res = await api().post('/api/auth/register').send({ name: 'Alice', email: 'ALICE@Test.com ', password: 'password123' });
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toEqual({ id: expect.any(String), name: 'Alice', email: 'alice@test.com', createdAt: expect.any(String), updatedAt: expect.any(String) });
    expect(res.body.user.password).toBeUndefined();
  });

  test('register validates input', async () => {
    const res = await api().post('/api/auth/register').send({ name: '', email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
    const paths = res.body.error.details.map((d) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['body.name', 'body.email', 'body.password']));
  });

  test('duplicate email returns 409', async () => {
    await registerUser('Alice');
    const res = await api().post('/api/auth/register').send({ name: 'Other', email: 'alice@test.com', password: 'password123' });
    expect(res.status).toBe(409);
  });

  test('login works with correct credentials and fails with wrong ones', async () => {
    await registerUser('Alice');
    const ok = await api().post('/api/auth/login').send({ email: 'alice@test.com', password: 'password123' });
    expect(ok.status).toBe(200);
    expect(ok.body.user.email).toBe('alice@test.com');

    const bad = await api().post('/api/auth/login').send({ email: 'alice@test.com', password: 'wrong-password' });
    expect(bad.status).toBe(401);
    const unknown = await api().post('/api/auth/login').send({ email: 'ghost@test.com', password: 'password123' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.message).toBe(bad.body.error.message);
  });

  test('GET /me requires a valid token', async () => {
    const alice = await registerUser('Alice');
    expect((await api().get('/api/auth/me')).status).toBe(401);
    expect((await api().get('/api/auth/me').set('Authorization', 'Bearer garbage')).status).toBe(401);

    const res = await api().get('/api/auth/me').set('Authorization', alice.auth);
    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe('Alice');
  });
});

describe('groups and members', () => {
  test('creator is the first member; group shows up in their list', async () => {
    const alice = await registerUser('Alice');
    const res = await api().post('/api/groups').set('Authorization', alice.auth).send({ name: '  Flat 4B ', description: 'Rent and bills' });
    expect(res.status).toBe(201);
    expect(res.body.group).toMatchObject({ name: 'Flat 4B', description: 'Rent and bills', createdBy: alice.user.id });
    expect(res.body.group.members).toEqual([expect.objectContaining({ id: alice.user.id, name: 'Alice' })]);

    const list = await api().get('/api/groups').set('Authorization', alice.auth);
    expect(list.body.groups).toHaveLength(1);
  });

  test('group name is required', async () => {
    const alice = await registerUser('Alice');
    const res = await api().post('/api/groups').set('Authorization', alice.auth).send({ name: '   ' });
    expect(res.status).toBe(400);
  });

  test('non-members get 403, invalid ids get 400, missing groups get 404', async () => {
    const { groupId } = await setupGroup();
    const outsider = await registerUser('Mallory');

    expect((await api().get(`/api/groups/${groupId}`).set('Authorization', outsider.auth)).status).toBe(403);
    expect((await api().get('/api/groups/not-an-id').set('Authorization', outsider.auth)).status).toBe(400);
    expect((await api().get('/api/groups/507f1f77bcf86cd799439011').set('Authorization', outsider.auth)).status).toBe(404);
  });

  test('adding members: unknown email 404, duplicate 409', async () => {
    const { alice, bob, groupId } = await setupGroup();
    const unknown = await api().post(`/api/groups/${groupId}/members`).set('Authorization', alice.auth).send({ email: 'nobody@test.com' });
    expect(unknown.status).toBe(404);
    const dup = await api().post(`/api/groups/${groupId}/members`).set('Authorization', alice.auth).send({ email: bob.user.email });
    expect(dup.status).toBe(409);
  });

  test('only the creator can delete a group, and its data is removed', async () => {
    const { alice, bob, groupId } = await setupGroup();
    expect((await api().delete(`/api/groups/${groupId}`).set('Authorization', bob.auth)).status).toBe(403);
    expect((await api().delete(`/api/groups/${groupId}`).set('Authorization', alice.auth)).status).toBe(204);
    expect((await api().get(`/api/groups/${groupId}`).set('Authorization', alice.auth)).status).toBe(404);
  });

  test('members with unsettled balances cannot be removed', async () => {
    const { alice, bob, groupId } = await setupGroup();
    await api()
      .post(`/api/groups/${groupId}/expenses`)
      .set('Authorization', alice.auth)
      .send({ description: 'Taxi', amount: 1000, paidBy: alice.user.id, splitType: 'equal', participants: [alice.user.id, bob.user.id] });

    const blocked = await api().delete(`/api/groups/${groupId}/members/${bob.user.id}`).set('Authorization', alice.auth);
    expect(blocked.status).toBe(409);

    await api()
      .post(`/api/groups/${groupId}/settlements`)
      .set('Authorization', bob.auth)
      .send({ from: bob.user.id, to: alice.user.id, amount: 500 });

    const ok = await api().delete(`/api/groups/${groupId}/members/${bob.user.id}`).set('Authorization', alice.auth);
    expect(ok.status).toBe(200);
    expect(ok.body.group.members.map((m) => m.id)).not.toContain(bob.user.id);
  });

  test("history involving a former member is locked so their balance can't reopen", async () => {
    const { alice, bob, groupId } = await setupGroup();
    const expense = await api()
      .post(`/api/groups/${groupId}/expenses`)
      .set('Authorization', alice.auth)
      .send({ description: 'Taxi', amount: 1000, paidBy: alice.user.id, splitType: 'equal', participants: [alice.user.id, bob.user.id] });
    const payment = await api()
      .post(`/api/groups/${groupId}/settlements`)
      .set('Authorization', bob.auth)
      .send({ from: bob.user.id, to: alice.user.id, amount: 500 });
    expect((await api().delete(`/api/groups/${groupId}/members/${bob.user.id}`).set('Authorization', bob.auth)).status).toBe(200);

    const expenseId = expense.body.expense.id;
    const del = await api().delete(`/api/groups/${groupId}/expenses/${expenseId}`).set('Authorization', alice.auth);
    expect(del.status).toBe(409);
    const edit = await api()
      .put(`/api/groups/${groupId}/expenses/${expenseId}`)
      .set('Authorization', alice.auth)
      .send({ description: 'Taxi', amount: 1000, paidBy: alice.user.id, splitType: 'equal', participants: [alice.user.id] });
    expect(edit.status).toBe(409);
    const delPayment = await api().delete(`/api/groups/${groupId}/settlements/${payment.body.settlement.id}`).set('Authorization', alice.auth);
    expect(delPayment.status).toBe(409);

    const bal = await api().get(`/api/groups/${groupId}/balances`).set('Authorization', alice.auth);
    // Bob has left with a zero balance, so he no longer appears; everyone left is settled.
    expect(bal.body.balances.map((b) => b.user.id)).not.toContain(bob.user.id);
    bal.body.balances.forEach((b) => expect(b.net).toBe(0));
  });

  test('members can leave but cannot remove others; creator cannot be removed', async () => {
    const { alice, bob, carol, groupId } = await setupGroup();
    expect((await api().delete(`/api/groups/${groupId}/members/${carol.user.id}`).set('Authorization', bob.auth)).status).toBe(403);
    expect((await api().delete(`/api/groups/${groupId}/members/${alice.user.id}`).set('Authorization', alice.auth)).status).toBe(400);
    expect((await api().delete(`/api/groups/${groupId}/members/${bob.user.id}`).set('Authorization', bob.auth)).status).toBe(200);
  });
});

describe('expenses and balances', () => {
  test('equal split distributes leftover paise and balances add up', async () => {
    const { alice, bob, carol, groupId } = await setupGroup();
    const res = await api()
      .post(`/api/groups/${groupId}/expenses`)
      .set('Authorization', bob.auth)
      .send({
        description: 'Dinner',
        amount: 1000,
        paidBy: alice.user.id,
        splitType: 'equal',
        participants: [alice.user.id, bob.user.id, carol.user.id],
      });

    expect(res.status).toBe(201);
    expect(res.body.expense.paidBy).toMatchObject({ id: alice.user.id, name: 'Alice' });
    expect(res.body.expense.splits.map((s) => s.amount)).toEqual([334, 333, 333]);
    expect(res.body.expense.splits[1].user).toMatchObject({ id: bob.user.id, name: 'Bob' });

    const bal = await api().get(`/api/groups/${groupId}/balances`).set('Authorization', carol.auth);
    expect(bal.status).toBe(200);
    const net = Object.fromEntries(bal.body.balances.map((b) => [b.user.name, b.net]));
    expect(net).toEqual({ Alice: 666, Bob: -333, Carol: -333 });
    expect(bal.body.suggestedSettlements).toEqual(
      expect.arrayContaining([
        { from: expect.objectContaining({ name: 'Bob' }), to: expect.objectContaining({ name: 'Alice' }), amount: 333 },
        { from: expect.objectContaining({ name: 'Carol' }), to: expect.objectContaining({ name: 'Alice' }), amount: 333 },
      ])
    );
  });

  test('exact split must add up to the amount', async () => {
    const { alice, bob, groupId } = await setupGroup();
    const res = await api()
      .post(`/api/groups/${groupId}/expenses`)
      .set('Authorization', alice.auth)
      .send({
        description: 'Groceries',
        amount: 1000,
        paidBy: alice.user.id,
        splitType: 'exact',
        splits: [{ user: alice.user.id, amount: 600 }, { user: bob.user.id, amount: 300 }],
      });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0]).toMatchObject({ path: 'body.splits' });
  });

  test('exact split saves the given amounts and drops zero shares', async () => {
    const { alice, bob, carol, groupId } = await setupGroup();
    const res = await api()
      .post(`/api/groups/${groupId}/expenses`)
      .set('Authorization', alice.auth)
      .send({
        description: 'Groceries',
        amount: 1000,
        paidBy: bob.user.id,
        splitType: 'exact',
        splits: [
          { user: alice.user.id, amount: 700 },
          { user: bob.user.id, amount: 300 },
          { user: carol.user.id, amount: 0 },
        ],
      });
    expect(res.status).toBe(201);
    expect(res.body.expense.splits).toHaveLength(2);
  });

  test('rejects non-integer, negative and non-member amounts/people', async () => {
    const { alice, groupId } = await setupGroup();
    const outsider = await registerUser('Mallory');
    const base = { description: 'X', paidBy: alice.user.id, splitType: 'equal', participants: [alice.user.id] };

    const post = (body) => api().post(`/api/groups/${groupId}/expenses`).set('Authorization', alice.auth).send(body);
    expect((await post({ ...base, amount: 10.5 })).status).toBe(400);
    expect((await post({ ...base, amount: -100 })).status).toBe(400);
    expect((await post({ ...base, amount: '100' })).status).toBe(400);
    expect((await post({ ...base, amount: 100, participants: [] })).status).toBe(400);
    expect((await post({ ...base, amount: 100, participants: [alice.user.id, alice.user.id] })).status).toBe(400);
    expect((await post({ ...base, amount: 100, paidBy: outsider.user.id })).status).toBe(400);
    expect((await post({ ...base, amount: 100, participants: [outsider.user.id] })).status).toBe(400);
    expect((await post({ ...base, amount: 100, splitType: 'percent' })).status).toBe(400);
  });

  test('update and delete an expense; balances follow', async () => {
    const { alice, bob, groupId } = await setupGroup();
    const created = await api()
      .post(`/api/groups/${groupId}/expenses`)
      .set('Authorization', alice.auth)
      .send({ description: 'Cab', amount: 600, paidBy: alice.user.id, splitType: 'equal', participants: [alice.user.id, bob.user.id] });
    const expenseId = created.body.expense.id;

    const updated = await api()
      .put(`/api/groups/${groupId}/expenses/${expenseId}`)
      .set('Authorization', bob.auth)
      .send({ description: 'Cab (fixed)', amount: 800, paidBy: alice.user.id, splitType: 'equal', participants: [alice.user.id, bob.user.id] });
    expect(updated.status).toBe(200);
    expect(updated.body.expense).toMatchObject({ description: 'Cab (fixed)', amount: 800 });

    let bal = await api().get(`/api/groups/${groupId}/balances`).set('Authorization', alice.auth);
    expect(bal.body.balances.find((b) => b.user.id === bob.user.id).net).toBe(-400);

    expect((await api().delete(`/api/groups/${groupId}/expenses/${expenseId}`).set('Authorization', alice.auth)).status).toBe(204);
    expect((await api().delete(`/api/groups/${groupId}/expenses/${expenseId}`).set('Authorization', alice.auth)).status).toBe(404);

    bal = await api().get(`/api/groups/${groupId}/balances`).set('Authorization', alice.auth);
    bal.body.balances.forEach((b) => expect(b.net).toBe(0));
    expect(bal.body.suggestedSettlements).toEqual([]);
  });

  test('an expense from another group cannot be reached through this group', async () => {
    const { alice, groupId } = await setupGroup();
    const other = await api().post('/api/groups').set('Authorization', alice.auth).send({ name: 'Other' });
    const otherExpense = await api()
      .post(`/api/groups/${other.body.group.id}/expenses`)
      .set('Authorization', alice.auth)
      .send({ description: 'X', amount: 100, paidBy: alice.user.id, splitType: 'equal', participants: [alice.user.id] });

    const res = await api().delete(`/api/groups/${groupId}/expenses/${otherExpense.body.expense.id}`).set('Authorization', alice.auth);
    expect(res.status).toBe(404);
  });

  test('outsiders cannot list expenses', async () => {
    const { groupId } = await setupGroup();
    const outsider = await registerUser('Mallory');
    expect((await api().get(`/api/groups/${groupId}/expenses`).set('Authorization', outsider.auth)).status).toBe(403);
  });
});

describe('settlements', () => {
  test('recording the suggested payments settles the group', async () => {
    const { alice, bob, carol, groupId } = await setupGroup();
    await api()
      .post(`/api/groups/${groupId}/expenses`)
      .set('Authorization', alice.auth)
      .send({ description: 'Hotel', amount: 9000, paidBy: alice.user.id, splitType: 'equal', participants: [alice.user.id, bob.user.id, carol.user.id] });
    await api()
      .post(`/api/groups/${groupId}/expenses`)
      .set('Authorization', bob.auth)
      .send({ description: 'Fuel', amount: 1500, paidBy: bob.user.id, splitType: 'equal', participants: [bob.user.id, carol.user.id] });

    const before = await api().get(`/api/groups/${groupId}/balances`).set('Authorization', alice.auth);
    for (const p of before.body.suggestedSettlements) {
      const res = await api()
        .post(`/api/groups/${groupId}/settlements`)
        .set('Authorization', alice.auth)
        .send({ from: p.from.id, to: p.to.id, amount: p.amount, note: 'UPI' });
      expect(res.status).toBe(201);
    }

    const after = await api().get(`/api/groups/${groupId}/balances`).set('Authorization', alice.auth);
    after.body.balances.forEach((b) => expect(b.net).toBe(0));
    expect(after.body.suggestedSettlements).toEqual([]);

    const list = await api().get(`/api/groups/${groupId}/settlements`).set('Authorization', carol.auth);
    expect(list.body.settlements.length).toBe(before.body.suggestedSettlements.length);
    expect(list.body.settlements[0].from).toEqual(expect.objectContaining({ name: expect.any(String) }));
  });

  test('validates settlements', async () => {
    const { alice, bob, groupId } = await setupGroup();
    const outsider = await registerUser('Mallory');
    const post = (body) => api().post(`/api/groups/${groupId}/settlements`).set('Authorization', alice.auth).send(body);

    expect((await post({ from: alice.user.id, to: alice.user.id, amount: 100 })).status).toBe(400);
    expect((await post({ from: alice.user.id, to: bob.user.id, amount: 0 })).status).toBe(400);
    expect((await post({ from: alice.user.id, to: outsider.user.id, amount: 100 })).status).toBe(400);
  });

  test('deleting a settlement restores the balance', async () => {
    const { alice, bob, groupId } = await setupGroup();
    const s = await api()
      .post(`/api/groups/${groupId}/settlements`)
      .set('Authorization', alice.auth)
      .send({ from: alice.user.id, to: bob.user.id, amount: 250 });
    expect((await api().delete(`/api/groups/${groupId}/settlements/${s.body.settlement.id}`).set('Authorization', alice.auth)).status).toBe(204);

    const bal = await api().get(`/api/groups/${groupId}/balances`).set('Authorization', alice.auth);
    bal.body.balances.forEach((b) => expect(b.net).toBe(0));
  });
});
