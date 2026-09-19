// =============================================================
//  STARTOVNÍ CÍLE — aktuální síla a kam se chci dostat, cvik po cviku.
//  Jde o jednorázový import do milníků (viz components/LiftMilestones),
//  aby se 17 cviků nemuselo klepat do telefonu ručně. Po importu je to
//  normální uživatelská data — dá se přepsat i smazat.
//
//  `note` slouží jen jako připomínka, odkud se číslo vzalo (plný zásobník,
//  Gym Pin, rozdíl levá/pravá). Do výpočtu milníků nevstupuje.
//
//  Krok se volí podle cviku, ne paušálně: 10 kg u těžkých strojů,
//  5 kg u střední váhy, 2,5 kg u izolací — jinak by na hammer curl
//  vyšly tři milníky na deset let.
// =============================================================
export const STARTER_GOALS = [
  // ---- UPPER ----
  {
    exercise: 'Machine Lateral Raise (Elbow Support)',
    startWeight: 46.25,
    startReps: 4,
    goalWeight: 70,
    step: 2.5,
    note: 'full stack 50 kg → cíl je celý zásobník + 20 kg na Gym Pin',
  },
  {
    exercise: 'Incline Dumbbell Curl (GHD)',
    startWeight: 17.5,
    startReps: 7,
    goalWeight: 30,
    step: 2.5,
  },
  {
    exercise: 'Single-Arm Cuffed Triceps Pushdown',
    startWeight: 17,
    startReps: 6,
    goalWeight: 30,
    step: 2.5,
    note: 'levá 6 / pravá 8 — bereme slabší stranu',
  },
  {
    exercise: 'Wide-Grip Lat Pulldown',
    startWeight: 110.25,
    startReps: 6,
    goalWeight: 134,
    step: 2.5,
  },
  {
    exercise: 'Single-Arm Machine Row',
    startWeight: 71.5,
    startReps: 4,
    goalWeight: 100,
    step: 5,
    note: 'pravá 5 / levá 4 — bereme slabší stranu',
  },
  {
    exercise: 'Chest-Supported T-Bar Row',
    startWeight: 50,
    startReps: 5,
    goalWeight: 100,
    step: 5,
  },
  {
    exercise: 'Pec Deck (D-Handles)',
    startWeight: 89,
    startReps: 0,
    goalWeight: 144,
    step: 5,
    note: 'full stack 124 kg → cíl je zásobník + 20 kg na Gym Pin',
  },
  {
    exercise: 'Incline Smith Machine Press',
    startWeight: 25,
    startReps: 0,
    goalWeight: 60,
    step: 5,
    note: 'váha NA JEDNÉ STRANĚ (25 kg each side → 60 kg each side)',
  },
  {
    exercise: 'Machine Shoulder Press',
    startWeight: 25,
    startReps: 0,
    goalWeight: 60,
    step: 5,
    note: 'váha na jedné straně',
  },
  {
    exercise: 'Hammer Curl',
    startWeight: 17.5,
    startReps: 0,
    goalWeight: 30,
    step: 2.5,
  },

  // ---- LOWER ----
  {
    exercise: 'Leg Extension',
    startWeight: 87.5,
    startReps: 5,
    goalWeight: 140,
    step: 5,
  },
  {
    exercise: 'Hack Squat',
    startWeight: 150,
    startReps: 4,
    goalWeight: 240,
    step: 10,
  },
  {
    exercise: 'Lying Leg Curl',
    startWeight: 68,
    startReps: 6,
    goalWeight: 100,
    step: 5,
  },
  {
    exercise: 'Stiff-leg Deadlift',
    startWeight: 150,
    startReps: 6,
    goalWeight: 220,
    step: 10,
  },
  {
    exercise: 'Hip Adduction',
    startWeight: 212,
    startReps: 5,
    goalWeight: 280,
    step: 10,
    note: 'full stack 220 kg → cíl je zásobník + 60 kg na Gym Pin',
  },
  {
    exercise: 'Straight-Leg Calf Raise (Machine)',
    startWeight: 154,
    startReps: 6,
    goalWeight: 200,
    step: 5,
    note: 'zásobník 139 kg, zbytek na Gym Pin',
  },
  {
    exercise: 'Decline Crunch',
    startWeight: 12.5,
    startReps: 7,
    goalWeight: 30,
    step: 2.5,
  },
]
