// Words that start a meal section on Indian mess, PG and tiffin menus (English and common Hindi).
const MEAL_HEADINGS = [
  ['breakfast', /^(break\s*fast|b\/f|(subah ka )?naa?shta|morning)\b/i],
  ['lunch', /^(lunch|dopahar( ka khana)?)\b/i],
  ['snack', /^(snacks?|evening( snacks?| tea)?|hi[\s-]?tea|tea time|shaam)\b/i],
  ['dinner', /^(dinner|supper|raat( ka khana)?)\b/i],
];
const SEPARATOR = /^[\s:\-–—|=.]+/;
// An optional time or time range after a heading, e.g. "(7:30 - 9:30 am)".
const TIME = String.raw`\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?`;
const TIME_RANGE = new RegExp(String.raw`^\s*\(?\s*${TIME}(?:\s*(?:-|–|to)\s*${TIME})?\s*\)?`, 'i');
const NOISE = /^(menu|mess menu|hostel menu|veg|non[\s-]?veg|day|date|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d[\d\s:./-]*(am|pm)?)$/i;

function headingOf(line) {
  for (const [slot, pattern] of MEAL_HEADINGS) {
    const match = line.match(pattern);
    if (match) return { slot, rest: line.slice(match[0].length).replace(SEPARATOR, '').replace(TIME_RANGE, '').replace(SEPARATOR, '').trim() };
  }
  return null;
}

/**
 * Splits menu text read from a photo into meals by their headings ("Breakfast: Poha, Chai" or a heading line
 * followed by dish lines). Used when no AI is available to structure the text; lines before the first heading
 * are ignored, since they are usually the title or the date.
 */
export function parseMenuLines(lines) {
  const meals = { breakfast: [], lunch: [], snack: [], dinner: [] };
  let current = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const heading = headingOf(line);
    if (heading) {
      current = heading.slot;
      if (heading.rest) meals[current].push(heading.rest);
    } else if (current && !NOISE.test(line)) {
      meals[current].push(line);
    }
  }
  return Object.fromEntries(
    Object.entries(meals).map(([slot, parts]) => [
      slot,
      parts
        .flatMap((part) => part.split(/,|\/|\+/))
        .map((dish) => dish.trim())
        .filter(Boolean)
        .join(', ')
        .slice(0, 300),
    ]),
  );
}
