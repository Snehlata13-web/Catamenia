/**
 * Bodyweight exercises that fit a hostel room. `minutes` is the time including rest.
 * `role` decides ordering: every routine keeps its warm-up and cool-down, mains fill the remaining time.
 */
export const EXERCISES = {
  slow_walk: { name: 'Slow walk (corridor, terrace or marching in place)', durationMin: 10, minutes: 10, role: 'warmup', benefit: 'Gentle movement eases cramps and lifts mood.', how: 'Walk at an easy pace, shoulders relaxed, breathing through the nose.' },
  brisk_walk: { name: 'Brisk walk or marching in place', durationMin: 8, minutes: 8, role: 'warmup', benefit: 'Warms you up and helps your body use sugar better.', how: 'Walk fast enough that talking is possible but singing is not; swing your arms.' },
  indoor_walk: { name: 'Slow walk indoors (room or corridor)', durationMin: 10, minutes: 10, role: 'warmup', benefit: 'Gentle movement eases cramps and lifts mood, without going out in the cold.', how: 'Walk easy laps or march gently in place with socks on, shoulders relaxed.' },
  march_in_place: { name: 'Brisk marching in place', durationMin: 8, minutes: 8, role: 'warmup', benefit: 'Warms a cold body fast and helps it use sugar better.', how: 'Lift your knees to hip height and swing your arms; speed up until you feel warm.' },
  surya_namaskar: { name: 'Surya Namaskar', rounds: 6, minutes: 6, role: 'warmup', benefit: 'Full-body warm-up that improves blood flow to the pelvis.', how: 'Flow through the 12 poses, breathing in as you open up and out as you fold.' },
  slow_surya_namaskar: { name: 'Slow Surya Namaskar', rounds: 4, minutes: 5, role: 'warmup', benefit: 'Steady movement without overloading a tired body.', how: 'Same 12 poses, but hold each one for a full breath.' },
  cat_cow: { name: 'Cat-Cow (Marjaryasana)', durationMin: 2, minutes: 2, role: 'main', benefit: 'Relaxes the lower back and eases period pain.', how: 'On hands and knees, arch your back as you breathe in, round it as you breathe out.' },
  childs_pose: { name: "Child's pose (Balasana)", durationMin: 2, minutes: 2, role: 'main', benefit: 'Calms the nervous system and relieves bloating.', how: 'Kneel, sit back on your heels, stretch your arms forward and rest your forehead down.' },
  reclined_butterfly: { name: 'Reclined butterfly (Supta Baddha Konasana)', durationMin: 3, minutes: 3, role: 'main', benefit: 'Opens the hips and relaxes the pelvic area.', how: 'Lie on your back, join the soles of your feet and let the knees fall open.' },
  squats: { name: 'Bodyweight squats', sets: 3, reps: 12, minutes: 4, role: 'main', benefit: 'Big leg muscles absorb blood sugar and improve insulin sensitivity.', how: 'Feet hip-width apart, sit back as if onto a chair, knees over toes, chest up.' },
  glute_bridges: { name: 'Glute bridges (hold 2 sec at the top)', sets: 3, reps: 15, minutes: 4, role: 'main', benefit: 'Strengthens hips and improves pelvic blood flow.', how: 'Lie on your back, knees bent, press through your heels to lift the hips.' },
  plank: { name: 'Plank', sets: 3, durationSec: 30, minutes: 3, role: 'main', benefit: 'Builds core strength and posture.', how: 'Forearms under shoulders, body in one straight line; drop to the knees if needed.' },
  knee_pushups: { name: 'Knee push-ups', sets: 3, reps: 10, minutes: 3, role: 'main', benefit: 'Upper-body strength; more muscle keeps insulin working well.', how: 'From your knees, lower your chest towards the floor with elbows at 45 degrees.' },
  step_jacks: { name: 'Low-impact step jacks', sets: 3, durationSec: 30, minutes: 3, role: 'main', benefit: 'Light cardio for your peak-energy days.', how: 'Step one foot out to the side while raising your arms, then switch sides.' },
  mountain_climbers: { name: 'Slow mountain climbers', sets: 3, durationSec: 20, minutes: 3, role: 'main', benefit: 'Core and cardio together.', how: 'In a high plank, slowly bring one knee towards the chest, then the other.' },
  bird_dog: { name: 'Bird-dog', sets: 3, reps: 10, minutes: 3, role: 'main', benefit: 'Gentle core work that is easy on PMS days.', how: 'On hands and knees, stretch the opposite arm and leg out, hold 2 seconds, switch.' },
  malasana: { name: 'Malasana (garland squat)', durationMin: 1, minutes: 1, role: 'cooldown', benefit: 'Opens the hips and supports digestion.', how: 'Feet wider than hips, squat all the way down, palms together, elbows pressing the knees.' },
  butterfly: { name: 'Butterfly pose (Baddha Konasana)', durationMin: 2, minutes: 2, role: 'cooldown', benefit: 'Stretches inner thighs and improves pelvic circulation.', how: 'Sit tall, join the soles of your feet and gently move the knees up and down.' },
  legs_up_wall: { name: 'Legs up the wall (Viparita Karani)', durationMin: 3, minutes: 3, role: 'cooldown', benefit: 'Reduces fatigue and calms stress.', how: 'Lie close to a wall with your legs resting straight up it; breathe slowly.' },
  bhramari: { name: 'Bhramari pranayama (humming bee breath)', rounds: 5, minutes: 2, role: 'cooldown', benefit: 'Lowers stress hormones in a few minutes.', how: 'Close your ears with your thumbs and hum like a bee on each long exhale.' },
};

export const PHASE_ROUTINES = {
  menstrual: {
    focus: 'Gentle movement and rest',
    exercises: ['slow_walk', 'cat_cow', 'childs_pose', 'reclined_butterfly', 'legs_up_wall'],
  },
  follicular: {
    focus: 'Strength: your energy is rising',
    exercises: ['surya_namaskar', 'squats', 'glute_bridges', 'plank', 'knee_pushups', 'malasana', 'butterfly'],
  },
  ovulation: {
    focus: 'Peak energy: strength plus light cardio',
    exercises: ['surya_namaskar', 'squats', 'step_jacks', 'knee_pushups', 'mountain_climbers', 'glute_bridges', 'butterfly'],
  },
  luteal: {
    focus: 'Moderate strength and calming stretches',
    exercises: ['slow_surya_namaskar', 'squats', 'glute_bridges', 'bird_dog', 'cat_cow', 'malasana', 'childs_pose'],
  },
  irregular: {
    focus: 'Insulin-friendly strength and walking',
    exercises: ['brisk_walk', 'squats', 'glute_bridges', 'plank', 'malasana', 'butterfly'],
  },
  unknown: {
    focus: 'Balanced strength and mobility',
    exercises: ['surya_namaskar', 'squats', 'glute_bridges', 'plank', 'malasana', 'butterfly'],
  },
};
