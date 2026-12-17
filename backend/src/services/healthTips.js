// `kind` picks the icon in the app.
const TIPS = {
  water: {
    kind: 'water',
    title: 'Drink 8 glasses of water',
    text: 'Keep a bottle on your desk and refill it by evening. Thirst often feels like hunger or a sugar craving.',
  },
  sun: {
    kind: 'sun',
    title: 'Get morning light',
    text: '10-15 minutes of daylight soon after waking sets your body clock, so sleep comes easier at night.',
  },
  breaks: {
    kind: 'move',
    title: 'Move every hour',
    text: 'Long hours of sitting raise blood sugar. Stand, stretch or walk for 2 minutes every hour.',
  },
  cramps: {
    kind: 'warmth',
    title: 'Warmth for cramps',
    text: 'A hot water bottle on your lower belly for 15 minutes relaxes the muscles and eases period pain.',
  },
};

const WINTER_TIPS = {
  water: {
    kind: 'water',
    title: 'Drink even when not thirsty',
    text: 'Cold weather hides thirst, but your body still needs 7-8 glasses. Sip warm water or jeera water through the day and skip chilled drinks.',
  },
  sun: {
    kind: 'sun',
    title: 'Catch the winter sun',
    text: 'Days are short and foggy. Sit in the sun for 15-20 minutes between 10 am and 1 pm with your face and arms open: it helps vitamin D, mood and sleep.',
  },
  food: {
    kind: 'food',
    title: 'Eat what winter brings',
    text: 'Amla, oranges, gajar, methi, palak and bajra are cheap now, and their iron and vitamin C are what your cycle needs.',
  },
  air: {
    kind: 'air',
    title: 'Smoggy morning? Stay in',
    text: 'When the air looks hazy, keep the windows shut in the morning and do your workout indoors.',
  },
  cramps: {
    kind: 'warmth',
    title: 'Stay warm on period days',
    text: 'Cold can make cramps feel worse. Warm socks and a hot water bottle on your lower belly for 15 minutes help.',
  },
};

/** A few everyday health habits for today, with winter versions when winter mode is on. */
export function chooseHealthTips({ phase, symptoms = [], winter = false }) {
  const tips = winter ? WINTER_TIPS : TIPS;
  const needsWarmth = phase === 'menstrual' || symptoms.includes('cramps');
  const order = winter ? ['water', 'sun', 'food', 'air'] : ['water', 'sun', 'breaks'];
  return (needsWarmth ? ['cramps', ...order] : order).map((id) => ({ id, ...tips[id] }));
}
