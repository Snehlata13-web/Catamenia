import { EXERCISES, PHASE_ROUTINES } from '../data/workouts.js';

const LOW_ENERGY_SETS = 2;
const SPACE_NOTES = {
  room: 'Everything here fits in the space of a yoga mat next to your bed.',
  home: 'Use a wall for balance in squats and a folded blanket under your knees.',
  terrace: 'Do the warm-up as a walk outside: morning or evening light also helps your sleep.',
  gym: 'At the gym, hold light dumbbells for squats and bridges once these feel easy.',
};
const POST_MEAL_WALK = '10-minute walk after lunch or dinner: one of the easiest ways to lower blood sugar after a meal.';
// Cold, foggy or smoggy days: outdoor warm-ups move indoors.
const WINTER_SWAPS = { slow_walk: 'indoor_walk', brisk_walk: 'march_in_place' };
const WINTER_SPACE_NOTE = 'Cold or smoggy outside, so everything today is indoors. Wear socks and warm up fully before the main moves.';
const WINTER_POST_MEAL_WALK = '10-minute walk after lunch or dinner, in the corridor if it is cold: it lowers blood sugar after a meal.';

function prescriptionText(exercise) {
  const parts = [];
  if (exercise.sets) parts.push(`${exercise.sets} sets`);
  if (exercise.reps) parts.push(`${exercise.reps} reps`);
  if (exercise.durationSec) parts.push(`${exercise.durationSec} sec`);
  if (exercise.rounds) parts.push(`${exercise.rounds} rounds`);
  if (exercise.durationMin) parts.push(`${exercise.durationMin} min`);
  return parts.join(' x ');
}

function adjustForEnergy(exercise, energy) {
  if (energy !== 'low' || !exercise.sets || exercise.sets <= LOW_ENERGY_SETS) return exercise;
  const minutesPerSet = exercise.minutes / exercise.sets;
  return { ...exercise, sets: LOW_ENERGY_SETS, minutes: Math.round(minutesPerSet * LOW_ENERGY_SETS) };
}

/** Builds a cycle-synced bodyweight routine that fits the user's available minutes and energy. */
export function planWorkout({ phase, minutes, energy, stress, space, winter = false }) {
  const routine = PHASE_ROUTINES[phase] ?? PHASE_ROUTINES.unknown;
  const exerciseIds = routine.exercises.map((id) => (winter ? (WINTER_SWAPS[id] ?? id) : id));
  if (stress === 'high' && !exerciseIds.includes('bhramari')) exerciseIds.push('bhramari');

  const exercises = exerciseIds.map((id) => ({ id, ...adjustForEnergy(EXERCISES[id], energy) }));
  const fixed = exercises.filter((e) => e.role !== 'main');
  let remainingMinutes = minutes - fixed.reduce((sum, e) => sum + e.minutes, 0);

  const chosenMains = new Set();
  for (const exercise of exercises.filter((e) => e.role === 'main')) {
    if (exercise.minutes <= remainingMinutes) {
      chosenMains.add(exercise.id);
      remainingMinutes -= exercise.minutes;
    }
  }

  const selected = exercises
    .filter((e) => e.role !== 'main' || chosenMains.has(e.id))
    .map((e) => ({ id: e.id, name: e.name, prescription: prescriptionText(e), minutes: e.minutes, benefit: e.benefit, how: e.how }));

  return {
    focus: routine.focus,
    totalMinutes: selected.reduce((sum, e) => sum + e.minutes, 0),
    exercises: selected,
    lowEnergyNote: energy === 'low' ? 'Low energy today, so sets are reduced. Moving at all still counts.' : null,
    spaceNote: winter && space !== 'gym' ? WINTER_SPACE_NOTE : (SPACE_NOTES[space] ?? null),
    bonus: winter ? WINTER_POST_MEAL_WALK : POST_MEAL_WALK,
  };
}
