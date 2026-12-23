// Runs the same five cases against a real Supabase: real sign-up, real tokens, real API.
// Needs API_URL, ANON_KEY and DB_URL, as printed by `supabase status -o env`, plus psql.
// It drops and recreates tables, so only point it at a throwaway local project.
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const { API_URL, ANON_KEY, DB_URL } = process.env
assert.match(new URL(DB_URL).hostname, /^(127\.0\.0\.1|localhost)$/, 'local databases only')

const psql = (...args) =>
  execFileSync('psql', [DB_URL, '-q', '-v', 'ON_ERROR_STOP=1', ...args], { stdio: ['ignore', 'pipe', 'inherit'] })

async function api(path, { token, body, method = body ? 'POST' : 'GET' } = {}) {
  const headers = { apikey: ANON_KEY, 'content-type': 'application/json' }
  if (token) headers.authorization = `Bearer ${token}`
  const response = await fetch(API_URL + path, { method, headers, body: body && JSON.stringify(body) })
  const text = await response.text()
  return { status: response.status, data: text ? JSON.parse(text) : null }
}

const login = { email: `alice-${Date.now()}@example.com`, password: 'correct-horse-battery' }
const signup = await api('/auth/v1/signup', { body: login })
assert.equal(signup.status, 200, JSON.stringify(signup.data))
const aliceId = signup.data.user.id

// Alice edits her own metadata through the public API, then signs in again for a new token.
const edit = await api('/auth/v1/user', {
  method: 'PUT', token: signup.data.access_token, body: { data: { org_id: 2 } },
})
assert.equal(edit.status, 200, JSON.stringify(edit.data))
const session = await api('/auth/v1/token?grant_type=password', { body: login })
const alice = session.data.access_token
assert.ok(alice, JSON.stringify(session.data))

const read = (path) => (token) => api(`/rest/v1/${path}`, { token })
const insert = (org_id) => (token) =>
  api('/rest/v1/projects', { token, body: { org_id, title: 'from the API' } })
const cases = [
  { name: '1-rls-not-enabled', attack: read('projects'), own: read('projects') },
  { name: '2-insert-any-tenant', attack: insert(2), own: insert(1), write: true },
  { name: '3-view-bypasses-rls', attack: read('project_list'), own: read('project_list') },
  { name: '4-definer-function', attack: read('rpc/org_projects?org=2'), own: read('rpc/org_projects?org=1') },
  { name: '5-user-metadata', attack: read('projects'), own: read('projects') },
]

async function load(name, version) {
  psql('-c', `drop view if exists project_list;
    drop function if exists org_projects(int);
    drop table if exists projects, org_members, orgs cascade;
    drop schema if exists private cascade`)
  psql('-f', 'base.sql', '-f', `cases/${name}/${version}.sql`)
  psql('-c', `update org_members set user_id = '${aliceId}' where org_id = 1`)
  psql('-c', "notify pgrst, 'reload schema'")
  await new Promise((done) => setTimeout(done, 2000)) // the API reloads its schema in the background
}

function reaches({ status, data }, org, write) {
  assert.notEqual(status, 404, JSON.stringify(data)) // a missing endpoint must not count as blocked
  if (write) {
    assert.ok([201, 401, 403].includes(status), `${status} ${JSON.stringify(data)}`)
    return status === 201
  }
  assert.ok([200, 401, 403].includes(status), `${status} ${JSON.stringify(data)}`)
  return status === 200 && data.some((row) => row.org_id === org)
}

for (const c of cases) {
  test(`real Supabase, ${c.name}`, async () => {
    await load(c.name, 'broken')
    assert.equal(reaches(await c.attack(alice), 2, c.write), true, 'broken version should leak')
    await load(c.name, 'fixed')
    assert.equal(reaches(await c.attack(alice), 2, c.write), false, 'fixed version should block Alice')
    assert.equal(reaches(await c.attack(), 2, c.write), false, 'fixed version should block signed-out users')
    assert.equal(reaches(await c.own(alice), 1, c.write), true, 'Alice should keep her own access')
  })
}
