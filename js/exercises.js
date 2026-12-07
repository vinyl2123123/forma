// Библиотека упражнений без инвентаря (тексты на английском — это интерфейс приложения).
// type: 'reps' — считаем повторы, 'time' — секунды.
// group: к какой части тела относится (нужно, чтобы тренировка была разнообразной).
// perSide: true — цель указана на каждую ногу / сторону.
// icon: имя картинки из assets/emoji.
// variants: лёгкая, обычная и сложная версия.

export const GROUPS = {
  push: 'Arms & chest',
  legs: 'Legs & glutes',
  core: 'Core',
  back: 'Back',
  cardio: 'Cardio',
};

export const LIBRARY = [
  {
    id: 'pushup', name: 'Push-ups', type: 'reps', group: 'push', icon: 'biceps',
    variants: { easy: 'Knee push-ups', normal: 'Classic', hard: 'Feet on a chair' },
    tech: [
      'Hands slightly wider than shoulders, body in one straight line from head to heels.',
      'Lower until your chest almost touches the floor, elbows at about 45° to your body.',
      'Push back up without letting your lower back sag.',
    ],
  },
  {
    id: 'dip', name: 'Chair dips', type: 'reps', group: 'push', icon: 'chair',
    variants: { easy: 'Knees bent', normal: 'Legs straight', hard: 'Feet raised' },
    tech: [
      'Sit on the edge of a sturdy chair, hands next to your hips, fingers forward.',
      'Slide your hips forward and lower yourself until your elbows reach 90°.',
      'Keep elbows pointing back, not out. Push up with your arms.',
    ],
  },
  {
    id: 'squat', name: 'Squats', type: 'reps', group: 'legs', icon: 'leg',
    variants: { easy: 'Down to a chair', normal: 'Classic', hard: 'Jump squats' },
    tech: [
      'Feet shoulder-width apart, toes slightly turned out.',
      'Push your hips back as if sitting on a chair. Knees follow your toes.',
      'Keep your back straight and heels on the floor.',
    ],
  },
  {
    id: 'lunge', name: 'Lunges', type: 'reps', group: 'legs', icon: 'walking', perSide: true,
    variants: { easy: 'Hand on a wall', normal: 'Classic', hard: 'Jumping lunges' },
    tech: [
      'Take a big step forward and lower until both knees are bent at 90°.',
      'Front knee stays over the foot, back knee almost touches the floor.',
      'Push off the front foot to come back. Reps are per leg.',
    ],
  },
  {
    id: 'bridge', name: 'Glute bridge', type: 'reps', group: 'legs', icon: 'bridge',
    variants: { easy: 'With a pause', normal: 'Classic', hard: 'Single leg' },
    tech: [
      'Lie on your back, knees bent, feet flat and close to your hips.',
      'Lift your hips by squeezing your glutes until knees, hips and shoulders line up.',
      'Hold for a second at the top, then lower slowly.',
    ],
  },
  {
    id: 'calf', name: 'Calf raises', type: 'reps', group: 'legs', icon: 'ballet',
    variants: { easy: 'Holding a wall', normal: 'Both feet', hard: 'Single leg' },
    tech: [
      'Stand tall, you can hold a wall for balance.',
      'Rise onto your toes as high as you can and hold for a second.',
      'Lower slowly without dropping your heels.',
    ],
  },
  {
    id: 'plank', name: 'Plank', type: 'time', group: 'core', icon: 'stopwatch',
    variants: { easy: 'On knees', normal: 'Forearm plank', hard: 'Arm lifts' },
    tech: [
      'Rest on your forearms, elbows under your shoulders.',
      'Keep a straight line: don’t lift your hips or let your back sag.',
      'Tighten your abs and glutes, breathe steadily.',
    ],
  },
  {
    id: 'sideplank', name: 'Side plank', type: 'time', group: 'core', icon: 'hourglass', perSide: true,
    variants: { easy: 'From the knee', normal: 'On the forearm', hard: 'Leg lift' },
    tech: [
      'Lie on your side, elbow directly under your shoulder.',
      'Lift your hips so your body forms a straight line.',
      'Time is per side.',
    ],
  },
  {
    id: 'crunch', name: 'Crunches', type: 'reps', group: 'core', icon: 'cyclone',
    variants: { easy: 'Arms by your sides', normal: 'Hands behind head', hard: 'Legs raised' },
    tech: [
      'Lie on your back, knees bent, fingertips at your temples (don’t pull your head).',
      'Lift only your shoulder blades, curling up with your abs.',
      'Lower back stays on the floor. Breathe out on the way up.',
    ],
  },
  {
    id: 'legraise', name: 'Leg raises', type: 'reps', group: 'core', icon: 'mechleg',
    variants: { easy: 'Knees bent', normal: 'Straight legs', hard: 'Slow, 3 sec down' },
    tech: [
      'Lie on your back, arms by your sides or under your hips.',
      'Raise your legs to vertical, lower back pressed into the floor.',
      'Lower slowly without touching the floor with your heels.',
    ],
  },
  {
    id: 'superman', name: 'Superman', type: 'reps', group: 'back', icon: 'rocket',
    variants: { easy: 'Opposite arm & leg', normal: 'Classic', hard: '3-second hold' },
    tech: [
      'Lie on your stomach with arms stretched forward.',
      'Lift your arms, chest and legs at the same time, looking at the floor.',
      'Hold for a second and lower.',
    ],
  },
  {
    id: 'burpee', name: 'Burpees', type: 'reps', group: 'cardio', icon: 'voltage',
    variants: { easy: 'No jump, no push-up', normal: 'Classic', hard: 'With a push-up' },
    tech: [
      'Squat down and place your hands on the floor.',
      'Jump your feet back into a plank, then back to your hands.',
      'Jump up with a clap overhead.',
    ],
  },
  {
    id: 'jack', name: 'Jumping jacks', type: 'time', group: 'cardio', icon: 'star',
    variants: { easy: 'Step jacks', normal: 'Classic', hard: 'Fast pace' },
    tech: [
      'Jump your feet apart while raising your arms overhead.',
      'Jump back to the starting position.',
      'Land softly on the balls of your feet.',
    ],
  },
  {
    id: 'climber', name: 'Mountain climbers', type: 'time', group: 'cardio', icon: 'climbing',
    variants: { easy: 'Slow', normal: 'Classic', hard: 'Fast pace' },
    tech: [
      'Start in a high plank on straight arms.',
      'Drive your knees to your chest one after another, quickly.',
      'Keep your hips down and back flat.',
    ],
  },
];

// Картинки «как делать»: assets/howto/<id>-1.png … По умолчанию 2 (начало и конец)
export const HOWTO_STEPS = { pushup: 3, dip: 3, squat: 3, burpee: 3, plank: 1, sideplank: 1 };
// Упражнения, у которых есть живая анимация assets/howto/<id>.webp (из видео Flow)
export const HOWTO_ANIM = new Set(['pushup', 'squat', 'crunch', 'jack', 'bridge', 'lunge', 'calf', 'superman', 'climber', 'burpee']);
export const howtoCount =(id) => (LIBRARY.some((e) => e.id === id) ? HOWTO_STEPS[id] ?? 2 : 0);

// Разминка: каждое движение по 30 секунд, переключается само
export const WARMUP = [
  { name: 'March in place, knees high', icon: 'walking' },
  { name: 'Arm circles, forward and back', icon: 'arrows' },
  { name: 'Side bends', icon: 'leftright' },
  { name: 'Hip circles', icon: 'circle' },
  { name: 'Easy half squats', icon: 'leg' },
];
export const WARMUP_SECONDS = 30;

// День восстановления: лёгкая растяжка, каждое движение по 45 секунд
export const STRETCH = [
  { name: 'Neck rolls', icon: 'arrows', tip: 'Slow circles, both directions. No jerks.' },
  { name: 'Chest opener', icon: 'biceps', tip: 'Clasp hands behind your back, lift them a little, open your chest.' },
  { name: 'Cat – cow', icon: 'circle', tip: 'On hands and knees: round your back up, then let it sag gently. Slow breaths.' },
  { name: 'Child’s pose', icon: 'moon', tip: 'Sit back on your heels, arms forward, forehead to the floor. Relax.' },
  { name: 'Seated forward fold', icon: 'leg', tip: 'Legs straight, reach for your toes with a long back. Don’t bounce.' },
  { name: 'Quad stretch', icon: 'ballet', tip: 'Standing, pull one heel to your glutes. Switch legs halfway.', sides: true },
  { name: 'Hip flexor stretch', icon: 'walking', tip: 'Low lunge with the back knee down, push hips forward. Switch halfway.', sides: true },
  { name: 'Lying twist', icon: 'cyclone', tip: 'On your back, drop both knees to one side, look the other way. Switch halfway.', sides: true },
  { name: 'Deep breathing', icon: 'relieved', tip: 'Lie on your back, slow breath in for 4, out for 6.' },
];
export const STRETCH_SECONDS = 45;

// Утренняя зарядка (~3 минуты): разбудить тело, без нагрузки до отказа
export const MORNING = [
  { name: 'Jumping jacks', icon: 'star', tip: 'Easy pace, wake up.', sec: 30 },
  { name: '10 squats', icon: 'leg', tip: 'Slow and deep, heels on the floor.', sec: 30 },
  { name: 'Arm circles', icon: 'arrows', tip: 'Big circles, forward then back.', sec: 20 },
  { name: '5 push-ups', icon: 'biceps', tip: 'On knees is fine. Then rest till the timer ends.', sec: 30 },
  { name: 'Torso twists', icon: 'cyclone', tip: 'Feet planted, turn left and right.', sec: 20 },
  { name: 'High knees', icon: 'walking', tip: 'March or run in place, knees up.', sec: 30 },
  { name: 'Reach up and breathe', icon: 'relieved', tip: 'Arms up, deep breath in, slowly out.', sec: 20 },
];
export const RECOVERY_PER_WEEK = 2;

// Упражнения стартового теста
export const TEST = [
  { id: 'pushup', task: 'Do as many push-ups as you can without stopping. If classic ones are too hard for now, do them on your knees and mark it below.' },
  { id: 'squat', task: 'Do as many squats in a row as you can at a steady pace.' },
  { id: 'plank', task: 'Hold the plank as long as you can. Tap “Start”, and “Stop” when you drop.' },
  { id: 'crunch', task: 'Do as many crunches in a row as you can.' },
];
