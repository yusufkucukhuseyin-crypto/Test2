import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChefHat, CookingPot, Flame, Images, Layers, Lightbulb, Pencil, Ruler, Star, Utensils } from 'lucide-react'
import { db } from '../db/db'
import type { OrderImage, Recipe } from '../db/types'
import { pickCover } from '../db/recipes'
import { fmtFactor, moldFactor, moldFromYield, parseIngredients, parseSteps, scaleLine, type Qty } from '../lib/recipe'
import { useBlobUrl } from '../lib/hooks'
import { PageViewer, RecipeCard } from '../components/recipe'
import { Card, CardHeader, EmptyState, IconButton, LinkButton, NumberInput, PageHeader, Toggle, cx } from '../components/ui'

const PRESETS = [0.5, 1, 1.5, 2, 3]

export default function RecipeDetail() {
  const { id } = useParams()
  const data = useLiveQuery(async () => {
    const recipe = id ? await db.recipes.get(id) : undefined
    if (!recipe) return { recipe: undefined }
    const images = (await db.images.where('recipeId').equals(recipe.id).toArray()).sort((a, b) => a.createdAt - b.createdAt)
    const parts = (await db.recipes.bulkGet(recipe.parts ?? [])).filter((r): r is Recipe => Boolean(r))
    const usedIn = await db.recipes.filter((r) => Boolean(r.parts?.includes(recipe.id))).toArray()
    const related = [...parts, ...usedIn]
    const relImages = related.length ? await db.images.where('recipeId').anyOf(related.map((r) => r.id)).toArray() : []
    const covers = new Map(related.map((r) => [r.id, pickCover(r, relImages.filter((i) => i.recipeId === r.id).sort((a, b) => a.createdAt - b.createdAt))]))
    return { recipe, images, parts, usedIn, covers }
  }, [id])

  const [factor, setFactor] = useState(1)
  /** carpan: hazır çarpanlar, kalip: kalıp çevirici, ozel: elle yazılan çarpan */
  const [mode, setMode] = useState<'carpan' | 'kalip' | 'ozel'>('carpan')
  const [custom, setCustom] = useState<number | undefined>()
  const [from, setFrom] = useState<number | undefined>()
  const [to, setTo] = useState<number | undefined>()
  const [doneIng, setDoneIng] = useState<Set<number>>(new Set())
  const [doneStep, setDoneStep] = useState<Set<number>>(new Set())
  const [viewer, setViewer] = useState<number | null>(null)
  const [awake, setAwake] = useState(false)

  const recipe = data?.recipe
  // Tarif değişince ölçek ve işaretler sıfırlansın
  useEffect(() => {
    setFactor(1)
    setMode('carpan')
    setCustom(undefined)
    const m = moldFromYield(recipe?.yield)
    setFrom(m)
    setTo(m)
    setDoneIng(new Set())
    setDoneStep(new Set())
  }, [recipe?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useWakeLock(awake)

  const ingredients = useMemo(() => parseIngredients(recipe?.ingredients ?? ''), [recipe?.ingredients])
  const steps = useMemo(() => parseSteps(recipe?.steps ?? ''), [recipe?.steps])

  if (!data) return null
  if (!recipe || !data.images) {
    return (
      <Card>
        <EmptyState icon={<ChefHat size={22} />} title="Tarif bulunamadı" action={<LinkButton to="/tarifler">Tariflere dön</LinkButton>} />
      </Card>
    )
  }
  const images = data.images
  const cover = pickCover(recipe, images)
  const eff = mode === 'kalip' ? moldFactor(from ?? 0, to ?? 0) : mode === 'ozel' ? (custom && custom > 0 ? custom : 1) : factor
  const scalable = ingredients.some((l) => l.kind === 'item' && l.qtys.length > 0)
  const pill = (on: boolean) => cx('inline-flex h-8 min-w-11 items-center justify-center gap-1 rounded-lg border px-2 text-sm font-medium', on ? 'border-accent bg-accent text-white' : 'border-line bg-white text-ink hover:bg-stone-50')
  const toggle = (set: Set<number>, i: number) => {
    const n = new Set(set)
    if (n.has(i)) n.delete(i)
    else n.add(i)
    return n
  }
  // Başlıkları atlayarak adım numaraları
  const stepNos: number[] = []
  steps.forEach((l, i) => (stepNos[i] = (stepNos[i - 1] ?? 0) + (l.kind === 'item' ? 1 : 0)))

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        back="/tarifler"
        title={recipe.title}
        subtitle={[recipe.category, recipe.source].filter(Boolean).join(' · ')}
        actions={
          <>
            <IconButton
              label={recipe.favorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
              aria-pressed={recipe.favorite === 1}
              className={cx('border border-line bg-white', recipe.favorite ? 'text-amber-500' : 'text-muted')}
              onClick={() => db.recipes.update(recipe.id, { favorite: recipe.favorite ? 0 : 1 })}
            >
              <Star size={19} fill={recipe.favorite ? 'currentColor' : 'none'} />
            </IconButton>
            <LinkButton to={`/tarifler/${recipe.id}/duzenle`} icon={<Pencil size={16} />}>
              Düzenle
            </LinkButton>
          </>
        }
      />

      {cover && <Hero image={cover} onOpen={() => setViewer(images.indexOf(cover))} />}

      {(recipe.yield || recipe.bake) && (
        <div className="mb-4 flex flex-wrap gap-2 text-sm">
          {recipe.yield && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 ring-1 ring-line">
              <Utensils size={15} className="text-accent" /> {recipe.yield}
            </span>
          )}
          {recipe.bake && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 ring-1 ring-line">
              <Flame size={15} className="text-accent" /> {recipe.bake}
            </span>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-4">
          {data.parts && data.parts.length > 0 && (
            <Card data-testid="recipe-parts">
              <CardHeader title="Bu pastanın tarifleri" icon={<Layers size={18} />} />
              <div className="grid grid-cols-2 gap-2 px-4 pb-4">
                {data.parts.map((p) => (
                  <RecipeCard key={p.id} recipe={p} cover={data.covers?.get(p.id)} showSource={false} />
                ))}
              </div>
            </Card>
          )}
          {ingredients.length > 0 && (
            <Card data-testid="ingredients">
              <CardHeader title="Malzemeler" icon={<CookingPot size={18} />} />
              {scalable && (
                <div className="px-4 pb-2">
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Miktar">
                    {PRESETS.map((p) => (
                      <button
                        type="button"
                        key={p}
                        aria-pressed={mode === 'carpan' && factor === p}
                        onClick={() => {
                          setMode('carpan')
                          setFactor(p)
                        }}
                        className={pill(mode === 'carpan' && factor === p)}
                      >
                        {p === 1 ? 'Tarif' : fmtFactor(p)}
                      </button>
                    ))}
                    <button type="button" aria-pressed={mode === 'ozel'} onClick={() => setMode(mode === 'ozel' ? 'carpan' : 'ozel')} className={pill(mode === 'ozel')}>
                      ×…
                    </button>
                    <button type="button" aria-pressed={mode === 'kalip'} onClick={() => setMode(mode === 'kalip' ? 'carpan' : 'kalip')} className={pill(mode === 'kalip')}>
                      <Ruler size={14} /> Kalıp
                    </button>
                  </div>
                  {mode === 'ozel' && (
                    <label className="mt-2 flex items-center gap-2 rounded-xl bg-stone-50 p-3 text-sm" data-testid="custom-factor">
                      <span className="text-muted">Çarpan</span>
                      <NumberInput value={custom} onChange={setCustom} className="h-9 w-24" aria-label="Çarpan" placeholder="ör. 0,6" autoFocus />
                      <span className="text-xs text-muted">Tarifin kaç katı (0,6 · 1,25 · 5…)</span>
                    </label>
                  )}
                  {mode === 'kalip' && (
                    <div className="mt-2 rounded-xl bg-stone-50 p-3 text-sm" data-testid="mold">
                      <div className="flex items-center gap-2">
                        <label className="min-w-0 flex-1">
                          <span className="mb-1 block text-xs text-muted">Tarifteki kalıp (cm)</span>
                          <NumberInput value={from} onChange={setFrom} className="h-9" aria-label="Tarifteki kalıp" />
                        </label>
                        <span className="mt-5 text-muted">→</span>
                        <label className="min-w-0 flex-1">
                          <span className="mb-1 block text-xs text-muted">Sizin kalıbınız (cm)</span>
                          <NumberInput value={to} onChange={setTo} className="h-9" aria-label="Sizin kalıbınız" />
                        </label>
                      </div>
                      <div className="mt-2 text-xs text-muted">
                        Yuvarlak kalıp, aynı yükseklik: miktarlar <b className="text-ink">{fmtFactor(eff)}</b>
                      </div>
                    </div>
                  )}
                  {eff !== 1 && (
                    <div className="mt-2 text-xs text-accent-ink" data-testid="scale-note">
                      Miktarlar {fmtFactor(eff)} olarak gösteriliyor.
                    </div>
                  )}
                </div>
              )}
              <ul className="px-2 pb-3">
                {ingredients.map((l, i) =>
                  l.kind === 'head' ? (
                    <li key={i} className="px-2 pt-3 pb-1 text-[13px] font-semibold tracking-wide text-accent-ink uppercase">
                      {l.text}
                    </li>
                  ) : (
                    <li key={i}>
                      <button
                        type="button"
                        onClick={() => setDoneIng((s) => toggle(s, i))}
                        className="flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-stone-50"
                      >
                        <Tick on={doneIng.has(i)} />
                        <span className={cx('leading-snug', doneIng.has(i) && 'text-muted line-through')} data-testid="ingredient">
                          <Scaled line={l} factor={eff} />
                        </span>
                      </button>
                    </li>
                  ),
                )}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          {steps.length > 0 && (
            <Card data-testid="steps">
              <CardHeader title="Yapılışı" icon={<ChefHat size={18} />} />
              <ol className="px-2 pb-3">
                {steps.map((l, i) => {
                  if (l.kind === 'head') {
                    return (
                      <li key={i} className="px-2 pt-3 pb-1 text-[13px] font-semibold tracking-wide text-accent-ink uppercase">
                        {l.text}
                      </li>
                    )
                  }
                  const done = doneStep.has(i)
                  return (
                    <li key={i}>
                      <button
                        type="button"
                        onClick={() => setDoneStep((s) => toggle(s, i))}
                        className="flex w-full items-start gap-3 rounded-lg px-2 py-2 text-left hover:bg-stone-50"
                      >
                        <span
                          className={cx(
                            'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
                            done ? 'bg-emerald-600 text-white' : 'bg-accent-soft text-accent-ink',
                          )}
                        >
                          {done ? <Check size={15} strokeWidth={3} /> : stepNos[i]}
                        </span>
                        <span className={cx('pt-0.5 leading-relaxed', done && 'text-muted line-through')}>{l.text}</span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </Card>
          )}
          {recipe.notes && (
            <Card className="border-amber-200 bg-amber-50/60" data-testid="notes">
              <CardHeader title="Notlar" icon={<Lightbulb size={18} />} />
              <p className="px-4 pb-4 leading-relaxed whitespace-pre-wrap">{recipe.notes}</p>
            </Card>
          )}
        </div>
      </div>

      {images.length > 0 && (
        <Card className="mt-4">
          <CardHeader title="Fotoğraflar ve tarif sayfaları" icon={<Images size={18} />} />
          <div className="grid grid-cols-3 gap-2 px-4 pb-4 sm:grid-cols-4 lg:grid-cols-6">
            {images.map((img, i) => (
              <ImageTile key={img.id} image={img} onClick={() => setViewer(i)} />
            ))}
          </div>
        </Card>
      )}

      {data.usedIn && data.usedIn.length > 0 && (
        <Card className="mt-4">
          <CardHeader title="Kullanıldığı pastalar" icon={<Layers size={18} />} />
          <div className="grid grid-cols-2 gap-2 px-4 pb-4 sm:grid-cols-3 lg:grid-cols-5">
            {data.usedIn.map((p) => (
              <RecipeCard key={p.id} recipe={p} cover={data.covers?.get(p.id)} showSource={false} />
            ))}
          </div>
        </Card>
      )}

      {'wakeLock' in navigator && (
        <div className="mt-4 rounded-2xl bg-white p-3 ring-1 ring-line">
          <Toggle checked={awake} onChange={setAwake} label="Mutfak modu: bu sayfa açıkken ekran kapanmasın" />
        </div>
      )}
      <div className="mt-3 text-xs text-muted">Malzemelere ve adımlara dokunarak yaptıklarınızı işaretleyebilirsiniz.</div>

      <PageViewer images={images} index={viewer} onClose={() => setViewer(null)} />
    </div>
  )
}

function Scaled({ line, factor }: { line: { text: string; qtys: Qty[] }; factor: number }) {
  return (
    <>
      {scaleLine(line, factor).map((part, k) =>
        part.qty ? (
          <b key={k} className={cx('font-semibold', factor !== 1 ? 'text-accent-ink' : 'text-ink')}>
            {part.text}
          </b>
        ) : (
          <span key={k}>{part.text}</span>
        ),
      )}
    </>
  )
}

function Tick({ on }: { on: boolean }) {
  return (
    <span className={cx('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2', on ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-stone-300')}>
      {on && <Check size={13} strokeWidth={3} />}
    </span>
  )
}

function Hero({ image, onOpen }: { image: OrderImage; onOpen: () => void }) {
  const url = useBlobUrl(image.blob)
  return (
    <button type="button" onClick={onOpen} className="mb-4 block w-full overflow-hidden rounded-2xl border border-line bg-stone-100">
      {url && <img src={url} alt="" className="max-h-80 w-full object-cover" />}
    </button>
  )
}

function ImageTile({ image, onClick }: { image: OrderImage; onClick: () => void }) {
  const url = useBlobUrl(image.thumb)
  return (
    <button type="button" onClick={onClick} className="group text-left" data-testid="recipe-image">
      <div className="aspect-[3/4] overflow-hidden rounded-xl border border-line bg-stone-100">
        {url && <img src={url} alt="" className="h-full w-full object-cover transition group-hover:scale-[1.03]" />}
      </div>
      <div className="mt-1 truncate text-xs text-muted">{image.caption || (image.kind === 'final' ? 'Ürün fotoğrafı' : 'Tarif sayfası')}</div>
    </button>
  )
}

/** Ekranın kapanmasını engeller (destekleyen tarayıcılarda) */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: { release: () => Promise<void> } | null = null
    let alive = true
    const get = async () => {
      try {
        const l = await (navigator as unknown as { wakeLock: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock.request('screen')
        if (alive) lock = l
        else l.release()
      } catch {
        /* izin verilmedi ya da pil tasarrufu */
      }
    }
    get()
    const onVis = () => document.visibilityState === 'visible' && get()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', onVis)
      lock?.release().catch(() => {})
    }
  }, [on])
}
