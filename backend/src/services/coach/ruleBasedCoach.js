import { MEAL_SLOTS } from '../../constants.js';

const PHASE_INSIGHT = {
  menstrual: 'Your hormones are at their lowest and you are losing iron, so today is about warm meals, iron with vitamin C, and gentle movement.',
  follicular: 'Estrogen is rising, so your energy and insulin sensitivity are better. A great day for protein, fibre and strength work.',
  ovulation: 'Estrogen peaks around ovulation. Extra fibre helps your body clear excess estrogen, and you can handle your strongest workout now.',
  luteal: 'Progesterone is rising, which can slow digestion and increase cravings. Protein, magnesium and steady meal timings keep PMS in check.',
  irregular: 'Your cycle is irregular right now, so the focus is steady insulin: protein at every meal, fewer refined carbs and daily movement.',
  unknown: 'Log the date your last period started so I can sync your plan to your cycle. For today, protein and fibre at every meal keep hormones steady.',
};

const ENCOURAGEMENTS = [
  'You do not need a perfect day. Small swaps you repeat every day are what keep hormones balanced.',
  'Showing up for yourself today already counts. Be kind to your body, it is working hard for you.',
  'Hitting even 3 of today\'s tasks is a win. Progress, not perfection.',
  'Your body listens to what you do most days, not on one bad day. Keep going.',
];

const MEAL_SPLIT_PATTERN = /,|\+|\/|\band\b|\bwith\b/i;

function splitItems(mealText) {
  return mealText
    .split(MEAL_SPLIT_PATTERN)
    .map((item) => item.trim())
    .filter(Boolean);
}

function containsAny(text, words) {
  const lower = text.toLowerCase();
  return words.some((word) => lower.includes(word));
}

function addOnNames(addOnsBySlot, slot) {
  return (addOnsBySlot[slot] ?? []).map((item) => item.name.toLowerCase());
}

function mealTweaks(slot, meal, slotAddOns) {
  const tweaks = [];
  if (!meal.hasProtein) {
    tweaks.push(
      slotAddOns.length > 0
        ? `Add protein: ${slotAddOns.join(' + ')} (see your add-ons).`
        : 'Add a protein such as dal, curd, egg, paneer or roasted chana.',
    );
  }
  if (slot === 'breakfast' && meal.carbItems.length > 0) {
    tweaks.push('Keep it to 1 medium plate and skip the second helping.');
  }
  if (slot === 'lunch' || slot === 'dinner') {
    tweaks.push('Eat salad or sabzi first, then dal, then roti or rice: this order reduces the sugar spike.');
    if (meal.carbItems.length > 1) tweaks.push('Choose 2 rotis or 1 small katori of rice, not a full plate of both.');
  }
  if (meal.caffeineItems.length > 0) {
    tweaks.push(
      slot === 'breakfast'
        ? 'Have chai after eating, not on an empty stomach, and with half the sugar.'
        : 'Keep it to one cup with less sugar, and before 4 PM so it does not disturb sleep.',
    );
  }
  if (meal.refinedItems.length > 0 && slot === 'snack') {
    tweaks.push(
      slotAddOns.length > 0
        ? `Swap the ${meal.refinedItems.join('/')} for ${slotAddOns.join(' + ')}.`
        : `Skip the ${meal.refinedItems.join('/')}; they are refined and cause a sugar crash.`,
    );
  }
  if (slot === 'dinner') tweaks.push('Finish dinner at least 2 hours before bed.');
  return tweaks;
}

function auditMeal(slot, meal, slotAddOns) {
  if (meal.isEmpty) {
    return {
      verdict: 'okay',
      eat: [],
      avoid: [],
      tweaks: ['Menu not added. Aim for half a plate of veggies, a quarter protein and a quarter roti or rice.'],
    };
  }
  const items = splitItems(meal.text);
  const isRefined = (item) => containsAny(item, meal.refinedItems);
  const verdict = meal.refinedItems.length > 0 ? 'needs_changes' : meal.hasProtein ? 'good' : 'okay';
  return {
    verdict,
    eat: items.filter((item) => !isRefined(item)).slice(0, 6),
    avoid: items.filter(isRefined).slice(0, 6),
    tweaks: mealTweaks(slot, meal, slotAddOns).slice(0, 6),
  };
}

const GAP_LINES = {
  protein: (n) => `With add-ons you reach about ${Math.round(n.value)} g of your ${n.target} g protein, so add dal, curd or chana wherever you can.`,
  fiber: (n) => `You are at about ${Math.round(n.value)} g of ${n.target} g fibre, so start lunch and dinner with salad or sabzi.`,
  iron: () => 'Iron is the hardest gap to close from everyday food, so pair dal and greens with amla or lemon, and keep chai an hour away from meals.',
  calcium: () => 'Calcium is low today, so a katori of curd or a glass of milk makes a real difference.',
};

function buildInsight({ cycleStatus, log, nutrition = [] }) {
  const lines = [PHASE_INSIGHT[cycleStatus.phase] ?? PHASE_INSIGHT.unknown];
  const shortSleep = log?.sleepHours != null && log.sleepHours < 6;
  const biggestGap = nutrition.find((n) => n.kind === 'min' && n.status === 'low' && GAP_LINES[n.key]);
  if (shortSleep || log?.stress === 'high') {
    lines.push('Short sleep or high stress raises cortisol, which makes cravings stronger today, so do not skip meals.');
  } else if (biggestGap) {
    lines.push(GAP_LINES[biggestGap.key](biggestGap));
  } else {
    lines.push('Steady meals, movement and sleep every day are what lower the chances of hormonal imbalance.');
  }
  return lines.join(' ');
}

/** Rule-based coach used when Gemini is not configured or fails, so a plan is always available. */
export function writeRuleBasedCoaching({ cycleStatus, log, menuAnalysis, nutrition, addOnsBySlot, planDate }) {
  const menuAudit = Object.fromEntries(
    MEAL_SLOTS.map((slot) => [slot, auditMeal(slot, menuAnalysis.meals[slot], addOnNames(addOnsBySlot, slot))]),
  );
  const dayNumber = Number(planDate.replaceAll('-', ''));
  return {
    insight: buildInsight({ cycleStatus, log, nutrition }),
    menuAudit,
    encouragement: ENCOURAGEMENTS[dayNumber % ENCOURAGEMENTS.length],
  };
}
