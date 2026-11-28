import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { addMonths, endOfMonth, endOfWeek, startOfMonth, startOfWeek, eachDayOfInterval, format } from 'date-fns'
import { tr } from 'date-fns/locale'
import { AlertTriangle, ChevronLeft, ChevronRight, Gift, Lock, Plus, Unlock } from 'lucide-react'
import { setDaysClosed } from '../db/actions'
import { useCoreData, sortByDelivery } from '../lib/data'
import { useSettings } from '../lib/hooks'
import { productTypeOf, specialDayText, upcomingSpecialDays, weekdayIndex } from '../lib/domain'
import { WEEKDAYS, WEEKDAYS_SHORT, fmtDate, isoDate, today } from '../lib/format'
import { isClosed } from '../lib/capacity'
import { OrderRow } from '../components/shared'
import { Button, Card, IconButton, Input, LinkButton, PageHeader, cx, useToast } from '../components/ui'

export default function CalendarPage() {
  const settings = useSettings()
  const data = useCoreData()
  const toast = useToast()
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [selected, setSelected] = useState(today())
  const listRef = useRef<HTMLDivElement>(null)

  const days = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(month, { weekStartsOn: 1 }),
        end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
      }).map(isoDate),
    [month],
  )

  const specialsByDate = useMemo(() => {
    const m = new Map<string, ReturnType<typeof upcomingSpecialDays>>()
    if (!data) return m
    for (const u of upcomingSpecialDays(data.customers, 45, days[0])) {
      const arr = m.get(u.date) ?? []
      arr.push(u)
      m.set(u.date, arr)
    }
    return m
  }, [data, days])

  if (!settings || !data) return null
  const t = today()
  const monthKey = format(month, 'yyyy-MM')
  const dayOrders = (d: string) => data.orders.filter((o) => o.deliveryDate === d && o.status !== 'iptal').sort(sortByDelivery)
  const selOrders = dayOrders(selected)
  const selClosed = isClosed(settings, selected)
  const select = (d: string) => {
    setSelected(d)
    // Telefonda seçilen günün teslim listesi takvimin altında: siparişi varsa oraya kaydır
    if (window.matchMedia('(max-width: 1279px)').matches && dayOrders(d).length) {
      setTimeout(() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    }
  }

  return (
    <div>
      <PageHeader
        title="Takvim"
        subtitle="Teslimler ve kapalı günler · siparişe dokunarak açın"
        actions={
          <div className="flex items-center gap-1">
            <IconButton label="Önceki ay" onClick={() => setMonth(addMonths(month, -1))}>
              <ChevronLeft size={20} />
            </IconButton>
            <div className="min-w-[130px] text-center font-semibold capitalize">{format(month, 'LLLL yyyy', { locale: tr })}</div>
            <IconButton label="Sonraki ay" onClick={() => setMonth(addMonths(month, 1))}>
              <ChevronRight size={20} />
            </IconButton>
            <Button
              size="sm"
              onClick={() => {
                setMonth(startOfMonth(new Date()))
                setSelected(t)
              }}
            >
              Bugün
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_380px]">
        <Card className="overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line bg-stone-50 text-center text-xs font-medium text-muted">
            {WEEKDAYS_SHORT.map((w) => (
              <div key={w} className="py-2">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((d) => {
              const inMonth = d.startsWith(monthKey)
              const orders = dayOrders(d)
              const closed = isClosed(settings, d)
              const sp = specialsByDate.get(d)
              const note = settings.dayNotes?.[d]
              return (
                <div
                  key={d}
                  role="button"
                  tabIndex={0}
                  data-date={d}
                  data-closed={closed ? '1' : undefined}
                  aria-label={`${fmtDate(d, 'd MMMM EEEE')}${closed ? ' · kapalı' : ''}${orders.length ? ` · ${orders.length} teslim` : ''}`}
                  aria-pressed={selected === d}
                  onClick={() => select(d)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      select(d)
                    }
                  }}
                  className={cx(
                    'relative flex min-h-[72px] cursor-pointer flex-col items-stretch gap-1 border-r border-b border-line p-1 text-left transition outline-none sm:min-h-[112px] sm:p-1.5',
                    !inMonth && 'text-stone-400',
                    closed && 'bg-[repeating-linear-gradient(135deg,transparent,transparent_6px,rgba(120,113,108,0.10)_6px,rgba(120,113,108,0.10)_12px)]',
                    selected === d ? 'ring-2 ring-accent ring-inset' : 'hover:bg-stone-50 focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-inset',
                    d < t && 'opacity-70',
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={cx(
                        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px]',
                        d === t && 'bg-accent font-semibold text-white',
                      )}
                    >
                      {Number(d.slice(8))}
                    </span>
                    <span className="flex items-center gap-0.5">
                      {sp && <Gift size={13} className="text-accent" />}
                      {closed && <Lock size={12} className="text-stone-500" />}
                    </span>
                  </div>
                  {(closed || note) && inMonth && (
                    <div className={cx('truncate text-[10px] leading-tight font-medium', closed ? 'text-stone-500' : 'text-muted')}>
                      {closed ? (orders.length ? 'Kapalı · teslim var!' : note || 'Kapalı') : note}
                    </div>
                  )}
                  {/* Telefonda noktalar (güne dokununca liste açılır), tablet ve bilgisayarda tıklanabilir siparişler */}
                  <div className="flex flex-wrap gap-0.5 sm:hidden">
                    {orders.slice(0, 6).map((o) => (
                      <span key={o.id} className="h-1.5 w-1.5 rounded-full" style={{ background: productTypeOf(settings, o.productType).color }} />
                    ))}
                  </div>
                  <div className="hidden flex-col gap-0.5 sm:flex">
                    {orders.slice(0, 3).map((o) => (
                      <Link
                        key={o.id}
                        to={`/siparisler/${o.id}`}
                        data-order={o.no}
                        onClick={(e) => e.stopPropagation()}
                        title={`#${o.no} ${data.customerById.get(o.customerId)?.name ?? ''}${o.deliveryTime ? ` · ${o.deliveryTime}` : ''}`}
                        className="truncate rounded bg-white/90 px-1 py-0.5 text-[11px] leading-tight text-ink shadow-[0_0_0_1px_rgba(0,0,0,0.04)] hover:bg-accent-soft hover:text-accent-ink"
                        style={{ borderLeft: `3px solid ${productTypeOf(settings, o.productType).color}` }}
                      >
                        {o.deliveryTime ? `${o.deliveryTime} ` : ''}
                        {data.customerById.get(o.customerId)?.name.split(' ')[0] ?? '—'}
                      </Link>
                    ))}
                    {orders.length > 3 && <span className="px-1 text-[11px] text-muted">+{orders.length - 3} teslim</span>}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Lock size={12} /> Kapalı gün (taralı)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Gift size={12} className="text-accent" /> Müşterinin özel günü
            </span>
            <span>Bir güne dokunun: teslimleri ve gün kapatma aşağıda.</span>
          </div>
        </Card>

        {/* Seçili gün */}
        <div className="space-y-4">
          <Card className="overflow-hidden" data-testid="day-orders">
            <div ref={listRef} className="flex scroll-mt-20 items-start justify-between gap-2 px-4 pt-4 pb-2">
              <div>
                <div className="font-display text-xl">{fmtDate(selected, 'd MMMM')}</div>
                <div className="text-sm text-muted">
                  {WEEKDAYS[weekdayIndex(selected)]} · {selOrders.length ? `${selOrders.length} teslim` : 'teslim yok'}
                  {settings.dayNotes?.[selected] ? ` · ${settings.dayNotes[selected]}` : ''}
                </div>
              </div>
              <LinkButton size="sm" variant="primary" to={`/siparisler/yeni?tarih=${selected}`} icon={<Plus size={16} />}>
                Sipariş ekle
              </LinkButton>
            </div>
            {selClosed && selOrders.length > 0 && selected >= t && (
              <div className="mx-4 mb-2 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                Gün kapalı ama teslim edilecek sipariş var.
              </div>
            )}
            {selOrders.length ? (
              <div className="divide-y divide-line border-t border-line">
                {selOrders.map((o) => (
                  <OrderRow
                    key={o.id}
                    order={o}
                    customer={data.customerById.get(o.customerId)}
                    settings={settings}
                    paid={data.paidByOrder.get(o.id) ?? 0}
                    showDate={false}
                  />
                ))}
              </div>
            ) : (
              <div className="px-4 pb-4 text-sm text-muted">Bu gün teslim yok.</div>
            )}
          </Card>

          {specialsByDate.get(selected) && (
            <Card className="p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <Gift size={16} className="text-accent" /> Özel günler
              </div>
              {specialsByDate.get(selected)!.map((u) => (
                <div key={u.special.id} className="text-sm">
                  <b>{u.customer.name}</b> · {specialDayText(u)}
                </div>
              ))}
            </Card>
          )}

          <Card className="p-4">
            <DayControls
              key={selected}
              closed={selClosed}
              note={settings.dayNotes?.[selected] ?? ''}
              onToggle={async () => {
                await setDaysClosed([selected], !selClosed)
                toast(selClosed ? 'Gün açıldı' : 'Gün kapatıldı')
              }}
              onNote={(n) => setDaysClosed([selected], selClosed, n)}
            />
          </Card>
        </div>
      </div>
    </div>
  )
}

/** Seçili günü kapatma / açma ve gün notu */
function DayControls({
  closed,
  note,
  onToggle,
  onNote,
}: {
  closed: boolean
  note: string
  onToggle: () => void
  onNote: (n: string) => void
}) {
  const [noteDraft, setNoteDraft] = useState(note)
  return (
    <div className="space-y-3" data-testid="day-controls">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-medium', closed ? 'bg-stone-200 text-stone-700' : 'bg-emerald-50 text-emerald-800')}>
          {closed ? <Lock size={13} /> : <Unlock size={13} />}
          {closed ? 'Kapalı gün' : 'Açık gün'}
        </span>
        <Button size="sm" icon={closed ? <Unlock size={15} /> : <Lock size={15} />} onClick={onToggle}>
          {closed ? 'Günü aç' : 'Günü kapat'}
        </Button>
      </div>
      <div className="flex gap-2">
        <Input className="h-10" placeholder="Not (Bayram, izin, fuar…)" value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} />
        {noteDraft !== note && (
          <Button onClick={() => onNote(noteDraft)} className="h-10">
            Not kaydet
          </Button>
        )}
      </div>
      <p className="text-xs text-muted">
        Kapalı günler takvimde taralı görünür; o güne sipariş girerken uyarı verilir. Birden fazla günü birlikte kapatmak için{' '}
        <Link to="/ayarlar" className="text-accent-ink underline">
          Ayarlar → Kapalı günler
        </Link>
        .
      </p>
    </div>
  )
}
