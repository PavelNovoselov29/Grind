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
  // Bez limitu čekal pool na spojení donekonečna: když Neon nebyl k dispozici,
  // server se zasekl už při startu (ensureSchema) a Render držel požadavky
  // otevřené bez jediné odpovědi — appka pak „visela" místo chybové hlášky.
  connectionTimeoutMillis: 10000,
  // Neon uspává compute a nečinná spojení zavírá sám. Pustíme je dřív my,
  // ať pool nepodává mrtvé spojení dalšímu dotazu.
  idleTimeoutMillis: 30000,
  keepAlive: true,
})

// Když DB zavře nečinné spojení, pool vyhodí 'error'. Bez posluchače je to
// nezachycená výjimka a celý Node proces spadne — přesně ty opakované pády.
// Spojení se z poolu vyřadí samo, stačí to zalogovat.
pool.on('error', (err) => {
  console.warn('Spojení s DB spadlo (pool ho vyřadí):', err.message)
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
