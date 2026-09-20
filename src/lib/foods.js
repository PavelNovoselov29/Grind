// Small food database (values per 100 g) + daily goal estimate.
// kcal = calories, protein/carbs/fat in grams.

export const FOODS = [
  // ---- Meat, fish, eggs ----
  { name: 'Chicken breast', kcal: 165, protein: 31, carbs: 0, fat: 3.6 },
  { name: 'Chicken thigh (skinless)', kcal: 209, protein: 18, carbs: 0, fat: 15 },
  { name: 'Turkey breast', kcal: 111, protein: 24, carbs: 0, fat: 1.5 },
  { name: 'Beef (lean)', kcal: 187, protein: 26, carbs: 0, fat: 9 },
  { name: 'Ground beef', kcal: 250, protein: 18, carbs: 0, fat: 20 },
  { name: 'Pork tenderloin', kcal: 143, protein: 21, carbs: 0, fat: 6 },
  { name: 'Pork (lean)', kcal: 242, protein: 27, carbs: 0, fat: 14 },
  { name: 'Ham (poultry)', kcal: 105, protein: 18, carbs: 1, fat: 3 },
  { name: 'Ham (pork)', kcal: 145, protein: 18, carbs: 1, fat: 8 },
  { name: 'Salami', kcal: 336, protein: 20, carbs: 1, fat: 28 },
  { name: 'Sausage', kcal: 300, protein: 14, carbs: 2, fat: 27 },
  { name: 'Hot dog', kcal: 290, protein: 12, carbs: 3, fat: 25 },
  { name: 'Bacon', kcal: 541, protein: 37, carbs: 1.4, fat: 42 },
  { name: 'Egg', kcal: 155, protein: 13, carbs: 1.1, fat: 11 },
  { name: 'Egg white', kcal: 52, protein: 11, carbs: 0.7, fat: 0.2 },
  { name: 'Salmon', kcal: 208, protein: 20, carbs: 0, fat: 13 },
  { name: 'Tuna (in water)', kcal: 116, protein: 26, carbs: 0, fat: 1 },
  { name: 'Mackerel', kcal: 205, protein: 19, carbs: 0, fat: 14 },
  { name: 'Sardines (in oil)', kcal: 208, protein: 25, carbs: 0, fat: 11 },
  { name: 'Shrimp', kcal: 99, protein: 24, carbs: 0.2, fat: 0.3 },

  // ---- Dairy ----
  { name: 'Quark (low-fat)', kcal: 98, protein: 17, carbs: 3.5, fat: 2 },
  { name: 'Cottage cheese', kcal: 98, protein: 11, carbs: 3.4, fat: 4.3 },
  { name: 'Greek yogurt', kcal: 97, protein: 9, carbs: 4, fat: 5 },
  { name: 'Plain yogurt (3%)', kcal: 61, protein: 3.5, carbs: 4.7, fat: 3.3 },
  { name: 'Skyr', kcal: 63, protein: 11, carbs: 4, fat: 0.2 },
  { name: 'Kefir', kcal: 41, protein: 3.3, carbs: 4.5, fat: 1 },
  { name: 'Milk (semi-skimmed)', kcal: 47, protein: 3.4, carbs: 4.8, fat: 1.5 },
  { name: 'Milk (whole)', kcal: 64, protein: 3.3, carbs: 4.7, fat: 3.6 },
  { name: 'Edam', kcal: 341, protein: 25, carbs: 0, fat: 26 },
  { name: 'Mozzarella', kcal: 253, protein: 18, carbs: 2.2, fat: 19 },
  { name: 'Gouda', kcal: 356, protein: 25, carbs: 2, fat: 27 },
  { name: 'Parmesan', kcal: 431, protein: 38, carbs: 4, fat: 29 },
  { name: 'Processed cheese', kcal: 280, protein: 10, carbs: 6, fat: 23 },
  { name: 'Butter', kcal: 717, protein: 0.8, carbs: 0.6, fat: 81 },
  { name: 'Sour cream', kcal: 198, protein: 2.4, carbs: 3.5, fat: 20 },
  { name: 'Whipping cream (33%)', kcal: 340, protein: 2.5, carbs: 3, fat: 35 },

  // ---- Bread, grains, sides ----
  { name: 'Rice (cooked)', kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 },
  { name: 'Pasta (cooked)', kcal: 158, protein: 6, carbs: 31, fat: 0.9 },
  { name: 'Potatoes (boiled)', kcal: 87, protein: 2, carbs: 20, fat: 0.1 },
  { name: 'Couscous (cooked)', kcal: 112, protein: 3.8, carbs: 23, fat: 0.2 },
  { name: 'Bulgur (cooked)', kcal: 83, protein: 3, carbs: 19, fat: 0.2 },
  { name: 'Quinoa (cooked)', kcal: 120, protein: 4.4, carbs: 21, fat: 1.9 },
  { name: 'Oats', kcal: 379, protein: 13, carbs: 67, fat: 7 },
  { name: 'Muesli', kcal: 375, protein: 9, carbs: 66, fat: 6 },
  { name: 'Corn flakes', kcal: 357, protein: 7, carbs: 84, fat: 0.9 },
  { name: 'Whole-grain bread', kcal: 247, protein: 13, carbs: 41, fat: 3.4 },
  { name: 'Toast bread', kcal: 265, protein: 9, carbs: 49, fat: 3.5 },
  { name: 'Bread roll', kcal: 293, protein: 9, carbs: 55, fat: 3.5 },
  { name: 'Rice cakes', kcal: 387, protein: 8, carbs: 82, fat: 3 },

  // ---- Legumes and plant proteins ----
  { name: 'Lentils (cooked)', kcal: 116, protein: 9, carbs: 20, fat: 0.4 },
  { name: 'Beans (cooked)', kcal: 127, protein: 8.7, carbs: 22, fat: 0.5 },
  { name: 'Chickpeas (cooked)', kcal: 164, protein: 9, carbs: 27, fat: 2.6 },
  { name: 'Peas', kcal: 81, protein: 5.4, carbs: 14, fat: 0.4 },
  { name: 'Tofu', kcal: 76, protein: 8, carbs: 1.9, fat: 4.8 },

  // ---- Vegetables ----
  { name: 'Tomato', kcal: 18, protein: 0.9, carbs: 3.9, fat: 0.2 },
  { name: 'Cucumber', kcal: 15, protein: 0.7, carbs: 3.6, fat: 0.1 },
  { name: 'Bell pepper', kcal: 31, protein: 1, carbs: 6, fat: 0.3 },
  { name: 'Carrot', kcal: 41, protein: 0.9, carbs: 10, fat: 0.2 },
  { name: 'Broccoli', kcal: 34, protein: 2.8, carbs: 7, fat: 0.4 },
  { name: 'Cauliflower', kcal: 25, protein: 1.9, carbs: 5, fat: 0.3 },
  { name: 'Spinach', kcal: 23, protein: 2.9, carbs: 3.6, fat: 0.4 },
  { name: 'Onion', kcal: 40, protein: 1.1, carbs: 9, fat: 0.1 },
  { name: 'Corn (sweet)', kcal: 86, protein: 3.2, carbs: 19, fat: 1.2 },
  { name: 'Lettuce', kcal: 15, protein: 1.4, carbs: 2.9, fat: 0.2 },

  // ---- Fruit ----
  { name: 'Banana', kcal: 89, protein: 1.1, carbs: 23, fat: 0.3 },
  { name: 'Apple', kcal: 52, protein: 0.3, carbs: 14, fat: 0.2 },
  { name: 'Pear', kcal: 57, protein: 0.4, carbs: 15, fat: 0.1 },
  { name: 'Orange', kcal: 47, protein: 0.9, carbs: 12, fat: 0.1 },
  { name: 'Strawberries', kcal: 32, protein: 0.7, carbs: 8, fat: 0.3 },
  { name: 'Blueberries', kcal: 57, protein: 0.7, carbs: 14, fat: 0.3 },
  { name: 'Grapes', kcal: 69, protein: 0.7, carbs: 18, fat: 0.2 },
  { name: 'Kiwi', kcal: 61, protein: 1.1, carbs: 15, fat: 0.5 },
  { name: 'Watermelon', kcal: 30, protein: 0.6, carbs: 8, fat: 0.2 },
  { name: 'Avocado', kcal: 160, protein: 2, carbs: 9, fat: 15 },
  { name: 'Raisins', kcal: 299, protein: 3, carbs: 79, fat: 0.5 },

  // ---- Nuts and seeds ----
  { name: 'Almonds', kcal: 579, protein: 21, carbs: 22, fat: 50 },
  { name: 'Walnuts', kcal: 654, protein: 15, carbs: 14, fat: 65 },
  { name: 'Cashews', kcal: 553, protein: 18, carbs: 30, fat: 44 },
  { name: 'Peanuts', kcal: 567, protein: 26, carbs: 16, fat: 49 },
  { name: 'Peanut butter', kcal: 588, protein: 25, carbs: 20, fat: 50 },
  { name: 'Sunflower seeds', kcal: 584, protein: 21, carbs: 20, fat: 51 },
  { name: 'Chia seeds', kcal: 486, protein: 17, carbs: 42, fat: 31 },

  // ---- Supplements, fats, sweets and other ----
  { name: 'Whey protein (powder)', kcal: 380, protein: 78, carbs: 8, fat: 5 },
  { name: 'Protein bar', kcal: 350, protein: 33, carbs: 30, fat: 10 },
  { name: 'Olive oil', kcal: 884, protein: 0, carbs: 0, fat: 100 },
  { name: 'Sunflower oil', kcal: 884, protein: 0, carbs: 0, fat: 100 },
  { name: 'Honey', kcal: 304, protein: 0.3, carbs: 82, fat: 0 },
  { name: 'Sugar', kcal: 387, protein: 0, carbs: 100, fat: 0 },
  { name: 'Jam', kcal: 250, protein: 0.4, carbs: 60, fat: 0.1 },
  { name: 'Ketchup', kcal: 112, protein: 1.2, carbs: 26, fat: 0.1 },
  { name: 'Mayonnaise', kcal: 680, protein: 1, carbs: 2, fat: 75 },
  { name: 'Dark chocolate (70%)', kcal: 598, protein: 7.8, carbs: 46, fat: 43 },
  { name: 'Milk chocolate', kcal: 535, protein: 7.7, carbs: 59, fat: 30 },
  { name: 'Fries', kcal: 312, protein: 3.4, carbs: 41, fat: 15 },
  { name: 'Pizza', kcal: 266, protein: 11, carbs: 33, fat: 10 },
]

// Ikona jidla - klic do sady v components/foodGlyphs.jsx (driv tu byly
// emoji; ty vykresluje operacni system, takze na kazdem zarizeni vypadaly
// jinak a neslo jim nastavit barvu).
const FOOD_GLYPH = {
  'Chicken breast': 'chicken',
  'Chicken thigh (skinless)': 'chicken',
  'Turkey breast': 'turkey',
  'Beef (lean)': 'steak',
  'Ground beef': 'steak',
  'Pork tenderloin': 'steak',
  'Pork (lean)': 'steak',
  'Ham (poultry)': 'ham',
  'Ham (pork)': 'ham',
  Salami: 'ham',
  Sausage: 'hotdog',
  'Hot dog': 'hotdog',
  Bacon: 'bacon',
  Egg: 'egg',
  'Egg white': 'egg',
  Salmon: 'fish',
  'Tuna (in water)': 'fish',
  Mackerel: 'fish',
  'Sardines (in oil)': 'fish',
  Shrimp: 'shrimp',
  'Quark (low-fat)': 'cheese',
  'Cottage cheese': 'cheese',
  'Greek yogurt': 'milk',
  'Plain yogurt (3%)': 'milk',
  Skyr: 'milk',
  Kefir: 'milk',
  'Milk (semi-skimmed)': 'milk',
  'Milk (whole)': 'milk',
  Edam: 'cheese',
  Mozzarella: 'cheese',
  Gouda: 'cheese',
  Parmesan: 'cheese',
  'Processed cheese': 'cheese',
  Butter: 'butter',
  'Sour cream': 'milk',
  'Whipping cream (33%)': 'milk',
  'Rice (cooked)': 'rice',
  'Pasta (cooked)': 'pasta',
  'Potatoes (boiled)': 'potato',
  'Couscous (cooked)': 'rice',
  'Bulgur (cooked)': 'rice',
  'Quinoa (cooked)': 'rice',
  Oats: 'cereal',
  Muesli: 'cereal',
  'Corn flakes': 'cereal',
  'Whole-grain bread': 'bread',
  'Toast bread': 'bread',
  'Bread roll': 'baguette',
  'Rice cakes': 'ricecracker',
  'Lentils (cooked)': 'beans',
  'Beans (cooked)': 'beans',
  'Chickpeas (cooked)': 'beans',
  Peas: 'peas',
  Tofu: 'fishcake',
  Tomato: 'tomato',
  Cucumber: 'cucumber',
  'Bell pepper': 'pepper',
  Carrot: 'carrot',
  Broccoli: 'broccoli',
  Cauliflower: 'broccoli',
  Spinach: 'leafy',
  Onion: 'onion',
  'Corn (sweet)': 'corn',
  Lettuce: 'leafy',
  Banana: 'banana',
  Apple: 'apple',
  Pear: 'pear',
  Orange: 'orange',
  Strawberries: 'strawberry',
  Blueberries: 'blueberry',
  Grapes: 'grapes',
  Kiwi: 'kiwi',
  Watermelon: 'watermelon',
  Avocado: 'avocado',
  Raisins: 'grapes',
  Almonds: 'chestnut',
  Walnuts: 'chestnut',
  Cashews: 'peanut',
  Peanuts: 'peanut',
  'Peanut butter': 'peanut',
  'Sunflower seeds': 'seeds',
  'Chia seeds': 'sprout',
  'Whey protein (powder)': 'drink',
  'Protein bar': 'chocolate',
  'Olive oil': 'olive',
  'Sunflower oil': 'seeds',
  Honey: 'honey',
  Sugar: 'candy',
  Jam: 'strawberry',
  Ketchup: 'tomato',
  Mayonnaise: 'egg',
  'Dark chocolate (70%)': 'chocolate',
  'Milk chocolate': 'chocolate',
  Fries: 'fries',
  Pizza: 'pizza',
}

// Emoji "image" of a food by name; unknown food gets a plate.
export function foodGlyph(name) {
  return FOOD_GLYPH[name] || 'plate'
}

// Scale a food (per 100 g) to a given amount in grams.
export function scaleFood(food, grams) {
  const k = (Number(grams) || 0) / 100
  return {
    kcal: Math.round(food.kcal * k),
    protein: Math.round(food.protein * k * 10) / 10,
    carbs: Math.round(food.carbs * k * 10) / 10,
    fat: Math.round(food.fat * k * 10) / 10,
  }
}

// Estimate a daily goal from body weight and mode (cut / maintain / bulk).
export function calcGoal(bodyweight, mode = 'maintain') {
  const bw = Number(bodyweight) || 75
  const kcalPerKg = { cut: 28, maintain: 33, bulk: 38 }[mode] ?? 33
  const calories = Math.round((bw * kcalPerKg) / 10) * 10
  const protein = Math.round(bw * 2) // 2 g/kg
  const fat = Math.round(bw * 1) // 1 g/kg
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4))
  return { calories, protein, carbs, fat }
}
