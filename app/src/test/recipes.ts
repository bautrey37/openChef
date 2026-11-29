import type { Recipe } from '../api'

export function casserole(): Recipe {
  return {
    title: 'Sweet potato casserole with pecan topping',
    description: 'A creamy, lightly spiced base under a crunchy crumble.',
    servings: 10,
    total_minutes: 120,
    uses_up: ['sweet potatoes'],
    groups: [
      {
        key: 'filling',
        name: 'For the filling',
        items: [
          {
            key: 'potato',
            name: 'sweet potatoes',
            metric: { quantity: 5, unit: 'medium' },
            us: { quantity: 5, unit: 'medium' },
          },
          {
            key: 'sugar',
            name: 'brown sugar',
            metric: { quantity: 100, unit: 'g' },
            us: { quantity: 0.5, unit: 'cup' },
          },
        ],
      },
      {
        key: 'topping',
        name: 'For the topping',
        items: [
          {
            key: 'pecans',
            name: 'pecans, chopped',
            metric: { quantity: 110, unit: 'g' },
            us: { quantity: 1, unit: 'cup' },
          },
        ],
      },
    ],
    steps: [
      {
        key: 'roast',
        title: 'Roast the sweet potatoes',
        text: 'Roast at 200°C (400°F) until soft.',
        uses: ['potato'],
        timer_minutes: 50,
      },
      {
        key: 'top',
        title: 'Make the topping',
        text: 'Fold in the pecans.',
        uses: ['pecans'],
        timer_minutes: null,
      },
    ],
    notes: [{ key: 'ahead', label: 'Make ahead', text: 'Assemble a day early.' }],
  }
}
