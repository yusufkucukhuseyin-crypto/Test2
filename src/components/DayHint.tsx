import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarCheck, Lock } from 'lucide-react'
import { db } from '../db/db'
import type { Settings } from '../db/types'
import { countByDay, isClosed, nextOpenDay } from '../lib/capacity'
import { fmtDate, today } from '../lib/format'
import { Button } from './ui'

/**
 * Sipariş formunda seçilen teslim günü: kapalı günse uyarır ve en yakın açık günü önerir (yine de kaydedilebilir);
 * açık günse o gün kaç teslim olduğunu bilgi olarak gösterir.
 */
export function DayHint({
  settings,
  date,
  excludeOrderId,
  onPickDate,
}: {
  settings: Settings
  date: string
  excludeOrderId?: string
  onPickDate: (d: string) => void
}) {
  const orders = useLiveQuery(() => db.orders.toArray(), [])
  if (!orders || !date) return null
  const count = countByDay(orders, excludeOrderId)[date] ?? 0
  const closed = isClosed(settings, date)
  const note = settings.dayNotes?.[date]
  const t = today()

  if (!closed) {
    if (!count && !note) return null
    return (
      <div data-testid="day-hint" className="mt-3 rounded-xl bg-stone-50 p-3 text-sm text-ink">
        {fmtDate(date, 'd MMMM')}
        {note ? ` (${note})` : ''}: {count ? `bu siparişten başka ${count} teslim var.` : 'başka teslim yok.'}
      </div>
    )
  }

  const next = nextOpenDay(settings, date < t ? t : date)
  return (
    <div data-testid="day-hint" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-stone-200 px-2 py-0.5 text-xs font-medium text-stone-700">
          <Lock size={11} /> Kapalı gün
        </span>
        <span>
          {fmtDate(date, 'd MMMM')} kapalı{note ? ` (${note})` : ''}. Uygunsa yine de kaydedebilirsiniz.
        </span>
      </div>
      {next && next !== date && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <CalendarCheck size={16} />
          <span>
            En yakın açık gün: <b>{fmtDate(next, 'd MMMM EEEE')}</b>
          </span>
          <Button size="sm" onClick={() => onPickDate(next)}>
            {fmtDate(next, 'd MMM')} tarihine al
          </Button>
        </div>
      )}
    </div>
  )
}
