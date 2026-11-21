import { useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, Plus, Search, Star, Upload, X } from 'lucide-react'
import { db } from '../db/db'
import type { OrderImage, Recipe } from '../db/types'
import { importPack, packStatus, pickCover, readPack, sortCategories, type RecipePack } from '../db/recipes'
import { matches } from '../lib/format'
import { RecipeCard } from '../components/recipe'
import { Badge, Button, Card, EmptyState, LinkButton, Modal, PageHeader, Toggle, cx, useToast } from '../components/ui'
import { tell } from '../components/confirm'

const FAV = '★'

export default function Recipes() {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const cat = params.get('kat') ?? ''
  const source = params.get('kaynak') ?? ''
  const q = params.get('q') ?? ''
  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }
  const fileRef = useRef<HTMLInputElement>(null)
  const [pack, setPack] = useState<{ pack: RecipePack; existing: Set<string> } | null>(null)

  const data = useLiveQuery(async () => {
    const recipes = await db.recipes.toArray()
    const images = recipes.length ? await db.images.where('recipeId').anyOf(recipes.map((r) => r.id)).toArray() : []
    const byRecipe = new Map<string, OrderImage[]>()
    for (const i of images.sort((a, b) => a.createdAt - b.createdAt)) {
      const list = byRecipe.get(i.recipeId!) ?? []
      list.push(i)
      byRecipe.set(i.recipeId!, list)
    }
    return { recipes, covers: new Map(recipes.map((r) => [r.id, pickCover(r, byRecipe.get(r.id) ?? [])])) }
  }, [])

  const sources = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of data?.recipes ?? []) if (r.source) m.set(r.source, (m.get(r.source) ?? 0) + 1)
    return [...m].sort((a, b) => a[0].localeCompare(b[0], 'tr'))
  }, [data])

  const filtered = useMemo(() => {
    const list = (data?.recipes ?? []).filter((r) => {
      if (source && r.source !== source) return false
      if (cat === FAV ? r.favorite !== 1 : cat && r.category !== cat) return false
      return matches([r.title, r.category, r.ingredients, r.notes, r.source], q)
    })
    // Kaynak seçiliyse kaynaktaki sırayla, değilse ada göre
    return list.sort((a, b) => (source ? (a.order ?? 0) - (b.order ?? 0) : 0) || a.title.localeCompare(b.title, 'tr'))
  }, [data, cat, source, q])

  if (!data) return null
  const inSource = data.recipes.filter((r) => !source || r.source === source)
  const catCounts = new Map<string, number>()
  for (const r of inSource) catCounts.set(r.category, (catCounts.get(r.category) ?? 0) + 1)
  const favCount = inSource.filter((r) => r.favorite === 1).length
  const grouped = !cat && !q.trim()
  const sections = grouped ? sortCategories(filtered.map((r) => r.category)).map((c) => ({ title: c, items: filtered.filter((r) => r.category === c) })) : []

  const openPack = async (file?: File) => {
    if (!file) return
    try {
      const p = await readPack(file)
      setPack({ pack: p, existing: (await packStatus(p)).existing })
    } catch (e) {
      await tell((e as Error).message)
    }
  }

  return (
    <div>
      <PageHeader
        title="Tarifler"
        subtitle={data.recipes.length ? `Tarif defteriniz · ${data.recipes.length} tarif` : 'Tarif defteriniz'}
        actions={
          <>
            <Button icon={<Upload size={17} />} onClick={() => fileRef.current?.click()}>
              Tarif paketi yükle
            </Button>
            <LinkButton to="/tarifler/yeni" variant="primary" icon={<Plus size={18} />}>
              Yeni tarif
            </LinkButton>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              data-testid="pack-input"
              onChange={(e) => {
                openPack(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </>
        }
      />

      {data.recipes.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BookOpen size={22} />}
            title="Tarif defteriniz boş"
            text="Tariflerinizi “Yeni tarif” ile ekleyin. Size hazırlanan bir tarif paketi (.json) varsa “Tarif paketi yükle” ile tek seferde ekleyebilirsiniz; tüm cihazlarınıza eşitlenir."
            action={
              <LinkButton to="/tarifler/yeni" variant="primary" icon={<Plus size={18} />}>
                Yeni tarif
              </LinkButton>
            }
          />
        </Card>
      ) : (
        <>
          <div className="mb-4 space-y-3">
            <div className="flex items-center gap-2 rounded-xl border border-line bg-white px-3">
              <Search size={18} className="shrink-0 text-muted" />
              <input
                className="h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-stone-400"
                placeholder="Tarif adı ya da malzeme (ör. fındık)…"
                value={q}
                onChange={(e) => setParam('q', e.target.value)}
              />
              {q && (
                <button type="button" aria-label="Aramayı temizle" onClick={() => setParam('q', '')} className="text-muted">
                  <X size={18} />
                </button>
              )}
            </div>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
              <Chip active={!cat} onClick={() => setParam('kat', '')}>
                Tümü ({inSource.length})
              </Chip>
              {favCount > 0 && (
                <Chip active={cat === FAV} onClick={() => setParam('kat', cat === FAV ? '' : FAV)}>
                  <Star size={14} className="text-amber-500" fill="currentColor" /> Favoriler ({favCount})
                </Chip>
              )}
              {sortCategories(catCounts.keys()).map((c) => (
                <Chip key={c} active={cat === c} onClick={() => setParam('kat', cat === c ? '' : c)}>
                  {c} ({catCounts.get(c)})
                </Chip>
              ))}
            </div>
            {sources.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-muted">Kaynak:</span>
                <SourceChip active={!source} onClick={() => setParam('kaynak', '')}>
                  Hepsi
                </SourceChip>
                {sources.map(([s, n]) => (
                  <SourceChip key={s} active={source === s} onClick={() => setParam('kaynak', source === s ? '' : s)}>
                    {s} ({n})
                  </SourceChip>
                ))}
              </div>
            )}
          </div>

          {filtered.length === 0 ? (
            <Card>
              <EmptyState icon={<Search size={22} />} title="Eşleşen tarif yok" text="Aramayı ya da filtreleri değiştirin." />
            </Card>
          ) : grouped ? (
            <div className="space-y-6">
              {sections.map((s) => (
                <section key={s.title} data-testid="recipe-section">
                  <h2 className="mb-2 flex items-baseline gap-2 font-display text-xl text-ink">
                    {s.title}
                    <span className="font-sans text-sm text-muted">{s.items.length}</span>
                  </h2>
                  <Grid items={s.items} covers={data.covers} showSource={!source} />
                </section>
              ))}
            </div>
          ) : (
            <Grid items={filtered} covers={data.covers} showSource={!source} />
          )}
        </>
      )}

      {pack && (
        <PackModal
          pack={pack.pack}
          existing={pack.existing}
          onClose={() => setPack(null)}
          onDone={(msg) => {
            setPack(null)
            toast(msg)
          }}
        />
      )}
    </div>
  )
}

function Grid({ items, covers, showSource }: { items: Recipe[]; covers: Map<string, OrderImage | undefined>; showSource: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((r) => (
        <RecipeCard key={r.id} recipe={r} cover={covers.get(r.id)} showSource={showSource} />
      ))}
    </div>
  )
}

function PackModal({
  pack,
  existing,
  onClose,
  onDone,
}: {
  pack: RecipePack
  existing: Set<string>
  onClose: () => void
  onDone: (msg: string) => void
}) {
  const [overwrite, setOverwrite] = useState(false)
  const [busy, setBusy] = useState(false)
  const isOld = (key: string) => existing.has(`tarif-${key}`)
  const fresh = pack.recipes.filter((r) => !isOld(r.key)).length
  const old = pack.recipes.length - fresh
  const willAdd = fresh + (overwrite ? old : 0)
  const cats = sortCategories(pack.recipes.map((r) => r.category || 'Diğer'))
  return (
    <Modal
      open
      onClose={busy ? () => {} : onClose}
      title="Tarif paketi"
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            Vazgeç
          </Button>
          <Button
            variant="primary"
            disabled={busy || willAdd === 0}
            onClick={async () => {
              setBusy(true)
              try {
                const r = await importPack(pack, overwrite)
                onDone(
                  [r.added && `${r.added} tarif eklendi`, r.updated && `${r.updated} tarif güncellendi`].filter(Boolean).join(', ') || 'Değişiklik yok',
                )
              } catch (e) {
                setBusy(false)
                await tell('Paket yüklenemedi: ' + (e as Error).message)
              }
            }}
          >
            {busy ? 'Yükleniyor…' : overwrite && old ? `${willAdd} tarifi yükle` : `${fresh} tarifi ekle`}
          </Button>
        </>
      }
    >
      <div className="font-medium">{pack.name || 'Tarif paketi'}</div>
      <div className="text-sm text-muted">
        {pack.recipes.length} tarif{old > 0 ? ` · ${old} tanesi zaten defterinizde` : ''}
      </div>
      <div className="mt-3 space-y-3" data-testid="pack-list">
        {cats.map((c) => (
          <div key={c}>
            <div className="text-[13px] font-medium text-muted">{c}</div>
            <ul className="mt-1 space-y-1">
              {pack.recipes
                .filter((r) => (r.category || 'Diğer') === c)
                .map((r) => (
                  <li key={r.key} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate">{r.title}</span>
                    {isOld(r.key) ? <Badge className="bg-stone-100 text-muted">Var</Badge> : <Badge className="bg-emerald-50 text-emerald-700">Yeni</Badge>}
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
      {old > 0 && (
        <div className="mt-4 rounded-xl bg-stone-50 p-3">
          <Toggle checked={overwrite} onChange={setOverwrite} label="Defterde olanları da paketteki hâliyle güncelle" />
          <p className="mt-1 text-xs text-muted">Kapalıyken bu tariflerde yaptığınız değişiklikler korunur.</p>
        </div>
      )}
    </Modal>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm whitespace-nowrap',
        active ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-white',
      )}
    >
      {children}
    </button>
  )
}

function SourceChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx('max-w-full truncate rounded-lg px-2 py-1 text-left', active ? 'bg-ink text-white' : 'bg-stone-100 text-ink hover:bg-stone-200')}
    >
      {children}
    </button>
  )
}
