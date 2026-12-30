import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { pages } from './lib/pages'

const docs = defineCollection({
  loader: glob({
    base: '..',
    pattern: pages.map((page) => page.file),
    generateId: ({ entry }) => entry,
  }),
})

export const collections = { docs }
