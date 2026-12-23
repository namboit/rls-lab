import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const sql = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const alice = '00000000-0000-0000-0000-00000000000a'

// Every query runs as Alice, who belongs to org 1 only.
const cases = [
  { name: '1-rls-not-enabled', query: 'select org_id from projects' },
  { name: '2-insert-any-tenant', write: true,
    query: "insert into projects (org_id, title) values (2, 'planted')",
    own: "insert into projects (org_id, title) values (1, 'mine')" },
  { name: '3-view-bypasses-rls', query: 'select org_id from project_list' },
  { name: '4-definer-function', query: 'select org_id from org_projects(2)',
    own: 'select org_id from org_projects(1)' },
  { name: '5-user-metadata', query: 'select org_id from projects', metadata: { org_id: 2 } },
]

async function runAsAlice(db, query, metadata) {
  const claims = JSON.stringify({ sub: alice, user_metadata: metadata })
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [claims])
    await tx.exec('set local role authenticated')
    return tx.query(query)
  })
}

async function reachesBob(db, { query, write, metadata }) {
  try {
    const result = await runAsAlice(db, query, metadata)
    return write ? result.affectedRows > 0 : result.rows.some((row) => row.org_id === 2)
  } catch (error) {
    if (error.code === '42501') return false // Postgres refused: insufficient privilege
    throw error
  }
}

async function open(name, version) {
  const db = new PGlite()
  await db.exec(sql('stand-in.sql'))
  await db.exec(sql('base.sql'))
  await db.exec(sql(`cases/${name}/${version}.sql`))
  return db
}

for (const c of cases) {
  test(`${c.name}: broken version lets Alice reach Bob's org`, async () => {
    assert.equal(await reachesBob(await open(c.name, 'broken'), c), true)
  })
  test(`${c.name}: fixed version blocks it and Alice keeps her own access`, async () => {
    const db = await open(c.name, 'fixed')
    assert.equal(await reachesBob(db, c), false)
    const own = await runAsAlice(db, c.own ?? c.query, c.metadata)
    assert.ok(c.write ? own.affectedRows === 1 : own.rows.some((row) => row.org_id === 1))
  })
}
