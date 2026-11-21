import { db } from './db'
import type { ImageKind, OrderImage, Recipe } from './types'
import { processImage, dataURLToBlob } from '../lib/image'
import { uid } from '../lib/format'

/** Varsayılan tarif kategorileri (katalogda bu sırayla; elle eklenenler sona) */
export const RECIPE_CATEGORIES = [
  'Pasta kurguları',
  'Kekler & pandispanyalar',
  'Kremalar',
  'Dolgular & krokanlar',
  'Soslar & ganajlar',
  'Cupcake & muffin',
  'Kurabiyeler',
  'Tartlar',
  'Cheesecake',
  'Teknikler',
  'Diğer',
]

/** Kategori sırası: varsayılanlar, sonra alfabetik */
export function sortCategories(cats: Iterable<string>): string[] {
  const all = [...new Set(cats)]
  const idx = (c: string) => {
    const i = RECIPE_CATEGORIES.indexOf(c)
    return i < 0 ? RECIPE_CATEGORIES.length : i
  }
  return all.sort((a, b) => idx(a) - idx(b) || a.localeCompare(b, 'tr'))
}

/** Kategoriye göre yumuşak renk (kapak görseli yoksa kartta) */
const TINTS = [
  ['#f7dfe3', '#9b4a5a'],
  ['#f6e7cf', '#8a5a1f'],
  ['#e1eedc', '#3f6b3a'],
  ['#e5e2f3', '#55498f'],
  ['#fae3d3', '#9a4f22'],
  ['#dcebf1', '#2f6378'],
  ['#efe3d8', '#6d4c35'],
]
export function categoryTint(cat: string): { bg: string; ink: string } {
  let i = RECIPE_CATEGORIES.indexOf(cat)
  if (i < 0) i = [...cat].reduce((h, ch) => h + ch.charCodeAt(0), 0)
  const [bg, ink] = TINTS[i % TINTS.length]
  return { bg, ink }
}

export type RecipeInput = Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'>

/** Tarif görseli (ürün fotoğrafı ya da tarif sayfası) */
export const RECIPE_IMAGE_KINDS: { value: ImageKind; label: string }[] = [
  { value: 'final', label: 'Ürün fotoğrafı' },
  { value: 'referans', label: 'Tarif sayfası' },
]

export async function saveRecipe(input: RecipeInput, id?: string): Promise<string> {
  const now = Date.now()
  if (id) {
    await db.recipes.update(id, { ...input, updatedAt: now })
    return id
  }
  const newId = uid()
  await db.recipes.add({ ...input, id: newId, createdAt: now, updatedAt: now })
  return newId
}

export async function deleteRecipe(id: string) {
  await db.transaction('rw', [db.recipes, db.images], async () => {
    await db.recipes.delete(id)
    await db.images.where('recipeId').equals(id).delete()
    // Başka tariflerin bileşen listesinden de çıkar
    await db.recipes
      .filter((r) => Boolean(r.parts?.includes(id)))
      .modify((r: Recipe) => {
        r.parts = r.parts!.filter((p) => p !== id)
      })
  })
}

/** Tarife görsel ekler; tarif sayfaları yazı okunsun diye daha büyük saklanır */
export async function addRecipeImages(recipeId: string, files: Blob[], kind: ImageKind): Promise<string[]> {
  const now = Date.now()
  const processed = await Promise.all(files.map((f) => processImage(f, kind === 'referans' ? 2200 : 1600)))
  const rows: OrderImage[] = processed.map((p, i) => ({
    id: uid(),
    orderId: '',
    recipeId,
    kind,
    blob: p.blob,
    thumb: p.thumb,
    inCatalog: 0,
    createdAt: now + i,
  }))
  await db.images.bulkAdd(rows)
  return rows.map((r) => r.id)
}

/** Kapak: seçilen, yoksa ilk ürün fotoğrafı */
export function pickCover(recipe: Recipe, images: OrderImage[]): OrderImage | undefined {
  return images.find((i) => i.id === recipe.coverId) ?? images.find((i) => i.kind === 'final')
}

/* ---------------- Tarif paketi (.json) ---------------- */

export const PACK_FORMAT = 'luma-tarifler'

interface PackImage {
  key: string
  /** data:image/jpeg;base64,... */
  data: string
  kind?: ImageKind
  caption?: string
  cover?: boolean
}
interface PackRecipe extends Partial<Omit<Recipe, 'parts' | 'id'>> {
  key: string
  title: string
  /** Bileşen tariflerin anahtarları */
  parts?: string[]
  images?: PackImage[]
}
export interface RecipePack {
  format: typeof PACK_FORMAT
  version: number
  name?: string
  recipes: PackRecipe[]
}

const packId = (key: string) => `tarif-${key}`
const packImageId = (key: string) => `tarifimg-${key}`

export async function readPack(file: File): Promise<RecipePack> {
  let pack: RecipePack
  try {
    pack = JSON.parse(await file.text())
  } catch {
    throw new Error('Dosya okunamadı.')
  }
  if (pack?.format !== PACK_FORMAT || !Array.isArray(pack.recipes)) throw new Error('Bu dosya bir tarif paketi değil.')
  pack.recipes = pack.recipes.filter((r) => r && typeof r.key === 'string' && typeof r.title === 'string')
  return pack
}

/** Paketteki tariflerden hangileri cihazda zaten var */
export async function packStatus(pack: RecipePack): Promise<{ existing: Set<string> }> {
  const found = await db.recipes.bulkGet(pack.recipes.map((r) => packId(r.key)))
  return { existing: new Set(found.filter(Boolean).map((r) => r!.id)) }
}

/**
 * Paketi içe aktarır. Kimlikler paketteki anahtardan üretilir: aynı paket iki cihazda ya da iki kez
 * yüklense de tarifler çoğalmaz. overwrite=false ise var olan (düzenlenmiş olabilecek) tariflere dokunulmaz.
 */
export async function importPack(pack: RecipePack, overwrite: boolean): Promise<{ added: number; updated: number; skipped: number }> {
  const { existing } = await packStatus(pack)
  const now = Date.now()
  const recipes: Recipe[] = []
  const images: OrderImage[] = []
  let added = 0
  let updated = 0
  let skipped = 0
  for (const [i, r] of pack.recipes.entries()) {
    const id = packId(r.key)
    const exists = existing.has(id)
    if (exists && !overwrite) {
      skipped++
      continue
    }
    const old = exists ? await db.recipes.get(id) : undefined
    let coverId: string | undefined
    for (const [k, img] of (r.images ?? []).entries()) {
      const kind = img.kind ?? 'referans'
      const p = await processImage(await dataURLToBlob(img.data), kind === 'referans' ? 2200 : 1600)
      const imgId = packImageId(img.key)
      if (img.cover) coverId = imgId
      images.push({ id: imgId, orderId: '', recipeId: id, kind, blob: p.blob, thumb: p.thumb, caption: img.caption, inCatalog: 0, createdAt: now + i * 50 + k })
    }
    recipes.push({
      id,
      title: r.title,
      category: r.category || 'Diğer',
      source: r.source ?? pack.name,
      order: r.order ?? i + 1,
      yield: r.yield,
      bake: r.bake,
      ingredients: r.ingredients ?? '',
      steps: r.steps ?? '',
      notes: r.notes,
      parts: r.parts?.map(packId),
      favorite: old?.favorite,
      coverId: coverId ?? old?.coverId,
      createdAt: old?.createdAt ?? now + i,
      updatedAt: now,
    })
    if (exists) updated++
    else added++
  }
  await db.transaction('rw', [db.recipes, db.images], async () => {
    if (recipes.length) await db.recipes.bulkPut(recipes)
    if (images.length) await db.images.bulkPut(images)
  })
  return { added, updated, skipped }
}
