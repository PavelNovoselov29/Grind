// =============================================================
//  OWNER — kdo je „majitel" téhle instalace.
//
//  V appce je jedna věc, která nepatří všem: připravený import 17 cviků
//  s konkrétními váhami (lib/starterGoals.js). Jsou to Pavlova čísla,
//  ne obecný startovní balíček — cizí uživatel by si jimi přepsal
//  vlastní milníky a nedávalo by mu to žádný smysl.
//
//  Proto se import ukazuje jen majitelskému účtu. Seznam e-mailů jde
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
