import type { Dish } from './types';

export type MenuItem = { name: string; quantity: number };

/** Menus are stored as text like "2 Roti, Dal, Salad" so they stay readable and easy to edit anywhere. */
export function parseMenuItems(text: string): MenuItem[] {
  return text
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(/^(\d+)\s+(.+)$/);
      return match ? { name: match[2], quantity: Number(match[1]) } : { name: part, quantity: 1 };
    });
}

export function itemText({ name, quantity }: MenuItem) {
  return quantity > 1 ? `${quantity} ${name}` : name;
}

export function serializeMenuItems(items: MenuItem[]) {
  return items.map(itemText).join(', ');
}

const normalize = (text: string) => text.toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();

/** Dishes whose name or another common name matches the query, best matches first. */
export function searchDishes(dishes: Dish[], query: string, limit = 6) {
  const q = normalize(query);
  if (!q) return [];
  const scored = dishes
    .map((dish) => {
      const names = [dish.name, ...dish.aliases].map(normalize);
      const score = names.some((n) => n === q) ? 3 : names.some((n) => n.startsWith(q)) ? 2 : names.some((n) => n.split(' ').some((word) => word.startsWith(q))) ? 1 : 0;
      return { dish, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.dish.name.length - b.dish.name.length);
  return scored.slice(0, limit).map(({ dish }) => dish);
}

export function isExactDish(dishes: Dish[], query: string) {
  const q = normalize(query);
  return dishes.some((dish) => [dish.name, ...dish.aliases].some((name) => normalize(name) === q));
}
