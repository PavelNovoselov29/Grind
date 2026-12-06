// =============================================================
//  OWNER — kdo je „majitel" téhle instalace.
//
//  V appce jsou věci, které nepatří všem: Pavlův split Upper/Lower
//  a známé plné zásobníky strojů v jeho posilovně (předvyplní se, když
//  se u stroje nastavuje zásobník kvůli rankům). Cizímu uživateli by
//  čísla z cizí posilovny nedávala smysl.
//
//  Proto je to jen pro majitelský účet. Seznam e-mailů jde
//  přebít proměnnou VITE_OWNER_EMAILS (čárkami oddělený seznam), aby
//  se kvůli jinému e-mailu nemusel měnit kód.
// =============================================================
const FALLBACK = ['pnovos690@gmail.com']

const CONFIGURED = (import.meta.env.VITE_OWNER_EMAILS || '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean)

const OWNERS = CONFIGURED.length ? CONFIGURED : FALLBACK

/** Je tenhle přihlášený uživatel majitel? Host / cizí účet = ne. */
export function isOwner(user) {
  const email = (user?.email || '').trim().toLowerCase()
  return email !== '' && OWNERS.includes(email)
}

// Plné zásobníky strojů v Pavlově posilovně (z jeho poznámek, listopad 2026).
// Jen NÁVRH do políčka — uloží se, až ho potvrdí.
const OWNER_STACKS = {
  'Machine Lateral Raise (Elbow Support)': 50,
  'Pec Deck (D-Handles)': 124,
  'Hip Adduction': 220,
}

/** Navržený plný zásobník pro majitele, jinak null. */
export function ownerStackHint(user, exercise) {
  return isOwner(user) ? OWNER_STACKS[exercise] ?? null : null
}
