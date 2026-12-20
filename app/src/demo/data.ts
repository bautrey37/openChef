import type { Idea, Ingredient, Recipe } from '../api'

const item = (
  key: string,
  name: string,
  quantity: number,
  unit: string,
  usQuantity = quantity,
  usUnit = unit,
): Ingredient => ({
  key,
  name,
  metric: { quantity, unit },
  us: { quantity: usQuantity, unit: usUnit },
})

export const recipe: Recipe = {
  title: 'Lemony chicken and spinach rice',
  description: 'Garlicky rice with leftover chicken and wilted spinach, finished with lemon.',
  servings: 2,
  total_minutes: 30,
  uses_up: ['spinach', 'lemon', 'leftover chicken'],
  groups: [
    {
      key: 'main',
      name: 'Ingredients',
      items: [
        item('rice', 'rice', 150, 'g', 0.75, 'cup'),
        item('oil', 'olive oil', 1, 'tbsp'),
        item('onion', 'onion, finely chopped', 1, 'medium'),
        item('garlic', 'garlic cloves, minced', 3, ''),
        item('stock', 'chicken stock', 400, 'ml', 1.75, 'cup'),
        item('chicken', 'leftover chicken, shredded', 200, 'g', 7, 'oz'),
        item('spinach', 'spinach', 100, 'g', 3.5, 'oz'),
        item('lemon', 'lemon, zest and juice', 0.5, ''),
      ],
    },
  ],
  steps: [
    {
      key: 's1',
      title: 'Soften the onion',
      text: 'Warm the oil in a pan over medium heat and cook the onion until soft, about 5 minutes.',
      uses: ['oil', 'onion'],
      timer_minutes: 5,
    },
    {
      key: 's2',
      title: 'Toast the rice',
      text: 'Add the garlic and rice and stir for a minute until the rice is coated.',
      uses: ['garlic', 'rice'],
      timer_minutes: null,
    },
    {
      key: 's3',
      title: 'Simmer',
      text: 'Pour in the stock, bring to a boil, cover and simmer on low.',
      uses: ['stock'],
      timer_minutes: 15,
    },
    {
      key: 's4',
      title: 'Add chicken and spinach',
      text: 'Stir in the chicken and spinach, cover and let the spinach wilt.',
      uses: ['chicken', 'spinach'],
      timer_minutes: 3,
    },
    {
      key: 's5',
      title: 'Finish with lemon',
      text: 'Stir in the lemon zest and juice. Taste and season.',
      uses: ['lemon'],
      timer_minutes: null,
    },
  ],
  notes: [{ key: 'n1', label: 'Leftovers', text: 'Keeps 2 days in the fridge.' }],
}

export const ideas: Idea[] = [
  {
    title: 'Lemony chicken and spinach rice',
    summary: 'Leftover chicken and spinach stirred through garlicky rice with lemon.',
    minutes: 30,
  },
  {
    title: 'Spinach and chicken frittata',
    summary: 'Eggs, spinach and chicken baked in one pan, finished with lemon.',
    minutes: 25,
  },
  {
    title: 'Chicken, lemon and spinach orzo soup',
    summary: 'A light broth with orzo, the leftover chicken and a squeeze of lemon.',
    minutes: 35,
  },
]

export const pantryText = `Staples
rice, oats, olive oil, garlic, onions, eggs

Use up
spinach, half a lemon, leftover chicken

Swaps
honey for sugar, not in baking`

export const proposedPantryText = `Staples
rice, oats, olive oil, garlic, onions, eggs, rice vinegar

Use up
spinach, leftover chicken, mushrooms

Swaps
honey for sugar, not in baking`
