import { describe, expect, it } from 'vitest';
import { parseMenuLines } from '../../src/services/menuText.js';

describe('parseMenuLines', () => {
  it('splits a mess menu by meal headings, inline or on their own line', () => {
    const lines = ['HOSTEL MESS MENU', 'Monday', 'Breakfast Poha, Chai', 'Lunch (12:30-2 pm)', 'Rice', 'Dal / Roti', 'Evening Tea: Samosa', 'DINNER - 7:30 to 9:30 PM', 'Paneer sabzi + 2 Roti'];
    expect(parseMenuLines(lines)).toEqual({ breakfast: 'Poha, Chai', lunch: 'Rice, Dal, Roti', snack: 'Samosa', dinner: 'Paneer sabzi, 2 Roti' });
  });

  it('understands Hindi headings and ignores day and time lines', () => {
    expect(parseMenuLines(['Nashta', 'Aloo paratha', '8:00 am', 'Raat ka khana', 'Khichdi'])).toMatchObject({ breakfast: 'Aloo paratha', dinner: 'Khichdi' });
  });

  it('returns empty meals when there are no headings', () => {
    expect(parseMenuLines(['Some random text'])).toEqual({ breakfast: '', lunch: '', snack: '', dinner: '' });
  });
});
