import { existsSync } from 'node:fs'
import { posix, resolve } from 'node:path'
import type { ImageMetadata } from 'astro'
import { getImage } from 'astro:assets'
import { getEntry, render } from 'astro:content'
import { pages, REPO } from './pages'

const root = resolve(process.cwd(), '..')
const screenshots = import.meta.glob<ImageMetadata>('../../../docs/images/*.webp', {
  eager: true,
  import: 'default',
})

function rewriteLink(file: string, href: string) {
  if (/^([a-z]+:|#)/i.test(href)) return href
  const [path = '', hash] = href.split('#')
  const target = posix.join(posix.dirname(file), path)
  if (!existsSync(resolve(root, target))) throw new Error(`${file} links to ${href}, which doesn't exist`)
  const page = pages.find((page) => page.file === target)
  const url = page ? `/${page.path}/` : `${REPO}/blob/main/${target}`
  return hash ? `${url}#${hash}` : url
}

async function rewriteImage(file: string, src: string, width: number) {
  const image = screenshots[`../../../${posix.join(posix.dirname(file), src)}`]
  if (!image) throw new Error(`${file} shows ${src}, which isn't in docs/images`)
  const { src: url, srcSet, attributes } = await getImage({ src: image, width, densities: [1, 2] })
  return `src="${url}" srcset="${srcSet.attribute}" height="${attributes.height}" loading="lazy"`
}

export async function loadDoc(file: string) {
  const entry = await getEntry('docs', file)
  if (!entry?.rendered) throw new Error(`${file} is missing`)
  const { headings } = await render(entry)
  const title = headings.find((heading) => heading.depth === 1)?.text
  if (!title) throw new Error(`${file} has no title`)

  let html = entry.rendered.html.replace(/ href="([^"]*)"/g, (_, href) => ` href="${rewriteLink(file, href)}"`)
  for (const [tag, src = '', width] of html.matchAll(/<img src="([^"]*)" width="(\d+)"[^>]*>/g)) {
    html = html.replace(tag, tag.replace(`src="${src}"`, await rewriteImage(file, src, Number(width))))
  }
  return { title, html, sections: headings.filter((heading) => heading.depth === 2) }
}

export async function latestVersion() {
  const entry = await getEntry('docs', 'CHANGELOG.md')
  const [, version, date] = entry?.body?.match(/^## (\d+\.\d+\.\d+) - (\d{4}-\d{2}-\d{2})$/m) ?? []
  if (!version || !date) throw new Error('CHANGELOG.md has no release')
  return { version, date: new Date(date) }
}
