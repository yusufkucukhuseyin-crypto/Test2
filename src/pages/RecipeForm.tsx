import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ImagePlus, Plus, Star, Trash2, X } from 'lucide-react'
import { db } from '../db/db'
import type { ImageKind, OrderImage } from '../db/types'
import { RECIPE_CATEGORIES, RECIPE_IMAGE_KINDS, addRecipeImages, deleteRecipe, saveRecipe, sortCategories, type RecipeInput } from '../db/recipes'
import { useBlobUrl } from '../lib/hooks'
import { uid } from '../lib/format'
import { Button, Card, ChipSelect, ComboInput, Field, Input, PageHeader, Select, Textarea, cx, useToast } from '../components/ui'
import { ask } from '../components/confirm'

interface Pending {
  id: string
  file: File
  url: string
  kind: ImageKind
}

const EMPTY: RecipeInput = { title: '', category: '', ingredients: '', steps: '' }

export default function RecipeForm() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const nav = useNavigate()
  const toast = useToast()
  const [form, setForm] = useState<RecipeInput>(EMPTY)
  const [loaded, setLoaded] = useState(!isEdit)
  const [saving, setSaving] = useState(false)
  const [pending, setPending] = useState<Pending[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [kinds, setKinds] = useState<Record<string, ImageKind>>({})
  /** Kapak: kayıtlı görsel kimliği ya da bekleyen görselin kimliği */
  const [cover, setCover] = useState<string | undefined>()
  const fileRef = useRef<HTMLInputElement>(null)
  const [addKind, setAddKind] = useState<ImageKind>('final')

  const all = useLiveQuery(() => db.recipes.toArray(), [])
  const existing = useLiveQuery(
    () => (id ? db.images.where('recipeId').equals(id).sortBy('createdAt') : Promise.resolve([] as OrderImage[])),
    [id],
  )

  useEffect(() => {
    if (!id || loaded) return
    db.recipes.get(id).then((r) => {
      if (r) {
        const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = r
        setForm(rest)
        setCover(r.coverId)
      }
      setLoaded(true)
    })
  }, [id, loaded])
  useEffect(() => () => pending.forEach((p) => URL.revokeObjectURL(p.url)), []) // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof RecipeInput>(k: K, v: RecipeInput[K]) => setForm((f) => ({ ...f, [k]: v }))
  const categories = useMemo(() => sortCategories([...RECIPE_CATEGORIES, ...(all ?? []).map((r) => r.category).filter(Boolean)]), [all])
  const sources = useMemo(() => [...new Set((all ?? []).map((r) => r.source).filter((s): s is string => Boolean(s)))].sort((a, b) => a.localeCompare(b, 'tr')), [all])
  const others = useMemo(() => (all ?? []).filter((r) => r.id !== id).sort((a, b) => a.title.localeCompare(b.title, 'tr')), [all, id])
  const byId = useMemo(() => new Map((all ?? []).map((r) => [r.id, r])), [all])

  if (!loaded || !all) return null
  const shown = (existing ?? []).filter((i) => !removed.includes(i.id))
  const parts = form.parts ?? []

  const save = async () => {
    if (!form.title.trim()) {
      toast('Tarif adını yazın')
      return
    }
    setSaving(true)
    try {
      const input: RecipeInput = {
        ...form,
        title: form.title.trim(),
        category: form.category.trim() || 'Diğer',
        source: form.source?.trim() || undefined,
        yield: form.yield?.trim() || undefined,
        bake: form.bake?.trim() || undefined,
        notes: form.notes?.trim() || undefined,
        parts: parts.length ? parts : undefined,
        coverId: cover && !pending.some((p) => p.id === cover) && !removed.includes(cover) ? cover : undefined,
      }
      const rid = await saveRecipe(input, id)
      if (removed.length) await db.images.bulkDelete(removed)
      for (const [imgId, kind] of Object.entries(kinds)) if (!removed.includes(imgId)) await db.images.update(imgId, { kind })
      // Bekleyen görselleri türlerine göre ekle; kapak bekleyenlerden seçildiyse kimliğini bağla
      for (const p of pending) {
        const [newId] = await addRecipeImages(rid, [p.file], p.kind)
        if (cover === p.id) await db.recipes.update(rid, { coverId: newId })
      }
      toast(isEdit ? 'Tarif kaydedildi' : 'Tarif eklendi')
      nav(`/tarifler/${rid}`, { replace: true })
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!id) return
    if (!(await ask(`“${form.title}” tarifi ve görselleri silinsin mi?`, { confirmLabel: 'Sil', danger: true }))) return
    await deleteRecipe(id)
    toast('Tarif silindi')
    nav('/tarifler', { replace: true })
  }

  return (
    <div className="mx-auto max-w-3xl pb-24 md:pb-0">
      <PageHeader back title={isEdit ? 'Tarifi düzenle' : 'Yeni tarif'} />
      <Card className="space-y-4 p-4">
        <Field label="Tarif adı" required>
          <Input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Örn. Kakaolu pandispanya" />
        </Field>
        <Field label="Kategori" group>
          <ChipSelect options={categories} value={form.category} onChange={(v) => set('category', v)} placeholder="veya yeni kategori yazın…" />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Kaynak" hint="Kurs, kitap ya da defter">
            <ComboInput options={sources} value={form.source} onChange={(v) => set('source', v)} placeholder="Örn. Defterim" />
          </Field>
          <Field label="Verim / kalıp">
            <Input value={form.yield ?? ''} onChange={(e) => set('yield', e.target.value)} placeholder="Örn. 2 adet 20 cm kalıp" />
          </Field>
          <Field label="Pişirme" className="sm:col-span-2">
            <Input value={form.bake ?? ''} onChange={(e) => set('bake', e.target.value)} placeholder="Örn. 170°C · 35–40 dk" />
          </Field>
        </div>
        <Field
          label="Malzemeler"
          hint={
            <>
              Her satıra bir malzeme: <i>250 g un</i>, <i>2 adet yumurta</i>. Bölüm başlığı için satırı iki noktayla bitirin: <i>Krema için:</i>
            </>
          }
        >
          <Textarea rows={9} value={form.ingredients} onChange={(e) => set('ingredients', e.target.value)} placeholder={'Krema için:\n500 g süt\n100 g mısır nişastası'} />
        </Field>
        <Field label="Yapılışı" hint="Her satır bir adım; numara yazmanıza gerek yok.">
          <Textarea rows={8} value={form.steps} onChange={(e) => set('steps', e.target.value)} placeholder={'Süt ve nişastayı pişirin.\nSoğumaya bırakın.'} />
        </Field>
        <Field label="Notlar / püf noktaları">
          <Textarea rows={4} value={form.notes ?? ''} onChange={(e) => set('notes', e.target.value)} placeholder="Örn. İlk 30 dk fırın kapağını açma." />
        </Field>

        <Field label="Bu pastanın tarifleri (bileşenler)" group hint="Bir pasta kurgusuysa kek, krema, dolgu tariflerini buraya bağlayın.">
          {parts.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {parts.map((p) => (
                <span key={p} className="inline-flex items-center gap-1 rounded-full bg-accent-soft py-1 pr-1 pl-3 text-sm text-accent-ink">
                  {byId.get(p)?.title ?? 'Silinmiş tarif'}
                  <button type="button" aria-label="Bileşeni çıkar" onClick={() => set('parts', parts.filter((x) => x !== p))} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/60">
                    <X size={13} />
                  </button>
                </span>
              ))}
            </div>
          )}
          <Select
            value=""
            aria-label="Bileşen ekle"
            onChange={(e) => e.target.value && set('parts', [...parts, e.target.value])}
            disabled={!others.filter((o) => !parts.includes(o.id)).length}
          >
            <option value="">+ Tarif bağla…</option>
            {others
              .filter((o) => !parts.includes(o.id))
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title} ({o.category})
                </option>
              ))}
          </Select>
        </Field>

        <div>
          <div className="mb-2 text-[13px] font-medium text-muted">Fotoğraflar ve tarif sayfaları</div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {shown.map((img) => (
              <ImageEdit
                key={img.id}
                image={img}
                kind={kinds[img.id] ?? img.kind}
                isCover={cover === img.id}
                onCover={() => setCover(cover === img.id ? undefined : img.id)}
                onKind={(k) => setKinds((x) => ({ ...x, [img.id]: k }))}
                onRemove={() => setRemoved((x) => [...x, img.id])}
              />
            ))}
            {pending.map((p) => (
              <ImageEdit
                key={p.id}
                url={p.url}
                kind={p.kind}
                isCover={cover === p.id}
                onCover={() => setCover(cover === p.id ? undefined : p.id)}
                onKind={(k) => setPending((x) => x.map((y) => (y.id === p.id ? { ...y, kind: k } : y)))}
                onRemove={() => setPending((x) => x.filter((y) => y.id !== p.id))}
              />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button icon={<ImagePlus size={17} />} onClick={() => { setAddKind('final'); fileRef.current?.click() }}>
              Ürün fotoğrafı ekle
            </Button>
            <Button icon={<Plus size={17} />} onClick={() => { setAddKind('referans'); fileRef.current?.click() }}>
              Tarif sayfası ekle
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? [])
                setPending((x) => [...x, ...files.map((file) => ({ id: uid(), file, url: URL.createObjectURL(file), kind: addKind }))])
                e.target.value = ''
              }}
            />
          </div>
          <div className="mt-1.5 text-xs text-muted">
            Tarif sayfası: defterinizin ya da kitapçığın fotoğrafı — yakınlaştırarak okunabilsin diye büyük saklanır. Yıldızla kapak fotoğrafını seçin.
          </div>
        </div>
      </Card>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-line bg-white px-4 py-3 md:static md:mt-4 md:border-0 md:bg-transparent md:p-0">
        {isEdit && (
          <Button variant="danger" icon={<Trash2 size={16} />} onClick={remove}>
            <span className="hidden sm:inline">Tarifi sil</span>
          </Button>
        )}
        <div className="flex-1" />
        <Button onClick={() => nav(-1)}>Vazgeç</Button>
        <Button variant="primary" onClick={save} disabled={saving}>
          {saving ? 'Kaydediliyor…' : 'Kaydet'}
        </Button>
      </div>
    </div>
  )
}

function ImageEdit({
  image,
  url: given,
  kind,
  isCover,
  onCover,
  onKind,
  onRemove,
}: {
  image?: OrderImage
  url?: string
  kind: ImageKind
  isCover: boolean
  onCover: () => void
  onKind: (k: ImageKind) => void
  onRemove: () => void
}) {
  const own = useBlobUrl(image?.thumb)
  const url = given ?? own
  return (
    <div className="relative" data-testid="recipe-image-edit">
      {url ? <img src={url} alt="" className="aspect-square w-full rounded-xl border border-line object-cover" /> : <div className="aspect-square w-full rounded-xl border border-line bg-stone-100" />}
      <button type="button" aria-label="Görseli kaldır" onClick={onRemove} className="absolute top-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow">
        <X size={14} />
      </button>
      <button
        type="button"
        aria-label="Kapak yap"
        aria-pressed={isCover}
        onClick={onCover}
        className={cx('absolute top-1 left-1 flex h-7 w-7 items-center justify-center rounded-full shadow', isCover ? 'bg-amber-400 text-white' : 'bg-white/90 text-muted')}
      >
        <Star size={14} fill={isCover ? 'currentColor' : 'none'} />
      </button>
      <select value={kind} onChange={(e) => onKind(e.target.value as ImageKind)} aria-label="Görsel türü" className="mt-1 w-full rounded-lg border border-line bg-white px-1 py-1 text-xs">
        {RECIPE_IMAGE_KINDS.map((k) => (
          <option key={k.value} value={k.value}>
            {k.label}
          </option>
        ))}
      </select>
    </div>
  )
}


