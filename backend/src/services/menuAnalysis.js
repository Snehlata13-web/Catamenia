import { MEAL_SLOTS } from '../constants.js';

const KEYWORDS = {
  protein: [
    'dal', 'daal', 'rajma', 'chana', 'chole', 'chhole', 'paneer', 'egg', 'eggs', 'anda', 'omelette', 'bhurji',
    'chicken', 'fish', 'mutton', 'keema', 'soya', 'tofu', 'moong', 'besan', 'chilla', 'cheela', 'sprouts',
    'curd', 'dahi', 'raita', 'kadhi', 'sambar', 'lentil', 'peanut', 'peanuts', 'milk', 'lassi',
  ],
  fiber: [
    'salad', 'sabzi', 'sabji', 'veg', 'veggies', 'vegetable', 'bhindi', 'lauki', 'gobi', 'cabbage', 'palak',
    'saag', 'beans', 'carrot', 'cucumber', 'methi', 'sprouts', 'rajma', 'chana', 'chole', 'fruit', 'tinda',
    'baingan', 'karela', 'turai', 'matar', 'peas', 'dalia', 'oats', 'bajra', 'jowar', 'ragi',
  ],
  probiotic: ['curd', 'dahi', 'raita', 'chaas', 'buttermilk', 'lassi', 'idli', 'dosa', 'dhokla'],
  refined: [
    'biscuit', 'biscuits', 'cookie', 'cookies', 'pakora', 'pakoda', 'pakode', 'samosa', 'maggi', 'noodles',
    'namkeen', 'chips', 'bhujia', 'puri', 'poori', 'kachori', 'bhature', 'cake', 'pastry', 'jalebi', 'mithai',
    'gulab jamun', 'halwa', 'cold drink', 'soft drink', 'cola', 'white bread', 'bread', 'vada pav', 'fries',
    'rusk', 'toast', 'pav',
  ],
  caffeine: ['chai', 'tea', 'coffee'],
  heavyCarb: ['rice', 'chawal', 'pulao', 'biryani', 'khichdi', 'poha', 'upma', 'paratha', 'roti', 'chapati', 'puri'],
};

const keywordPatterns = Object.fromEntries(
  Object.entries(KEYWORDS).map(([group, words]) => [group, new RegExp(`\\b(${words.join('|')})\\b`, 'gi')]),
);

function findKeywords(text, group) {
  return [...new Set((text.match(keywordPatterns[group]) ?? []).map((word) => word.toLowerCase()))];
}

export function analyzeMeal(text = '') {
  const meal = text.trim();
  return {
    text: meal,
    isEmpty: meal.length === 0,
    hasProtein: findKeywords(meal, 'protein').length > 0,
    hasFiber: findKeywords(meal, 'fiber').length > 0,
    hasProbiotic: findKeywords(meal, 'probiotic').length > 0,
    refinedItems: findKeywords(meal, 'refined'),
    caffeineItems: findKeywords(meal, 'caffeine'),
    carbItems: findKeywords(meal, 'heavyCarb'),
  };
}

/** Keyword-based nutrition audit of a day's menu (breakfast, lunch, snack, dinner). */
export function analyzeMenu(menu = {}) {
  const meals = Object.fromEntries(MEAL_SLOTS.map((slot) => [slot, analyzeMeal(menu[slot])]));
  const all = Object.values(meals);
  return {
    meals,
    hasProbioticAnywhere: all.some((meal) => meal.hasProbiotic),
    hasFiberAtMainMeals: meals.lunch.hasFiber && meals.dinner.hasFiber,
    eveningCaffeine: meals.snack.caffeineItems.length > 0 || meals.dinner.caffeineItems.length > 0,
  };
}
