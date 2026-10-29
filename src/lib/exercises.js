// =============================================================
//  KNIHOVNA CVIKŮ (pro lokální režim)
//  Výběr ve stylu SCIENCE-BASED LIFTING (hypertrofie):
//   - základní silová trojka (dřep / bench / mrtvý tah)
//   - důraz na strečové cviky (incline curl, RDL, overhead ext.)
//   - stroje a kladky pro stabilní zátěž až do selhání
//  Stejný seznam jako v supabase/schema.sql. V online režimu se
//  čte z databáze; lokálně používáme tento seznam.
//  id = jednoduchý "slug" (např. "bench-press").
// =============================================================

function slug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const RAW = [
  // Hrudník (chest)
  ['Bench Press', 'chest', 'barbell'],
  ['Incline Bench Press', 'chest', 'barbell'],
  ['Machine Chest Press', 'chest', 'machine'],
  ['Incline Machine Chest Press', 'chest', 'machine'],
  ['Pec Deck', 'chest', 'machine'],
  ['Pec Deck (D-Handles)', 'chest', 'machine'],
  ['Incline Smith Machine Press', 'chest', 'machine'],
  ['Dumbbell Press', 'chest', 'dumbbell'],
  ['Incline Dumbbell Press', 'chest', 'dumbbell'],
  ['Dumbbell Fly', 'chest', 'dumbbell'],
  ['Cable Crossover', 'chest', 'cable'],
  ['Low-to-High Cable Fly', 'chest', 'cable'],
  ['Push-up', 'chest', 'bodyweight'],
  ['Dips', 'chest', 'bodyweight'],
  // Záda (back)
  ['Deadlift', 'back', 'barbell'],
  ['Barbell Row', 'back', 'barbell'],
  ['T-Bar Row', 'back', 'barbell'],
  ['Dumbbell Row', 'back', 'dumbbell'],
  ['Chest-Supported Row', 'back', 'machine'],
  ['Chest-Supported T-Bar Row', 'back', 'machine'],
  ['Single-Arm Machine Row', 'back', 'machine'],
  ['Seated Cable Row', 'back', 'cable'],
  ['Sagittal Plane Row', 'back', 'cable'],
  ['Lat Pulldown', 'back', 'cable'],
  ['Wide-Grip Lat Pulldown', 'back', 'cable'],
  ['Pull-up', 'back', 'bodyweight'],
  ['Chin-up', 'back', 'bodyweight'],
  ['Straight-arm Pulldown', 'back', 'cable'],
  ['Cable Pullover', 'back', 'cable'],
  ['Dumbbell Pullover', 'back', 'dumbbell'],
  ['Sagittal Lat Pulldown', 'back', 'cable'],
  ['Shrugs', 'back', 'barbell'],
  ['Kelso Shrug', 'back', 'machine'],
  // Nohy (legs)
  ['Squat', 'legs', 'barbell'],
  ['Front Squat', 'legs', 'barbell'],
  ['Smith Machine Squat', 'legs', 'machine'],
  ['Hack Squat', 'legs', 'machine'],
  ['Leg Press', 'legs', 'machine'],
  ['Romanian Deadlift', 'legs', 'barbell'],
  ['Stiff-leg Deadlift', 'legs', 'barbell'],
  ['Bulgarian Split Squat', 'legs', 'dumbbell'],
  ['Walking Lunge', 'legs', 'dumbbell'],
  ['Goblet Squat', 'legs', 'dumbbell'],
  ['Leg Extension', 'legs', 'machine'],
  ['Lying Leg Curl', 'legs', 'machine'],
  ['Seated Leg Curl', 'legs', 'machine'],
  ['Calf Raise', 'legs', 'machine'],
  ['Straight-Leg Calf Raise (Machine)', 'legs', 'machine'],
  ['Seated Calf Raise', 'legs', 'machine'],
  ['Hip Thrust', 'legs', 'barbell'],
  ['Hip Abduction', 'legs', 'machine'],
  ['Hip Adduction', 'legs', 'machine'],
  ['45° Hyperextension', 'legs', 'bodyweight'],
  // Ramena (shoulders)
  ['Overhead Press', 'shoulders', 'barbell'],
  ['Dumbbell Shoulder Press', 'shoulders', 'dumbbell'],
  ['Arnold Press', 'shoulders', 'dumbbell'],
  ['Machine Shoulder Press', 'shoulders', 'machine'],
  ['Smith Machine Shoulder Press', 'shoulders', 'machine'],
  ['Lateral Raise', 'shoulders', 'dumbbell'],
  ['Machine Lateral Raise', 'shoulders', 'machine'],
  ['Machine Lateral Raise (Elbow Support)', 'shoulders', 'machine'],
  ['Cable Lateral Raise', 'shoulders', 'cable'],
  ['Cable Y-Raise', 'shoulders', 'cable'],
  ['Rear Delt Fly', 'shoulders', 'dumbbell'],
  ['Reverse Pec Deck', 'shoulders', 'machine'],
  ['Face Pull', 'shoulders', 'cable'],
  // Ruce (arms)
  ['Barbell Curl', 'arms', 'barbell'],
  ['EZ-bar Curl', 'arms', 'barbell'],
  ['Dumbbell Curl', 'arms', 'dumbbell'],
  ['Incline Dumbbell Curl', 'arms', 'dumbbell'],
  ['Recline Curl', 'arms', 'dumbbell'],
  ['Hammer Curl', 'arms', 'dumbbell'],
  ['Preacher Curl', 'arms', 'barbell'],
  ['Cable Curl', 'arms', 'cable'],
  ['Reverse Curl', 'arms', 'barbell'],
  ['Dumbbell Supination', 'arms', 'dumbbell'],
  ['Wrist Curl', 'arms', 'dumbbell'],
  ['Finger Flexion', 'arms', 'dumbbell'],
  ['Triceps Pushdown', 'arms', 'cable'],
  ['Single-Arm Cuffed Triceps Pushdown', 'arms', 'cable'],
  ['Rope Pushdown', 'arms', 'cable'],
  ['Triceps Extension', 'arms', 'cable'],
  ['Overhead Triceps Extension', 'arms', 'dumbbell'],
  ['Skullcrusher', 'arms', 'barbell'],
  ['Close-grip Bench Press', 'arms', 'barbell'],
  ['Triceps Dips', 'arms', 'bodyweight'],
  // Břicho (core)
  ['Plank', 'core', 'bodyweight'],
  ['Crunch', 'core', 'bodyweight'],
  ['Decline Crunch', 'core', 'bodyweight'],
  ['Cable Crunch', 'core', 'cable'],
  ['Hanging Leg Raise', 'core', 'bodyweight'],
  ['Leg Raise', 'core', 'bodyweight'],
  ['Ab Wheel Rollout', 'core', 'bodyweight'],
  ['Cable Woodchopper', 'core', 'cable'],
]

// České názvy svalových partií (pro zobrazení).
export const MUSCLE_LABELS = {
  chest: 'Chest',
  back: 'Back',
  legs: 'Legs',
  shoulders: 'Shoulders',
  arms: 'Arms',
  core: 'Core',
}

// Equipment names (for display and the custom-exercise form).
export const EQUIPMENT_LABELS = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  machine: 'Machine',
  cable: 'Cable',
  bodyweight: 'Bodyweight',
}

export const EXERCISES = RAW.map(([name, muscle_group, equipment]) => ({
  id: slug(name),
  name,
  muscle_group,
  equipment,
}))
