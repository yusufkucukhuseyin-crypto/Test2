import type { Order, Settings } from '../db/types'
import { capacityFor } from './domain'
import { shiftDay } from './format'

/**
 * Günler açık ya da kapalıdır (doluluk / kapasite gösterilmez).
 * Kapalı gün: o güne özel kapatıldıysa (capacityOverrides = 0) ya da haftalık kapalı günse (weekdayCapacity = 0).
 */
export function isClosed(settings: Settings, date: string): boolean {
  return capacityFor(settings, date) <= 0
}

/** İptal edilmemiş siparişlerin teslim günlerine göre sayısı */
export function countByDay(orders: Order[], excludeOrderId?: string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const o of orders) {
    if (o.status === 'iptal' || o.id === excludeOrderId) continue
    out[o.deliveryDate] = (out[o.deliveryDate] ?? 0) + 1
  }
  return out
}

/** Verilen günden itibaren ilk açık gün */
export function nextOpenDay(settings: Settings, from: string, horizon = 366): string | null {
  for (let i = 0; i <= horizon; i++) {
    const d = shiftDay(from, i)
    if (!isClosed(settings, d)) return d
  }
  return null
}
