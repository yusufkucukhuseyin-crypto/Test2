import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { BookOpen, ChevronLeft, ChevronRight, Star, X, ZoomIn, ZoomOut } from 'lucide-react'
import type { OrderImage, Recipe } from '../db/types'
import { categoryTint } from '../db/recipes'
import { useBlobUrl } from '../lib/hooks'
import { cx } from './ui'

/** Tarif kartının kapağı: fotoğraf yoksa kategori renginde, tarif adıyla */
export function RecipeCover({ recipe, image, className }: { recipe: Recipe; image?: OrderImage; className?: string }) {
  const url = useBlobUrl(image?.thumb)
  const tint = categoryTint(recipe.category)
  if (image) {
    return (
      <div className={cx('overflow-hidden bg-stone-100', className)}>
        {url && <img src={url} alt="" className="h-full w-full object-cover transition group-hover:scale-[1.03]" />}
      </div>
    )
  }
  return (
    <div className={cx('relative flex items-center justify-center overflow-hidden p-3 text-center', className)} style={{ background: tint.bg, color: tint.ink }}>
      <BookOpen size={64} strokeWidth={1} className="absolute -right-3 -bottom-3 opacity-15" />
      <span className="line-clamp-3 font-display text-lg leading-snug">{recipe.title}</span>
    </div>
  )
}

export function RecipeCard({ recipe, cover, showSource = true }: { recipe: Recipe; cover?: OrderImage; showSource?: boolean }) {
  return (
    <Link
      to={`/tarifler/${recipe.id}`}
      data-recipe={recipe.title}
      className="group relative block overflow-hidden rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(58,42,37,0.04)] transition hover:shadow-md"
    >
      <RecipeCover recipe={recipe} image={cover} className="aspect-[4/3] w-full" />
      {recipe.favorite === 1 && (
        <span className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-amber-500 shadow-sm">
          <Star size={15} fill="currentColor" />
        </span>
      )}
      <div className="px-3 pt-2 pb-3">
        <div className="line-clamp-2 leading-snug font-medium text-ink">{recipe.title}</div>
        <div className="mt-0.5 truncate text-xs text-muted">{recipe.yield || recipe.category}</div>
        {showSource && recipe.source && <div className="mt-1 truncate text-[11px] text-muted/80">{recipe.source}</div>}
      </div>
    </Link>
  )
}

/** Tam ekran görsel (tarif sayfasını okumak için yakınlaştırılabilir) */
export function PageViewer({ images, index, onClose }: { images: OrderImage[]; index: number | null; onClose: () => void }) {
  const [i, setI] = useState(index ?? 0)
  const [zoom, setZoom] = useState(false)
  const image = index === null ? undefined : images[i]
  const url = useBlobUrl(image?.blob)
  useEffect(() => {
    if (index !== null) setI(index)
    setZoom(false)
  }, [index])
  useEffect(() => {
    if (index === null) return
    const fn = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setI((x) => Math.min(images.length - 1, x + 1))
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1))
    }
    window.addEventListener('keydown', fn)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', fn)
      document.body.style.overflow = prev
    }
  }, [index, images.length, onClose])
  if (index === null || !image) return null
  const btn = 'flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 disabled:opacity-30'
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col bg-black/95" role="dialog" aria-modal="true" data-testid="page-viewer">
      <div className="pt-safe flex items-center gap-2 px-3 py-2 text-white">
        <div className="min-w-0 flex-1 truncate text-sm">
          {image.caption || (image.kind === 'final' ? 'Ürün fotoğrafı' : 'Tarif sayfası')}
          {images.length > 1 && <span className="text-white/60"> · {i + 1}/{images.length}</span>}
        </div>
        <button type="button" className={btn} onClick={() => setZoom((z) => !z)} aria-label={zoom ? 'Sığdır' : 'Büyüt'}>
          {zoom ? <ZoomOut size={20} /> : <ZoomIn size={20} />}
        </button>
        <button type="button" className={btn} onClick={onClose} aria-label="Kapat">
          <X size={20} />
        </button>
      </div>
      <div className={cx('relative min-h-0 flex-1', zoom ? 'overflow-auto' : 'flex items-center justify-center overflow-hidden')}>
        {url && (
          <img
            src={url}
            alt=""
            onClick={() => setZoom((z) => !z)}
            className={cx(zoom ? 'w-[220%] max-w-none md:w-[160%]' : 'max-h-full max-w-full object-contain', 'cursor-zoom-in select-none')}
          />
        )}
      </div>
      {images.length > 1 && (
        <div className="pb-safe flex items-center justify-center gap-6 py-2">
          <button type="button" className={btn} disabled={i === 0} onClick={() => { setI(i - 1); setZoom(false) }} aria-label="Önceki">
            <ChevronLeft size={22} />
          </button>
          <button type="button" className={btn} disabled={i === images.length - 1} onClick={() => { setI(i + 1); setZoom(false) }} aria-label="Sonraki">
            <ChevronRight size={22} />
          </button>
        </div>
      )}
    </div>,
    document.body,
  )
}
