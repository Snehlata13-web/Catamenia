/**
 * Common Indian hostel / PG / home dishes with approximate nutrition for one typical mess serving,
 * based on IFCT 2017 (NIN) values for the main ingredients and standard Indian recipes.
 * Nutrition order: kcal, protein g, carbs g, fibre g, fat g, iron mg, calcium mg, added sugar g.
 *
 * Tags: refined (maida / white flour / processed), fried, sweet, caffeine, probiotic (fermented / curd),
 * highGI (spikes blood sugar fast), wholeGrain.
 */
export const NUTRIENT_KEYS = ['kcal', 'protein', 'carbs', 'fiber', 'fat', 'iron', 'calcium', 'sugar'];

export function nutritionOf(values) {
  return Object.fromEntries(NUTRIENT_KEYS.map((key, i) => [key, values[i]]));
}

function dish(id, name, aliases, serving, values, tags = []) {
  return { id, name, aliases, serving, nutrition: nutritionOf(values), tags };
}

export const DISHES = [
  // Breakfast
  dish('poha', 'Poha', ['kanda poha', 'aloo poha'], '1 plate', [250, 5, 45, 2, 6, 2.6, 20, 2], ['highGI']),
  dish('upma', 'Upma', ['rava upma', 'suji upma'], '1 plate', [250, 6, 38, 3, 8, 1.5, 25, 0], ['refined']),
  dish('idli', 'Idli', ['idly'], '1 idli', [60, 2, 12, 0.6, 0.2, 0.4, 8, 0], ['probiotic']),
  dish('dosa', 'Plain dosa', ['dosa', 'plain dosa'], '1 dosa', [170, 4, 27, 1, 5, 0.8, 15, 0], ['probiotic']),
  dish('masala_dosa', 'Masala dosa', [], '1 dosa', [300, 6, 45, 3, 11, 1.5, 30, 0], ['probiotic']),
  dish('uttapam', 'Uttapam', ['onion uttapam'], '1 uttapam', [210, 5, 33, 2, 6, 1, 25, 0], ['probiotic']),
  dish('medu_vada', 'Medu vada', ['vada', 'vadai'], '1 vada', [140, 4, 14, 1.5, 8, 0.8, 15, 0], ['fried']),
  dish('sambar', 'Sambar', ['sambhar'], '1 katori', [130, 6, 18, 4, 4, 1.5, 40, 0]),
  dish('coconut_chutney', 'Coconut chutney', ['chutney', 'nariyal chutney'], '2 tbsp', [70, 1, 3, 1.5, 6, 0.3, 5, 0]),
  dish('aloo_paratha', 'Aloo paratha', [], '1 paratha', [290, 6, 40, 3, 12, 1.5, 30, 0], ['highGI']),
  dish('paneer_paratha', 'Paneer paratha', [], '1 paratha', [300, 11, 33, 3, 14, 1.4, 150, 0]),
  dish('gobi_paratha', 'Gobi / methi paratha', ['gobi paratha', 'methi paratha', 'mooli paratha'], '1 paratha', [250, 6, 34, 4, 10, 1.8, 50, 0], ['wholeGrain']),
  dish('paratha', 'Plain paratha', ['paratha', 'parantha', 'plain paratha'], '1 paratha', [220, 5, 30, 3, 9, 1.3, 15, 0]),
  dish('puri', 'Puri', ['poori'], '1 puri', [100, 1.5, 11, 0.5, 6, 0.5, 5, 0], ['fried', 'refined']),
  dish('chole_bhature', 'Chole bhature', ['bhature', 'bhatura'], '1 plate', [600, 15, 70, 9, 28, 4, 80, 0], ['fried', 'refined']),
  dish('puri_sabzi', 'Puri sabzi', ['puri bhaji', 'poori bhaji'], '1 plate (4 puri)', [480, 8, 55, 5, 26, 2.2, 40, 0], ['fried', 'refined']),
  dish('besan_chilla', 'Besan chilla', ['chilla', 'cheela', 'besan cheela'], '1 chilla', [150, 7, 18, 3, 5, 1.8, 25, 0]),
  dish('moong_chilla', 'Moong dal chilla', ['moong chilla', 'moong cheela'], '1 chilla', [140, 8, 17, 3, 4, 1.5, 25, 0]),
  dish('oats', 'Oats porridge', ['oats', 'oatmeal', 'masala oats'], '1 bowl', [230, 9, 35, 4, 6, 2, 200, 8], ['wholeGrain']),
  dish('dalia', 'Dalia', ['daliya', 'broken wheat', 'lapsi'], '1 bowl', [180, 6, 33, 5, 3, 1.8, 30, 4], ['wholeGrain']),
  dish('cornflakes', 'Cornflakes with milk', ['cornflakes', 'corn flakes', 'chocos', 'cereal'], '1 bowl', [250, 8, 42, 1.5, 5, 4, 220, 14], ['refined', 'highGI']),
  dish('bread', 'White bread', ['bread', 'white bread', 'bread slice'], '1 slice', [70, 2, 13, 0.6, 1, 0.7, 30, 1.5], ['refined', 'highGI']),
  dish('brown_bread', 'Brown bread', ['atta bread', 'whole wheat bread', 'multigrain bread'], '1 slice', [70, 3, 12, 2, 1, 0.9, 25, 1], ['wholeGrain']),
  dish('bread_butter', 'Bread butter', ['bread jam', 'butter toast'], '2 slices', [220, 4, 28, 1.2, 10, 1.4, 60, 6], ['refined', 'highGI']),
  dish('sandwich', 'Veg sandwich', ['sandwich', 'grilled sandwich'], '1 sandwich', [250, 7, 35, 3, 9, 1.5, 60, 2], ['refined']),
  dish('omelette', 'Omelette', ['omlet', 'masala omelette', 'bread omelette'], '2 eggs', [190, 13, 1, 0.3, 15, 1.8, 55, 0]),
  dish('boiled_egg', 'Boiled egg', ['egg', 'eggs', 'anda', 'ubla anda'], '1 egg', [75, 6.3, 0.6, 0, 5, 0.9, 25, 0]),
  dish('egg_bhurji', 'Egg bhurji', ['anda bhurji', 'scrambled egg'], '2 eggs', [200, 13, 3, 0.5, 15, 2, 60, 0]),
  dish('sprouts', 'Sprouts', ['moong sprouts', 'sprouts salad', 'sprouts chaat'], '1 cup', [100, 7, 18, 4, 0.5, 1.5, 20, 0]),
  dish('chai', 'Chai', ['tea', 'masala chai', 'milk tea'], '1 cup', [80, 2, 12, 0, 2.5, 0.1, 60, 10], ['caffeine', 'sweet']),
  dish('coffee', 'Coffee', ['milk coffee', 'filter coffee', 'cold coffee'], '1 cup', [90, 3, 12, 0, 3, 0.1, 90, 10], ['caffeine', 'sweet']),
  dish('green_tea', 'Green tea', ['black tea', 'lemon tea'], '1 cup', [2, 0, 0.5, 0, 0, 0, 0, 0], ['caffeine']),
  dish('milk', 'Milk', ['doodh', 'haldi milk', 'turmeric milk'], '1 glass', [120, 6.5, 9.5, 0, 6, 0.2, 240, 0]),
  dish('bournvita_milk', 'Milk with Bournvita / Horlicks', ['bournvita', 'horlicks', 'boost'], '1 glass', [190, 7.5, 27, 0.5, 6, 2.5, 280, 14], ['sweet']),
  dish('banana', 'Banana', ['kela'], '1 medium', [105, 1.3, 27, 3, 0.4, 0.3, 6, 0]),
  dish('apple', 'Apple', ['seb'], '1 medium', [95, 0.5, 25, 4.4, 0.3, 0.2, 11, 0]),
  dish('papaya', 'Papaya', ['papita'], '1 bowl', [60, 0.7, 15, 2.5, 0.2, 0.4, 30, 0]),
  dish('fruit', 'Seasonal fruit', ['fruit', 'fruits', 'fruit bowl', 'fruit salad', 'orange', 'guava', 'pear'], '1 bowl', [80, 1, 20, 3.5, 0.3, 0.4, 20, 0]),
  dish('juice', 'Packaged juice', ['juice', 'frooti', 'maaza', 'tetra pack juice'], '1 glass', [110, 0.5, 27, 0, 0, 0.3, 10, 22], ['sweet', 'refined']),

  // Lunch / dinner: grains
  dish('rice', 'Rice', ['chawal', 'steamed rice', 'plain rice', 'white rice'], '1 katori', [195, 4, 43, 0.6, 0.4, 0.3, 15, 0], ['highGI']),
  dish('jeera_rice', 'Jeera rice', [], '1 katori', [230, 4, 43, 1, 5, 0.6, 15, 0], ['highGI']),
  dish('brown_rice', 'Brown rice', [], '1 katori', [165, 3.5, 34, 2.7, 1.3, 0.8, 15, 0], ['wholeGrain']),
  dish('curd_rice', 'Curd rice', ['dahi chawal', 'thayir sadam'], '1 bowl', [220, 6, 35, 0.8, 6, 0.4, 130, 0], ['probiotic']),
  dish('lemon_rice', 'Lemon / tamarind rice', ['lemon rice', 'tamarind rice', 'pulihora'], '1 plate', [270, 4.5, 45, 1.5, 8, 0.8, 20, 0], ['highGI']),
  dish('pulao', 'Veg pulao', ['pulao', 'pulav', 'veg pulav', 'matar pulao'], '1 plate', [280, 6, 45, 3, 8, 1.5, 30, 0]),
  dish('veg_biryani', 'Veg biryani', ['biryani', 'veg biriyani'], '1 plate', [400, 9, 60, 4, 14, 2, 50, 0]),
  dish('chicken_biryani', 'Chicken biryani', ['chicken biriyani'], '1 plate', [500, 25, 60, 2, 18, 2.5, 50, 0]),
  dish('egg_biryani', 'Egg biryani', [], '1 plate', [450, 16, 60, 2, 16, 2.4, 60, 0]),
  dish('khichdi', 'Khichdi', ['dal khichdi', 'moong khichdi'], '1 bowl', [230, 8, 38, 4, 5, 1.8, 30, 0]),
  dish('fried_rice', 'Fried rice', ['veg fried rice', 'schezwan rice'], '1 plate', [330, 7, 55, 2, 9, 1, 30, 0], ['refined', 'highGI']),
  dish('roti', 'Roti', ['chapati', 'chapatti', 'phulka', 'fulka', 'tawa roti'], '1 roti', [110, 3, 18, 2.5, 2.5, 1, 12, 0], ['wholeGrain']),
  dish('tandoori_roti', 'Tandoori roti', [], '1 roti', [140, 4, 26, 3, 2, 1.3, 15, 0], ['wholeGrain']),
  dish('naan', 'Naan', ['butter naan', 'kulcha', 'rumali roti'], '1 naan', [260, 8, 45, 2, 5, 2.5, 60, 1], ['refined', 'highGI']),
  dish('bajra_roti', 'Bajra roti', ['bajra rotla', 'bajre ki roti'], '1 roti', [110, 3, 20, 3, 1.5, 1.8, 12, 0], ['wholeGrain']),
  dish('jowar_roti', 'Jowar roti', ['jowar bhakri', 'jolada rotti'], '1 roti', [100, 3, 21, 2.8, 1, 1, 8, 0], ['wholeGrain']),
  dish('ragi', 'Ragi roti / ragi mudde', ['ragi roti', 'ragi mudde', 'nachni', 'ragi malt'], '1 serving', [100, 2.5, 21, 3.5, 0.6, 1, 100, 0], ['wholeGrain']),
  dish('missi_roti', 'Missi roti', [], '1 roti', [130, 5, 20, 3.5, 3, 1.5, 20, 0], ['wholeGrain']),

  // Dals and legumes
  dish('dal', 'Dal', ['dal tadka', 'dal fry', 'yellow dal', 'arhar dal', 'toor dal', 'moong dal', 'masoor dal', 'daal', 'lentils', 'chana dal'], '1 katori', [150, 7, 20, 4, 4, 1.8, 30, 0]),
  dish('dal_makhani', 'Dal makhani', ['maa ki dal', 'kali dal', 'urad dal'], '1 katori', [230, 8, 22, 6, 12, 2.5, 60, 0]),
  dish('rajma', 'Rajma', ['rajma masala', 'kidney beans'], '1 katori', [210, 9, 30, 8, 5, 2.5, 60, 0]),
  dish('chole', 'Chole', ['chana masala', 'chhole', 'kabuli chana', 'chickpeas'], '1 katori', [230, 9, 30, 8, 7, 3, 60, 0]),
  dish('kala_chana', 'Kala chana', ['black chana', 'kala chana curry', 'ghugni'], '1 katori', [200, 9, 28, 8, 5, 3.5, 70, 0]),
  dish('lobia', 'Lobia / mixed dal', ['lobia', 'chawli', 'mixed dal', 'panchratna dal'], '1 katori', [180, 9, 25, 6, 4, 2.4, 50, 0]),
  dish('kadhi', 'Kadhi', ['kadhi pakora', 'punjabi kadhi', 'gujarati kadhi'], '1 katori', [160, 6, 14, 1, 9, 0.8, 120, 2]),
  dish('rasam', 'Rasam', [], '1 katori', [60, 2, 9, 1.5, 2, 0.8, 20, 0]),
  dish('soya_curry', 'Soya chunks curry', ['soya chunks', 'soya curry', 'soyabean', 'meal maker'], '1 katori', [180, 15, 14, 5, 7, 4, 120, 0]),

  // Vegetables
  dish('mix_veg', 'Mix veg', ['mix veg', 'mixed veg', 'mixed vegetable', 'sabzi', 'sabji', 'veg curry', 'seasonal sabzi'], '1 katori', [130, 3, 14, 4, 7, 1.2, 50, 0]),
  dish('aloo_sabzi', 'Aloo sabzi', ['aloo', 'aloo bhaji', 'dum aloo', 'jeera aloo', 'potato curry'], '1 katori', [170, 2.5, 22, 2.5, 8, 0.8, 15, 0], ['highGI']),
  dish('aloo_gobi', 'Aloo gobi', ['gobi aloo', 'gobi', 'cauliflower'], '1 katori', [150, 3, 17, 3.5, 8, 1, 30, 0]),
  dish('aloo_matar', 'Aloo matar', ['matar aloo', 'matar'], '1 katori', [170, 5, 22, 5, 7, 1.4, 25, 0]),
  dish('bhindi', 'Bhindi', ['bhindi masala', 'bhindi fry', 'okra', 'lady finger'], '1 katori', [120, 2.5, 10, 4, 8, 0.8, 80, 0]),
  dish('lauki', 'Lauki / tori', ['lauki', 'ghiya', 'bottle gourd', 'tori', 'turai', 'tinda', 'kaddu', 'pumpkin'], '1 katori', [90, 1.5, 9, 2.5, 5, 0.4, 30, 0]),
  dish('cabbage', 'Cabbage / beans sabzi', ['cabbage', 'patta gobi', 'beans', 'french beans', 'beans poriyal', 'poriyal', 'thoran'], '1 katori', [100, 2.5, 9, 3.5, 6, 0.8, 50, 0]),
  dish('baingan', 'Baingan bharta', ['baingan', 'brinjal', 'bharta', 'baingan masala'], '1 katori', [120, 2.5, 12, 5, 7, 0.8, 25, 0]),
  dish('palak', 'Palak / saag', ['palak', 'saag', 'sarson ka saag', 'methi sabzi', 'spinach', 'greens'], '1 katori', [150, 4, 10, 5, 10, 3, 200, 0]),
  dish('karela', 'Karela', ['bitter gourd', 'karela fry'], '1 katori', [110, 2.5, 10, 4, 7, 1.2, 30, 0]),
  dish('palak_paneer', 'Palak paneer', ['saag paneer'], '1 katori', [260, 12, 9, 3, 19, 3, 300, 0]),
  dish('paneer_sabzi', 'Paneer sabzi', ['paneer', 'matar paneer', 'kadai paneer', 'paneer masala', 'paneer bhurji', 'paneer curry'], '1 katori', [270, 12, 12, 3, 19, 1.5, 260, 0]),
  dish('paneer_butter_masala', 'Paneer butter masala', ['shahi paneer', 'paneer makhani', 'butter paneer'], '1 katori', [350, 13, 12, 2, 28, 1.2, 280, 4]),
  dish('malai_kofta', 'Malai kofta', ['kofta'], '1 katori', [330, 8, 18, 2, 25, 1.2, 120, 3], ['fried']),
  dish('salad', 'Salad', ['green salad', 'cucumber', 'kheera', 'onion salad', 'kachumber', 'carrot', 'gajar'], '1 plate', [35, 1.2, 7, 2.5, 0.2, 0.5, 25, 0]),

  // Non-veg
  dish('egg_curry', 'Egg curry', ['anda curry', 'egg masala'], '2 eggs', [250, 14, 8, 1.5, 18, 2.2, 70, 0]),
  dish('chicken_curry', 'Chicken curry', ['chicken', 'chicken masala', 'butter chicken', 'kadai chicken', 'chicken gravy'], '1 katori', [250, 22, 6, 1, 15, 1.5, 30, 0]),
  dish('tandoori_chicken', 'Tandoori / grilled chicken', ['tandoori chicken', 'grilled chicken', 'chicken tikka'], '2 pieces', [220, 28, 4, 0.5, 10, 1.4, 30, 0]),
  dish('fish_curry', 'Fish curry', ['fish', 'machli', 'fish fry'], '1 katori', [220, 20, 5, 1, 13, 1.2, 60, 0]),
  dish('mutton_curry', 'Mutton curry', ['mutton', 'keema', 'goat curry'], '1 katori', [300, 22, 5, 1, 22, 2.8, 30, 0]),

  // Curd and drinks
  dish('curd', 'Curd', ['dahi', 'yogurt', 'plain curd'], '1 katori', [60, 3.5, 4.5, 0, 3, 0.1, 120, 0], ['probiotic']),
  dish('raita', 'Raita', ['boondi raita', 'cucumber raita', 'veg raita'], '1 katori', [80, 3.5, 6, 0.5, 4, 0.2, 120, 0], ['probiotic']),
  dish('chaas', 'Chaas', ['buttermilk', 'chhaas', 'mattha', 'masala chaas'], '1 glass', [40, 2, 3, 0, 1.5, 0.1, 100, 0], ['probiotic']),
  dish('lassi', 'Sweet lassi', ['lassi', 'mango lassi'], '1 glass', [180, 6, 28, 0, 5, 0.2, 200, 18], ['probiotic', 'sweet']),
  dish('nimbu_pani', 'Nimbu pani', ['lemonade', 'shikanji', 'lemon water'], '1 glass', [60, 0, 15, 0, 0, 0.1, 5, 14], ['sweet']),
  dish('cold_drink', 'Cold drink', ['coke', 'pepsi', 'soft drink', 'soda', 'sprite', 'thums up', 'cola'], '1 glass (300 ml)', [130, 0, 34, 0, 0, 0, 0, 34], ['sweet', 'refined']),

  // Snacks
  dish('biscuits', 'Biscuits', ['biscuit', 'cookies', 'cookie', 'marie', 'parle g', 'good day', 'cream biscuit'], '4 biscuits', [120, 1.8, 18, 0.5, 5, 0.6, 10, 6], ['refined', 'sweet']),
  dish('rusk', 'Rusk / toast', ['rusk', 'toast', 'khari'], '2 pieces', [100, 2.5, 18, 0.5, 2, 0.6, 10, 4], ['refined']),
  dish('samosa', 'Samosa', [], '1 samosa', [260, 4, 30, 2, 14, 1, 20, 0], ['fried', 'refined']),
  dish('kachori', 'Kachori', [], '1 kachori', [280, 5, 30, 2, 16, 1.2, 20, 0], ['fried', 'refined']),
  dish('pakora', 'Pakora', ['pakoda', 'pakode', 'bhajji', 'bhajiya', 'onion pakora'], '1 plate', [280, 6, 25, 3, 18, 1.5, 40, 0], ['fried']),
  dish('vada_pav', 'Vada pav', ['vadapav'], '1 vada pav', [300, 6, 42, 3, 12, 1.5, 40, 1], ['fried', 'refined']),
  dish('pav_bhaji', 'Pav bhaji', [], '1 plate', [450, 10, 60, 7, 18, 3, 70, 2], ['refined']),
  dish('namkeen', 'Namkeen', ['bhujia', 'mixture', 'sev', 'chivda'], '30 g', [160, 4, 14, 2, 10, 1, 20, 0], ['fried']),
  dish('chips', 'Chips', ['wafers', 'kurkure', 'lays'], '1 small pack', [160, 2, 15, 1, 10, 0.4, 7, 0], ['fried', 'refined']),
  dish('maggi', 'Maggi / noodles', ['maggi', 'noodles', 'chowmein', 'hakka noodles', 'instant noodles'], '1 plate', [350, 7, 50, 2, 14, 1.5, 20, 1], ['refined']),
  dish('momos', 'Momos', ['steamed momos', 'dumplings'], '6 pieces', [250, 8, 38, 2, 6, 1.2, 30, 0], ['refined']),
  dish('pasta', 'Pasta', ['white sauce pasta', 'red sauce pasta', 'macaroni'], '1 plate', [380, 11, 55, 3, 13, 1.5, 120, 3], ['refined']),
  dish('pizza', 'Pizza', [], '2 slices', [500, 18, 58, 3, 21, 2.5, 280, 4], ['refined']),
  dish('burger', 'Burger', ['veg burger', 'aloo tikki burger'], '1 burger', [400, 10, 50, 3, 17, 2, 80, 6], ['refined', 'fried']),
  dish('bhel', 'Bhel puri', ['bhel', 'jhalmuri', 'murmura', 'puffed rice'], '1 plate', [200, 5, 35, 3, 5, 1.5, 20, 3], ['highGI']),
  dish('pani_puri', 'Pani puri', ['golgappa', 'puchka', 'gol gappe'], '6 pieces', [200, 4, 30, 2.5, 8, 1, 20, 3], ['fried']),
  dish('dhokla', 'Dhokla', ['khaman', 'khaman dhokla'], '2 pieces', [160, 6, 22, 2, 5, 1.2, 30, 3], ['probiotic']),
  dish('roasted_chana', 'Roasted chana', ['bhuna chana', 'chana', 'chickpea snack'], '30 g', [110, 6, 17, 5, 1.5, 1.9, 17, 0]),
  dish('peanuts', 'Peanuts', ['moongphali', 'roasted peanuts', 'peanut'], '20 g', [115, 5, 3, 1.7, 10, 0.5, 18, 0]),
  dish('makhana', 'Makhana', ['fox nuts', 'roasted makhana', 'lotus seeds'], '20 g', [70, 2, 15, 1.5, 0.1, 0.3, 12, 0]),
  dish('corn', 'Sweet corn / bhutta', ['bhutta', 'sweet corn', 'corn chaat', 'masala corn'], '1 cup', [130, 4.5, 27, 3.5, 2, 0.7, 5, 0]),
  dish('peanut_chikki', 'Chikki', ['chikki', 'gajak', 'til chikki'], '1 piece', [120, 3, 14, 1, 6, 0.6, 30, 9], ['sweet']),
  dish('dry_fruits', 'Dry fruits / nuts', ['dry fruits', 'almonds', 'badam', 'cashew', 'kaju', 'walnuts', 'akhrot', 'nuts', 'trail mix'], '1 small handful (20 g)', [120, 4, 5, 2, 10, 0.8, 40, 0]),

  // Sweets
  dish('gulab_jamun', 'Gulab jamun', ['gulab jamun', 'rasgulla', 'rasmalai'], '1 piece', [150, 2, 20, 0, 7, 0.3, 40, 18], ['sweet', 'fried']),
  dish('jalebi', 'Jalebi', ['imarti'], '2 pieces', [200, 1, 30, 0, 9, 0.3, 5, 22], ['sweet', 'fried', 'refined']),
  dish('halwa', 'Halwa', ['sooji halwa', 'gajar halwa', 'sheera', 'kesari'], '1 katori', [300, 4, 40, 1.5, 14, 0.8, 60, 25], ['sweet']),
  dish('kheer', 'Kheer', ['payasam', 'sewai', 'seviyan', 'phirni'], '1 katori', [220, 6, 32, 0.3, 7, 0.4, 180, 18], ['sweet']),
  dish('mithai', 'Mithai', ['mithai', 'barfi', 'ladoo', 'laddu', 'peda', 'sweet', 'sweets'], '1 piece', [150, 2.5, 20, 0.5, 7, 0.5, 40, 15], ['sweet']),
  dish('ice_cream', 'Ice cream', ['kulfi'], '1 cup', [200, 3.5, 24, 0.5, 10, 0.1, 110, 20], ['sweet']),
  dish('cake', 'Cake / pastry', ['cake', 'pastry', 'muffin', 'brownie', 'donut'], '1 piece', [300, 3, 40, 1, 15, 1, 40, 25], ['sweet', 'refined']),
  dish('chocolate', 'Chocolate', ['dairy milk', 'kitkat', '5 star', 'chocolate bar'], '1 small bar', [150, 2, 17, 0.5, 8, 0.6, 50, 15], ['sweet']),

  // Sides
  dish('papad', 'Papad', ['papadum', 'appalam'], '1 papad', [50, 2.5, 7, 1, 1.5, 0.6, 10, 0]),
  dish('pickle', 'Pickle', ['achar', 'achaar'], '1 tsp', [30, 0.2, 1, 0.3, 3, 0.2, 5, 0]),
];

// Which dishes can stand in for each other on a plate, used to suggest healthier swaps.
const ROLE_MEMBERS = {
  breakfast: ['poha', 'upma', 'idli', 'dosa', 'masala_dosa', 'uttapam', 'medu_vada', 'aloo_paratha', 'paneer_paratha', 'gobi_paratha', 'paratha', 'puri', 'chole_bhature', 'puri_sabzi', 'besan_chilla', 'moong_chilla', 'oats', 'dalia', 'cornflakes', 'bread', 'brown_bread', 'bread_butter', 'sandwich', 'omelette', 'egg_bhurji', 'boiled_egg', 'sprouts'],
  grain: ['rice', 'jeera_rice', 'brown_rice', 'curd_rice', 'lemon_rice', 'pulao', 'veg_biryani', 'chicken_biryani', 'egg_biryani', 'khichdi', 'fried_rice', 'roti', 'tandoori_roti', 'naan', 'bajra_roti', 'jowar_roti', 'ragi', 'missi_roti'],
  dal: ['dal', 'dal_makhani', 'rajma', 'chole', 'kala_chana', 'lobia', 'kadhi', 'rasam', 'sambar', 'soya_curry'],
  curry: ['mix_veg', 'aloo_sabzi', 'aloo_gobi', 'aloo_matar', 'bhindi', 'lauki', 'cabbage', 'baingan', 'palak', 'karela', 'palak_paneer', 'paneer_sabzi', 'paneer_butter_masala', 'malai_kofta', 'egg_curry', 'chicken_curry', 'tandoori_chicken', 'fish_curry', 'mutton_curry'],
  side: ['salad', 'curd', 'raita', 'papad', 'pickle', 'coconut_chutney'],
  drink: ['chai', 'coffee', 'green_tea', 'milk', 'bournvita_milk', 'juice', 'chaas', 'lassi', 'nimbu_pani', 'cold_drink'],
  snack: ['biscuits', 'rusk', 'samosa', 'kachori', 'pakora', 'vada_pav', 'pav_bhaji', 'namkeen', 'chips', 'maggi', 'momos', 'pasta', 'pizza', 'burger', 'bhel', 'pani_puri', 'dhokla', 'roasted_chana', 'peanuts', 'makhana', 'corn', 'peanut_chikki', 'dry_fruits', 'banana', 'apple', 'papaya', 'fruit'],
  sweet: ['gulab_jamun', 'jalebi', 'halwa', 'kheer', 'mithai', 'ice_cream', 'cake', 'chocolate'],
};
// Sweets are best swapped for fruit or a nutty snack rather than another sweet.
export const SWAP_POOLS = { sweet: ['sweet', 'snack'] };

const EGG_DISHES = ['omelette', 'boiled_egg', 'egg_bhurji', 'egg_biryani', 'egg_curry'];
const NONVEG_DISHES = ['chicken_biryani', 'chicken_curry', 'tandoori_chicken', 'fish_curry', 'mutton_curry'];

for (const dish of DISHES) {
  dish.role = Object.keys(ROLE_MEMBERS).find((role) => ROLE_MEMBERS[role].includes(dish.id)) ?? 'side';
  dish.diet = NONVEG_DISHES.includes(dish.id) ? 'nonveg' : EGG_DISHES.includes(dish.id) ? 'eggetarian' : 'veg';
}
