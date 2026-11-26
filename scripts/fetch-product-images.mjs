// Downloads a real photo for every seed product and stores it under
// public/images/products/<slug>.jpg, then regenerates:
//   * src/data/product-images.js   (product name -> /images/products/<slug>.jpg)
//   * public/images/products/credits.json (source / license / author per image)
//
// Sources (in order): Openverse (CC0 / CC-BY / CC-BY-SA), then Wikimedia
// Commons. Queries are built from the product name minus measurements
// ("Deformed Bar 16mm x 6m" -> "Deformed Bar") because both APIs AND all
// tokens. Products that cannot be matched keep the emoji fallback.
//
// Usage:
//   node scripts/fetch-product-images.mjs               # fetch missing only
//   node scripts/fetch-product-images.mjs --force       # re-download everything
//   node scripts/fetch-product-images.mjs --only holcim # substring name filter

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { SEED_PRODUCTS } from '../src/data/seed-data.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = join(root, 'public', 'images', 'products')
const CREDITS_PATH = join(OUT_DIR, 'credits.json')
const MANIFEST_PATH = join(root, 'src', 'data', 'product-images.js')
const UA = 'CitiHardwareSeedImages/1.0 (educational demo project)'

const args = process.argv.slice(2)
const FORCE = args.includes('--force')
const onlyIdx = args.indexOf('--only')
const ONLY = onlyIdx >= 0 ? String(args[onlyIdx + 1] || '').toLowerCase() : ''

const CATEGORY_KEYWORD = {
  cement: 'cement bag',
  paints: 'paint can',
  lumber: 'lumber board',
  steel: 'steel bar',
  electrical: 'electrical wire',
  plumbing: 'pvc pipe',
  handtools: 'hand tool',
  powertools: 'power tool',
  safety: 'safety helmet',
  accessories: 'screws bolts',
}

// Subject nouns that must appear in a candidate title for it to be relevant
// to the product's category (a bird photo never matches "Eagle Cement").
const CATEGORY_NOUNS = {
  cement: ['cement', 'concrete', 'mortar', 'grout', 'adhesive', 'plaster', 'sand', 'gravel'],
  paints: ['paint', 'primer', 'thinner', 'roller', 'brush', 'tape', 'enamel', 'lacquer'],
  lumber: ['wood', 'lumber', 'plywood', 'timber', 'board', 'plank'],
  steel: ['steel', 'rebar', 'deformed', 'sheet metal', 'galvanized'],
  electrical: ['wire', 'cable', 'conduit', 'outlet', 'switch', 'breaker', 'bulb'],
  plumbing: ['pipe', 'pvc', 'faucet', 'valve', 'fitting', 'drain'],
  handtools: ['wrench', 'plier', 'saw', 'hammer', 'screwdriver', 'tool', 'level'],
  powertools: ['drill', 'grinder', 'saw', 'tool', 'driver', 'jigsaw'],
  safety: ['helmet', 'glove', 'goggle', 'vest', 'mask', 'boots', 'harness', 'safety'],
  accessories: ['screw', 'nail', 'bolt', 'hinge', 'lock', 'sealant', 'anchor', 'fastener'],
}

const slugify = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

// "Deformed Bar 16mm x 6m" -> "Deformed Bar"; "LED Bulb 9W (E27)" -> "LED Bulb"
function coreQuery(name) {
  return name
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[#"]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !/\d/.test(w) && !/^(x|and|with|the)$/i.test(w))
    .join(' ')
    .trim()
}

function queryVariants(product) {
  const core = coreQuery(product.name)
  const brand = product.brand && !/^generic$/i.test(product.brand) ? product.brand : ''
  const brandInCore = brand && core.toLowerCase().includes(brand.toLowerCase())
  const kw = CATEGORY_KEYWORD[product.category] || ''
  const variants = []
  const push = (q) => {
    const v = String(q || '').replace(/\s+/g, ' ').trim()
    if (v && !variants.includes(v)) variants.push(v)
  }
  push(core)
  if (brand && !brandInCore) push(`${brand} ${core}`)
  if (brand && kw) push(`${brand} ${kw}`)
  push(kw)
  return variants
}

const JUNK =
  /\b(logo|map|diagram|chart|graph|flag|coat of arms|blueprint|page|journal|catalogue|catalog|bulletin|treatise|magazine|newspaper|geograph|illustration from|game|yacht|sailboat|serpent|eagle|hawk|parrot|owl|bird|statue|coin|stamp|fresco|mural|tapestry|navy|soldier|constructionman|painting of)\b/i
const OLD_BOOK = /\((18|19|20)\d\d\)|\b(18|19)\d\d\b/i

function scoreCandidate(coreName, title, nouns = []) {
  const tokens = (coreName.toLowerCase().match(/[a-z]{3,}/g) || [])
  const hay = String(title || '').toLowerCase()
  const overlap = tokens.length ? tokens.filter((t) => hay.includes(t)).length / tokens.length : 0
  const nounHit = nouns.some((n) => hay.includes(n)) ? 1 : 0
  let score = 0.4 * nounHit + 0.6 * overlap
  if (JUNK.test(hay)) score -= 1
  if (OLD_BOOK.test(hay)) score -= 0.4
  return score
}

async function fetchJson(url) {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) })
      if (res.status === 429) {
        await new Promise((r) => setTimeout(r, 2500 * attempt))
        continue
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.json()
    } catch (err) {
      if (attempt === 3) return null
      await new Promise((r) => setTimeout(r, 800 * attempt))
    }
  }
  return null
}

async function openverseCandidates(query, coreName, nouns = []) {
  const url =
    `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}` +
    '&license=cc0,by,by-sa&page_size=20&mature=false'
  const data = await fetchJson(url)
  if (!data?.results) return []
  return data.results
    .filter((r) => r.url)
    .map((r) => ({
      url: r.url,
      title: r.title || '',
      score: scoreCandidate(coreName, r.title || r.url, nouns),
      license: `cc-${r.license}${r.license_version ? `-${r.license_version}` : ''}`,
      creator: r.creator || '',
      source: r.foreign_landing_url || `https://openverse.org/image/${r.id}`,
      provider: 'openverse',
    }))
}

async function wikimediaCandidates(query, coreName, nouns = []) {
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&generator=search' +
    `&gsrsearch=${encodeURIComponent(`${query} filetype:bitmap`)}&gsrnamespace=6&gsrlimit=20` +
    '&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=800&format=json'
  const data = await fetchJson(url)
  if (!data?.query?.pages) return []
  const strip = (html) => String(html || '').replace(/<[^>]*>/g, '').trim()
  return Object.values(data.query.pages)
    .map((p) => {
      const info = p.imageinfo?.[0]
      if (!info?.thumburl || !String(info.mime || '').startsWith('image/')) return null
      const meta = info.extmetadata || {}
      return {
        url: info.thumburl,
        title: (p.title || '').replace(/^File:/, ''),
        score: scoreCandidate(coreName, p.title || '', nouns),
        license: strip(meta.LicenseShortName?.value) || 'see source',
        creator: strip(meta.Artist?.value) || '',
        source: info.descriptionurl || 'https://commons.wikimedia.org',
        provider: 'wikimedia',
      }
    })
    .filter(Boolean)
}

async function downloadAndProcess(candidate, dest) {
  const res = await fetch(candidate.url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) })
  if (!res.ok) throw new Error(`download HTTP ${res.status}`)
  const buffer = Buffer.from(await res.arrayBuffer())
  if (buffer.length < 3000) throw new Error('file too small')
  const meta = await sharp(buffer).metadata()
  if ((meta.width || 0) < 350 && (meta.height || 0) < 350) throw new Error('image too small')
  await sharp(buffer)
    .resize({ width: 800, withoutEnlargement: true })
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(dest)
}

function loadCredits() {
  if (!existsSync(CREDITS_PATH)) return {}
  try {
    return JSON.parse(readFileSync(CREDITS_PATH, 'utf8'))
  } catch {
    return {}
  }
}

function writeManifest(entries) {
  const lines = Object.entries(entries)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, url]) => `  ${JSON.stringify(name)}: ${JSON.stringify(url)},`)
  const content = `// AUTO-GENERATED by scripts/fetch-product-images.mjs - do not edit by hand.
// Product name -> real photo served from the local public/ folder.
export const PRODUCT_IMAGES = Object.freeze({
${lines.join('\n')}
})
`
  writeFileSync(MANIFEST_PATH, content, 'utf8')
}

async function gatherCandidates(product) {
  const core = coreQuery(product.name)
  const variants = queryVariants(product)
  const nouns = CATEGORY_NOUNS[product.category] || []
  const candidates = []
  const seen = new Set()
  const add = (list) => {
    for (const c of list) {
      if (!seen.has(c.url)) {
        seen.add(c.url)
        candidates.push(c)
      }
    }
  }

  // Openverse: one primary call (anonymous quota is limited), one more only
  // when the first query came back nearly empty.
  add(await openverseCandidates(variants[0], core, nouns))
  if (candidates.filter((c) => c.provider === 'openverse').length < 6 && variants[1]) {
    add(await openverseCandidates(variants[1], core, nouns))
  }

  // Wikimedia: cheap, walk the ladder until we have enough to choose from.
  for (const variant of variants) {
    add(await wikimediaCandidates(variant, core, nouns))
    if (candidates.length >= 12) break
  }

  candidates.sort((a, b) => b.score - a.score)
  return { candidates, core }
}

// Two products sharing one photo looks broken in the catalog, so every
// product gets its own source image: files that are byte-identical to an
// earlier product are dropped and re-fetched from a different source.
function dropDuplicateImages(credits) {
  const byHash = new Map()
  const removed = []
  for (const product of SEED_PRODUCTS) {
    const dest = join(OUT_DIR, `${slugify(product.name)}.jpg`)
    if (!existsSync(dest)) continue
    const hash = createHash('md5').update(readFileSync(dest)).digest('hex')
    if (byHash.has(hash)) {
      rmSync(dest)
      delete credits[product.name]
      removed.push(`${product.name} (kept ${byHash.get(hash)})`)
    } else {
      byHash.set(hash, product.name)
    }
  }
  return removed
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true })
  const credits = loadCredits()
  const removedDuplicates = ONLY ? [] : dropDuplicateImages(credits)
  // Source pages already used by a (kept) image, so later products pick a
  // different photo instead of the same one.
  const usedSources = new Set(Object.values(credits).map((c) => c?.source).filter(Boolean))
  const products = SEED_PRODUCTS.filter((p) => !ONLY || p.name.toLowerCase().includes(ONLY))
  if (removedDuplicates.length) {
    console.log(`Removed ${removedDuplicates.length} duplicate image(s) to re-fetch:`)
    removedDuplicates.forEach((d) => console.log(`  - ${d}`))
  }
  const manifest = {}
  const failures = []
  let downloaded = 0
  let reused = 0

  for (const [index, product] of products.entries()) {
    const slug = slugify(product.name)
    const dest = join(OUT_DIR, `${slug}.jpg`)
    const url = `/images/products/${slug}.jpg`
    const prefix = `[${index + 1}/${products.length}] ${product.name}`

    if (existsSync(dest) && credits[product.name] && !FORCE) {
      manifest[product.name] = url
      reused += 1
      console.log(`${prefix} - cached`)
      continue
    }

    // This product is about to choose a new image: its own previous source
    // (if any) is free to be reused, but no other product's source is.
    if (credits[product.name]?.source) usedSources.delete(credits[product.name].source)

    const { candidates, core } = await gatherCandidates(product)
    const fresh = candidates.filter((c) => !usedSources.has(c.source))

    let saved = null
    for (const candidate of fresh.slice(0, 8)) {
      if (candidate.score < 0.4) break // only relevant matches
      try {
        await downloadAndProcess(candidate, dest)
        saved = candidate
        break
      } catch {
        /* try next candidate */
      }
    }

    if (saved) {
      manifest[product.name] = url
      usedSources.add(saved.source)
      credits[product.name] = {
        file: `${slug}.jpg`,
        title: saved.title,
        source: saved.source,
        url: saved.url,
        license: saved.license,
        creator: saved.creator,
        provider: saved.provider,
        query: core,
      }
      downloaded += 1
      console.log(`${prefix} - ok (${saved.provider}, score ${saved.score.toFixed(2)}, "${saved.title.slice(0, 60)}")`)
    } else {
      failures.push({ name: product.name, query: core, candidates: candidates.length })
      console.log(
        `${prefix} - NO MATCH (${candidates.length} candidates, top score ${candidates[0] ? candidates[0].score.toFixed(2) : 'n/a'})`,
      )
    }
    await new Promise((r) => setTimeout(r, 250))
  }

  // Rebuild the manifest from everything on disk (all products, not just the
  // subset processed this run) so partial runs never drop entries.
  for (const product of SEED_PRODUCTS) {
    const dest = join(OUT_DIR, `${slugify(product.name)}.jpg`)
    if (existsSync(dest) && credits[product.name]) {
      manifest[product.name] = `/images/products/${slugify(product.name)}.jpg`
    }
  }

  writeFileSync(CREDITS_PATH, `${JSON.stringify(credits, null, 2)}\n`, 'utf8')
  writeManifest(manifest)

  console.log(
    `\nDone: ${downloaded} downloaded, ${reused} cached, ${Object.keys(manifest).length}/${SEED_PRODUCTS.length} products with images.`,
  )
  if (failures.length) {
    console.log(`\nNo image found for ${failures.length} product(s) (they keep the emoji fallback):`)
    failures.forEach((f) => console.log(`  - ${f.name}  (query: "${f.query}", ${f.candidates} candidates)`))
  }
  console.log('Manifest: src/data/product-images.js | Credits: public/images/products/credits.json')
}

main().catch((err) => {
  console.error('FAILED:', err.message)
  process.exit(1)
})

