// Food library for weaning. Nutrition values are typical averages per 100 g
// (rounded, compiled from UK CoFID / USDA-style composition data) – a guide, not exact.
// Row: [name, icon, category, unit, grams per unit, kcal, protein g, carbs g, fat g, fibre g, iron mg, calcium mg, allergens]
const R = [
  // ---- Fruit ----
  ['Apple', '🍎', 'fruit', 'slice', 15, 52, 0.3, 14, 0.2, 2.4, 0.1, 6],
  ['Apple purée', '🍏', 'fruit', 'tbsp', 15, 45, 0.2, 11, 0.1, 1.5, 0.1, 4],
  ['Banana', '🍌', 'fruit', 'piece', 40, 89, 1.1, 23, 0.3, 2.6, 0.3, 5],
  ['Pear', '🍐', 'fruit', 'slice', 15, 57, 0.4, 15, 0.1, 3.1, 0.2, 9],
  ['Orange', '🍊', 'fruit', 'segment', 12, 47, 0.9, 12, 0.1, 2.4, 0.1, 40],
  ['Clementine', '🍊', 'fruit', 'segment', 8, 47, 0.9, 12, 0.2, 1.7, 0.1, 30],
  ['Mango', '🥭', 'fruit', 'piece', 15, 60, 0.8, 15, 0.4, 1.6, 0.2, 11],
  ['Strawberries', '🍓', 'fruit', 'berry', 12, 32, 0.7, 7.7, 0.3, 2, 0.4, 16],
  ['Blueberries', '🫐', 'fruit', 'tbsp', 15, 57, 0.7, 14, 0.3, 2.4, 0.3, 6],
  ['Raspberries', '🍓', 'fruit', 'berry', 4, 52, 1.2, 12, 0.7, 6.5, 0.7, 25],
  ['Grapes (quartered)', '🍇', 'fruit', 'grape', 5, 69, 0.7, 18, 0.2, 0.9, 0.4, 10],
  ['Watermelon', '🍉', 'fruit', 'piece', 20, 30, 0.6, 7.6, 0.2, 0.4, 0.2, 7],
  ['Melon', '🍈', 'fruit', 'piece', 20, 34, 0.8, 8, 0.2, 0.9, 0.2, 9],
  ['Peach', '🍑', 'fruit', 'slice', 15, 39, 0.9, 10, 0.3, 1.5, 0.3, 6],
  ['Plum', '🍑', 'fruit', 'slice', 12, 46, 0.7, 11, 0.3, 1.4, 0.2, 6],
  ['Cherries (stoned)', '🍒', 'fruit', 'cherry', 6, 63, 1.1, 16, 0.2, 2.1, 0.4, 13],
  ['Kiwi', '🥝', 'fruit', 'slice', 10, 61, 1.1, 15, 0.5, 3, 0.3, 34],
  ['Pineapple', '🍍', 'fruit', 'piece', 12, 50, 0.5, 13, 0.1, 1.4, 0.3, 13],
  ['Avocado', '🥑', 'fruit', 'tbsp', 15, 160, 2, 8.5, 14.7, 6.7, 0.6, 12],
  ['Raisins', '🍇', 'fruit', 'tbsp', 10, 299, 3.1, 79, 0.5, 3.7, 1.9, 50],
  ['Dates', '🌴', 'fruit', 'piece', 8, 282, 2.5, 75, 0.4, 8, 1, 39],
  ['Apricot', '🍑', 'fruit', 'piece', 15, 48, 1.4, 11, 0.4, 2, 0.4, 13],
  ['Fig', '🫒', 'fruit', 'piece', 20, 74, 0.8, 19, 0.3, 2.9, 0.4, 35],
  ['Coconut', '🥥', 'fruit', 'tbsp', 10, 354, 3.3, 15, 33, 9, 2.4, 14],
  ['Lemon', '🍋', 'fruit', 'slice', 8, 29, 1.1, 9, 0.3, 2.8, 0.6, 26],
  ['Papaya', '🍈', 'fruit', 'piece', 15, 43, 0.5, 11, 0.3, 1.7, 0.3, 20],
  ['Pomegranate', '🔴', 'fruit', 'tbsp', 12, 83, 1.7, 19, 1.2, 4, 0.3, 10],
  // ---- Veg ----
  ['Carrot', '🥕', 'veg', 'stick', 10, 41, 0.9, 10, 0.2, 2.8, 0.3, 33],
  ['Sweet potato', '🍠', 'veg', 'tbsp', 20, 86, 1.6, 20, 0.1, 3, 0.6, 30],
  ['Potato', '🥔', 'veg', 'tbsp', 20, 77, 2, 17, 0.1, 2.2, 0.8, 12],
  ['Mashed potato', '🥔', 'veg', 'tbsp', 20, 104, 1.9, 16, 3.6, 1.5, 0.3, 21],
  ['Broccoli', '🥦', 'veg', 'floret', 10, 34, 2.8, 7, 0.4, 2.6, 0.7, 47],
  ['Cauliflower', '🥦', 'veg', 'floret', 10, 25, 1.9, 5, 0.3, 2, 0.4, 22],
  ['Peas', '🫛', 'veg', 'tbsp', 15, 81, 5.4, 14, 0.4, 5.7, 1.5, 25],
  ['Green beans', '🫛', 'veg', 'bean', 5, 31, 1.8, 7, 0.2, 2.7, 1, 37],
  ['Sweetcorn', '🌽', 'veg', 'tbsp', 15, 86, 3.3, 19, 1.4, 2, 0.5, 2],
  ['Corn on the cob', '🌽', 'veg', 'piece', 40, 96, 3.4, 21, 1.5, 2.4, 0.5, 3],
  ['Cucumber', '🥒', 'veg', 'stick', 15, 15, 0.7, 3.6, 0.1, 0.5, 0.3, 16],
  ['Tomato', '🍅', 'veg', 'piece', 15, 18, 0.9, 3.9, 0.2, 1.2, 0.3, 10],
  ['Cherry tomatoes (quartered)', '🍅', 'veg', 'tomato', 15, 18, 0.9, 3.9, 0.2, 1.2, 0.3, 10],
  ['Pepper', '🫑', 'veg', 'strip', 10, 31, 1, 6, 0.3, 2.1, 0.4, 7],
  ['Spinach', '🥬', 'veg', 'tbsp', 15, 23, 2.9, 3.6, 0.4, 2.2, 2.7, 99],
  ['Kale', '🥬', 'veg', 'tbsp', 10, 49, 4.3, 9, 0.9, 3.6, 1.5, 150],
  ['Cabbage', '🥬', 'veg', 'tbsp', 15, 25, 1.3, 6, 0.1, 2.5, 0.5, 40],
  ['Lettuce', '🥬', 'veg', 'leaf', 8, 15, 1.4, 2.9, 0.2, 1.3, 0.9, 36],
  ['Courgette', '🥒', 'veg', 'stick', 10, 17, 1.2, 3.1, 0.3, 1, 0.4, 16],
  ['Butternut squash', '🎃', 'veg', 'tbsp', 20, 45, 1, 12, 0.1, 2, 0.7, 48],
  ['Pumpkin', '🎃', 'veg', 'tbsp', 20, 26, 1, 6.5, 0.1, 0.5, 0.8, 21],
  ['Parsnip', '🥕', 'veg', 'stick', 10, 75, 1.2, 18, 0.3, 4.9, 0.6, 36],
  ['Beetroot', '🟣', 'veg', 'piece', 15, 43, 1.6, 10, 0.2, 2.8, 0.8, 16],
  ['Aubergine', '🍆', 'veg', 'piece', 15, 25, 1, 6, 0.2, 3, 0.2, 9],
  ['Mushrooms', '🍄', 'veg', 'piece', 10, 22, 3.1, 3.3, 0.3, 1, 0.5, 3],
  ['Onion', '🧅', 'veg', 'tbsp', 10, 40, 1.1, 9, 0.1, 1.7, 0.2, 23],
  ['Garlic', '🧄', 'veg', 'clove', 3, 149, 6.4, 33, 0.5, 2.1, 1.7, 181],
  ['Leek', '🥬', 'veg', 'tbsp', 15, 61, 1.5, 14, 0.3, 1.8, 2.1, 59],
  ['Asparagus', '🌱', 'veg', 'spear', 15, 20, 2.2, 3.9, 0.1, 2.1, 2.1, 24],
  ['Edamame', '🫛', 'veg', 'tbsp', 15, 121, 12, 9, 5, 5, 2.3, 63, ['soy']],
  ['Olives (chopped)', '🫒', 'veg', 'olive', 4, 115, 0.8, 6, 10.7, 3.2, 3.3, 88],
  ['Vegetable purée', '🥣', 'veg', 'tbsp', 15, 40, 1, 8, 0.5, 2, 0.5, 20],
  // ---- Grains, bread & cereals ----
  ['Baby rice', '🍚', 'grain', 'tbsp', 5, 380, 7, 82, 1.5, 1.5, 7.5, 300],
  ['Porridge', '🥣', 'grain', 'tbsp', 20, 71, 2.5, 12, 1.5, 1.7, 0.9, 10, ['gluten']],
  ['Oats', '🌾', 'grain', 'tbsp', 8, 389, 16.9, 66, 6.9, 10.6, 4.7, 54, ['gluten']],
  ['Weetabix', '🌾', 'grain', 'biscuit', 19, 362, 12, 69, 2, 10, 12, 31, ['gluten']],
  ['Cereal (fortified)', '🥣', 'grain', 'tbsp', 5, 375, 8, 80, 2.5, 4, 12, 150, ['gluten']],
  ['Bread', '🍞', 'grain', 'slice', 36, 247, 9, 46, 3.3, 3.5, 2.5, 177, ['gluten']],
  ['Toast fingers', '🍞', 'grain', 'finger', 8, 290, 10, 53, 3.5, 4, 2.9, 180, ['gluten']],
  ['Bagel', '🥯', 'grain', 'piece', 20, 257, 10, 50, 1.6, 2.2, 3.8, 20, ['gluten']],
  ['Croissant', '🥐', 'grain', 'piece', 15, 406, 8, 46, 21, 2.6, 2, 37, ['gluten', 'milk', 'egg']],
  ['Baguette', '🥖', 'grain', 'slice', 15, 270, 9, 56, 1.5, 2.4, 2.5, 50, ['gluten']],
  ['Pitta bread', '🫓', 'grain', 'strip', 10, 275, 9, 56, 1.2, 2.2, 2.6, 86, ['gluten']],
  ['Tortilla wrap', '🌮', 'grain', 'strip', 10, 310, 8, 52, 7.5, 3.5, 3, 120, ['gluten']],
  ['Crumpet', '🍞', 'grain', 'piece', 25, 198, 6, 41, 0.9, 1.9, 1.3, 100, ['gluten']],
  ['Waffle', '🧇', 'grain', 'waffle', 35, 291, 7.9, 33, 14, 1.7, 2.2, 254, ['gluten', 'milk', 'egg']],
  ['Pancake', '🥞', 'grain', 'pancake', 25, 227, 6.4, 28, 9.7, 1, 1.8, 219, ['gluten', 'milk', 'egg']],
  ['Pasta', '🍝', 'grain', 'tbsp', 15, 158, 5.8, 31, 0.9, 1.8, 0.5, 7, ['gluten']],
  ['Spaghetti bolognese', '🍝', 'grain', 'tbsp', 20, 132, 7.5, 15, 4.5, 1.6, 1.2, 25, ['gluten']],
  ['Macaroni cheese', '🧀', 'grain', 'tbsp', 20, 164, 6.7, 17, 7.7, 0.8, 0.5, 120, ['gluten', 'milk']],
  ['Rice', '🍚', 'grain', 'tbsp', 15, 130, 2.7, 28, 0.3, 0.4, 0.2, 10],
  ['Risotto', '🍚', 'grain', 'tbsp', 20, 140, 3.5, 22, 4, 0.6, 0.4, 40, ['milk']],
  ['Couscous', '🍚', 'grain', 'tbsp', 15, 112, 3.8, 23, 0.2, 1.4, 0.4, 8, ['gluten']],
  ['Quinoa', '🍚', 'grain', 'tbsp', 15, 120, 4.4, 21, 1.9, 2.8, 1.5, 17],
  ['Noodles', '🍜', 'grain', 'tbsp', 15, 138, 4.5, 25, 2.1, 1.2, 0.6, 12, ['gluten']],
  ['Rice cakes', '🍘', 'grain', 'cake', 4, 387, 8, 81, 2.8, 4.2, 1.5, 11],
  ['Breadsticks', '🥖', 'grain', 'stick', 5, 410, 12, 72, 8, 3, 2.5, 30, ['gluten']],
  ['Crackers', '🍘', 'grain', 'cracker', 5, 440, 9, 70, 13, 3, 2.5, 40, ['gluten']],
  ['Pizza', '🍕', 'grain', 'slice', 30, 266, 11, 33, 10, 2.3, 2.5, 188, ['gluten', 'milk']],
  ['Muffin', '🧁', 'grain', 'piece', 30, 377, 5, 53, 16, 1.5, 1.6, 60, ['gluten', 'milk', 'egg']],
  ['Scone', '🍪', 'grain', 'piece', 25, 364, 7, 50, 15, 2, 1.5, 130, ['gluten', 'milk']],
  ['Teething rusk', '🍪', 'grain', 'rusk', 9, 404, 7, 77, 7, 2, 8, 400, ['gluten', 'milk']],
  ['Puffs (baby snack)', '🌽', 'grain', 'handful', 3, 400, 7, 80, 4, 4, 6, 100],
  // ---- Protein ----
  ['Chicken', '🍗', 'protein', 'tbsp', 15, 165, 31, 0, 3.6, 0, 1, 15],
  ['Turkey', '🦃', 'protein', 'tbsp', 15, 135, 29, 0, 1.6, 0, 1.4, 10],
  ['Beef mince', '🥩', 'protein', 'tbsp', 15, 250, 26, 0, 15, 0, 2.6, 18],
  ['Lamb', '🍖', 'protein', 'tbsp', 15, 258, 25, 0, 17, 0, 1.9, 17],
  ['Pork', '🥓', 'protein', 'tbsp', 15, 242, 27, 0, 14, 0, 0.9, 19],
  ['Sausage', '🌭', 'protein', 'piece', 15, 301, 12, 10, 24, 1, 1.2, 50, ['gluten']],
  ['Meatballs', '🧆', 'protein', 'meatball', 15, 197, 14, 8, 12, 0.7, 1.7, 30, ['gluten', 'egg']],
  ['Fish fingers', '🐟', 'protein', 'finger', 28, 214, 13, 19, 9, 1, 0.7, 30, ['fish', 'gluten']],
  ['Salmon', '🐟', 'protein', 'tbsp', 15, 208, 20, 0, 13, 0, 0.3, 9, ['fish']],
  ['White fish (cod)', '🐟', 'protein', 'tbsp', 15, 105, 23, 0, 0.9, 0, 0.5, 14, ['fish']],
  ['Tuna', '🐟', 'protein', 'tbsp', 15, 116, 26, 0, 1, 0, 1.3, 11, ['fish']],
  ['Sardines', '🐟', 'protein', 'piece', 15, 208, 25, 0, 11, 0, 2.9, 382, ['fish']],
  ['Prawns', '🦐', 'protein', 'prawn', 6, 99, 24, 0.2, 0.3, 0, 0.5, 70, ['shellfish']],
  ['Egg (scrambled)', '🍳', 'protein', 'tbsp', 15, 149, 10, 1.6, 11, 0, 1.3, 66, ['egg']],
  ['Egg (boiled)', '🥚', 'protein', 'quarter', 12, 155, 13, 1.1, 11, 0, 1.2, 50, ['egg']],
  ['Omelette', '🍳', 'protein', 'strip', 15, 154, 11, 0.6, 12, 0, 1.4, 50, ['egg', 'milk']],
  ['Lentils', '🫘', 'protein', 'tbsp', 15, 116, 9, 20, 0.4, 7.9, 3.3, 19],
  ['Chickpeas', '🫘', 'protein', 'tbsp', 15, 164, 8.9, 27, 2.6, 7.6, 2.9, 49],
  ['Hummus', '🫘', 'protein', 'tbsp', 15, 166, 7.9, 14, 9.6, 6, 2.4, 38, ['sesame']],
  ['Baked beans', '🫘', 'protein', 'tbsp', 15, 81, 4.8, 13, 0.4, 3.7, 1.4, 45],
  ['Kidney beans', '🫘', 'protein', 'tbsp', 15, 127, 8.7, 23, 0.5, 6.4, 2.9, 28],
  ['Tofu', '🧊', 'protein', 'cube', 10, 76, 8, 1.9, 4.8, 0.3, 5.4, 350, ['soy']],
  ['Peanut butter (smooth)', '🥜', 'protein', 'tsp', 5, 588, 25, 20, 50, 6, 1.9, 43, ['peanut']],
  ['Ground nuts', '🌰', 'protein', 'tsp', 3, 600, 20, 15, 52, 8, 3, 150, ['nuts']],
  ['Dhal', '🍛', 'protein', 'tbsp', 15, 110, 6, 16, 2.5, 4, 2, 20],
  ['Chicken curry (mild)', '🍛', 'protein', 'tbsp', 20, 140, 12, 5, 8, 1, 1, 30, ['milk']],
  ['Shepherd\'s pie', '🥧', 'protein', 'tbsp', 20, 112, 6, 10, 5, 1.2, 0.8, 25, ['milk']],
  ['Stew', '🍲', 'protein', 'tbsp', 20, 90, 7, 7, 3.5, 1.3, 1, 15],
  ['Soup', '🍲', 'protein', 'tbsp', 15, 45, 2, 6, 1.5, 1, 0.5, 15],
  // ---- Dairy ----
  ['Yoghurt (plain full-fat)', '🥛', 'dairy', 'tbsp', 15, 61, 3.5, 4.7, 3.3, 0, 0.1, 121, ['milk']],
  ['Greek yoghurt', '🥛', 'dairy', 'tbsp', 15, 133, 5.7, 4.8, 10, 0, 0.1, 126, ['milk']],
  ['Fromage frais', '🍮', 'dairy', 'pot', 45, 113, 6.8, 5.7, 7.1, 0, 0.1, 89, ['milk']],
  ['Cheddar cheese', '🧀', 'dairy', 'cube', 5, 403, 25, 1.3, 33, 0, 0.7, 721, ['milk']],
  ['Cream cheese', '🧀', 'dairy', 'tsp', 5, 342, 6, 4, 34, 0, 0.4, 98, ['milk']],
  ['Cottage cheese', '🧀', 'dairy', 'tbsp', 15, 98, 11, 3.4, 4.3, 0, 0.1, 83, ['milk']],
  ['Mozzarella', '🧀', 'dairy', 'piece', 8, 280, 28, 3, 17, 0, 0.4, 505, ['milk']],
  ['Halloumi', '🧀', 'dairy', 'piece', 10, 321, 22, 2, 25, 0, 0.3, 700, ['milk']],
  ['Butter', '🧈', 'dairy', 'tsp', 5, 717, 0.9, 0.1, 81, 0, 0, 24, ['milk']],
  ['Custard', '🍮', 'dairy', 'tbsp', 15, 118, 3, 17, 4.5, 0, 0.1, 110, ['milk', 'egg']],
  ['Rice pudding', '🍮', 'dairy', 'tbsp', 15, 108, 3.3, 18, 2.5, 0.2, 0.1, 100, ['milk']],
  ['Ice cream', '🍦', 'dairy', 'scoop', 35, 207, 3.5, 24, 11, 0.7, 0.1, 128, ['milk', 'egg']],
  // ---- Snacks & treats ----
  ['Biscuit', '🍪', 'treat', 'biscuit', 8, 480, 6, 66, 21, 2, 2, 100, ['gluten', 'milk']],
  ['Cake', '🍰', 'treat', 'slice', 30, 371, 5, 53, 16, 1, 1.4, 60, ['gluten', 'milk', 'egg']],
  ['Birthday cake', '🎂', 'treat', 'slice', 40, 390, 4, 55, 17, 0.8, 1.2, 50, ['gluten', 'milk', 'egg']],
  ['Chocolate', '🍫', 'treat', 'square', 5, 535, 7.6, 59, 30, 3.4, 2.3, 189, ['milk']],
  ['Doughnut', '🍩', 'treat', 'piece', 20, 452, 5, 51, 25, 1.7, 2, 60, ['gluten', 'milk', 'egg']],
  ['Popcorn (plain)', '🍿', 'treat', 'handful', 4, 387, 13, 78, 4.5, 15, 3.2, 7],
  ['Chips / fries', '🍟', 'treat', 'chip', 5, 312, 3.4, 41, 15, 3.8, 0.8, 18],
  ['Crisps', '🥔', 'treat', 'crisp', 2, 536, 7, 53, 34, 4.4, 1.6, 24],
  ['Jelly', '🍮', 'treat', 'tbsp', 15, 62, 1.2, 15, 0, 0, 0.1, 3],
  ['Honey (12m+ only)', '🍯', 'treat', 'tsp', 7, 304, 0.3, 82, 0, 0.2, 0.4, 6],
  ['Jam', '🍓', 'treat', 'tsp', 7, 278, 0.4, 69, 0.1, 1, 0.5, 20],
  ['Fruit pouch', '🧃', 'fruit', 'pouch', 90, 60, 0.6, 13, 0.3, 1.8, 0.3, 10],
  ['Smoothie', '🥤', 'fruit', 'sip', 15, 55, 0.8, 12, 0.3, 1, 0.2, 20],
  // ---- Drinks ----
  ['Water', '💧', 'drink', 'sip', 10, 0, 0, 0, 0, 0, 0, 0],
  ['Fruit juice (diluted)', '🧃', 'drink', 'sip', 10, 22, 0.3, 5, 0, 0.1, 0.1, 5],
];

export const FOOD_CATS = [
  { id: 'fruit', label: 'Fruit', icon: '🍓' },
  { id: 'veg', label: 'Veg', icon: '🥦' },
  { id: 'grain', label: 'Grains', icon: '🍞' },
  { id: 'protein', label: 'Protein', icon: '🍗' },
  { id: 'dairy', label: 'Dairy', icon: '🧀' },
  { id: 'treat', label: 'Treats', icon: '🍪' },
  { id: 'drink', label: 'Drinks', icon: '🧃' },
  { id: 'custom', label: 'Mine', icon: '✨' },
];

export const ALLERGENS = {
  milk: 'Milk', egg: 'Egg', peanut: 'Peanut', nuts: 'Tree nuts', sesame: 'Sesame', fish: 'Fish',
  shellfish: 'Shellfish', gluten: 'Gluten / wheat', soy: 'Soya',
};

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const FOOD_LIB = R.map(([name, icon, cat, unit, g, kcal, protein, carbs, fat, fibre, iron, calcium, allergens = []]) => ({
  id: slug(name), name, icon, cat, unit, g, per100: { kcal, protein, carbs, fat, fibre, iron, calcium }, allergens, builtin: true,
}));

export const NUTRIENTS = [
  { k: 'kcal', label: 'Energy', unit: 'kcal', dp: 0 },
  { k: 'protein', label: 'Protein', unit: 'g', dp: 1 },
  { k: 'carbs', label: 'Carbs', unit: 'g', dp: 1 },
  { k: 'fat', label: 'Fat', unit: 'g', dp: 1 },
  { k: 'fibre', label: 'Fibre', unit: 'g', dp: 1 },
  { k: 'iron', label: 'Iron', unit: 'mg', dp: 1 },
  { k: 'calcium', label: 'Calcium', unit: 'mg', dp: 0 },
];

/** All foods: built-in library + the user's own foods (custom foods override by id). */
export function allFoods(custom = []) {
  const map = new Map(FOOD_LIB.map((f) => [f.id, f]));
  custom.forEach((f) => map.set(f.id, { ...map.get(f.id), ...f }));
  return [...map.values()];
}

export function findFood(foods, idOrName) {
  if (!idOrName) return null;
  const s = slug(idOrName);
  return foods.find((f) => f.id === idOrName || f.id === s || f.name.toLowerCase() === String(idOrName).toLowerCase()) || null;
}

/** Nutrition for a list of {food, qty} items. */
export function nutritionOf(items, foods) {
  const tot = Object.fromEntries(NUTRIENTS.map((n) => [n.k, 0]));
  let known = 0;
  (items || []).forEach((it) => {
    const f = findFood(foods, it.food);
    if (!f?.per100) return;
    known++;
    const grams = (+it.qty || 0) * (f.g || 0);
    NUTRIENTS.forEach((n) => { tot[n.k] += ((f.per100[n.k] || 0) * grams) / 100; });
  });
  return { ...tot, known };
}

export const newFoodId = (name) => `c-${slug(name)}`;

// ---------- cartoon icons from the web ----------
// Iconify serves open-licence emoji/clip-art sets (Fluent Emoji – MIT, Noto – Apache 2.0,
// Twemoji – CC-BY 4.0, OpenMoji – CC-BY-SA 4.0). We prefer colourful cartoony sets.
const PREFERRED = ['fluent-emoji-flat', 'noto', 'twemoji', 'openmoji', 'emojione', 'fxemoji', 'streamline-emojis', 'flat-color-icons'];

export async function searchFoodIcons(name, limit = 8) {
  const q = name.toLowerCase().replace(/\(.*?\)/g, '').trim();
  const words = [q, ...q.split(/\s+/).filter((w) => w.length > 2).reverse()];
  const found = [];
  for (const w of [...new Set(words)]) {
    try {
      const res = await fetch(`https://api.iconify.design/search?query=${encodeURIComponent(w)}&limit=64&prefixes=${PREFERRED.join(',')}`);
      if (!res.ok) continue;
      const data = await res.json();
      const icons = (data.icons || []).sort((a, b) => PREFERRED.indexOf(a.split(':')[0]) - PREFERRED.indexOf(b.split(':')[0]));
      icons.forEach((i) => { if (!found.includes(i)) found.push(i); });
      if (found.length >= limit) break;
    } catch { /* offline */ }
  }
  return found.slice(0, limit).map((i) => {
    const [prefix, icon] = i.split(':');
    return { id: i, url: `https://api.iconify.design/${prefix}/${icon}.svg` };
  });
}

/** Download an SVG icon and keep it as a data URL so it works offline afterwards. */
export async function iconToDataUrl(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('icon download failed');
  const svg = await res.text();
  return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
}

