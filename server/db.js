// Připojení k PostgreSQL přes connection pool.
import 'dotenv/config'
import pg from 'pg'

const { Pool } = pg

const connectionString =
  process.env.DATABASE_URL || 'postgres://postgres:grind@127.0.0.1:5432/grind'

// Cloud DB (Neon/Render) vyžaduje SSL; lokální Postgres ne. rejectUnauthorized:false
// = šifrované spojení bez ověřování CA (Neon/Render mají vlastní cert chain).
const isRemote = !/localhost|127\.0\.0\.1/.test(connectionString)

export const pool = new Pool({
  connectionString,
  ssl: isRemote ? { rejectUnauthorized: false } : false,
})

// Krátká pomůcka: query s parametry → řádky.
export async function q(text, params) {
  const res = await pool.query(text, params)
  return res.rows
}

// Jeden řádek nebo null.
export async function one(text, params) {
  const rows = await q(text, params)
  return rows[0] || null
}

// Transakce: dostane klienta, sama commitne / rollbackne.
export async function tx(fn) {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const result = await fn(client)
    await client.query('commit')
    return result
  } catch (err) {
    await client.query('rollback')
    throw err
  } finally {
    client.release()
  }
}
