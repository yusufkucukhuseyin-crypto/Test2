/**
 * Tarif metni: satır satır malzemeler / adımlar, "Krema için:" gibi başlıklar,
 * malzeme miktarlarını çarpanla ölçekleme ve kalıp çevirme.
 */

export type RecipeLine =
  | { kind: 'head'; text: string }
  | { kind: 'item'; text: string; qtys: Qty[] }

/** Satırdaki miktarın yeri ve değeri */
export interface Qty {
  start: number
  end: number
  a: number
  /** Aralık: "3-4 yemek kaşığı" */
  b?: number
  /** Miktardan sonraki birim (g, su bardağı…) */
  unit?: string
}

const FRAC: Record<string, number> = { '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 1 / 8 }
const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?\s?[½¼¾⅓⅔⅛]?|[½¼¾⅓⅔⅛])`
const UNITS = [
  'su bardağı', 'çay bardağı', 'kahve fincanı', 'yemek kaşığı', 'tatlı kaşığı', 'çay kaşığı', 'kahve kaşığı',
  'gram', 'gr', 'g', 'kg', 'mg', 'ml', 'cl', 'litre', 'lt', 'l', 'adet', 'tane', 'paket', 'tutam', 'damla',
  'bardak', 'kaşık', 'kase', 'kutu', 'dilim', 'diş', 'avuç', 'demet', 'yk', 'tk', 'çk', 'sb',
]
const UNIT_RE = UNITS.map((u) => u.replace(/ /g, '\\s+')).join('|')
const END = String.raw`(?=$|[\s.,;:)(/\-–])`
const LEADING = new RegExp(String.raw`^(\s*(?:[-•*·]\s*)?)(${NUM})(?:\s*[-–]\s*(${NUM}))?(?:\s*(${UNIT_RE})${END})?`, 'i')
const WITH_UNIT = new RegExp(String.raw`(^|[\s:(])(${NUM})(?:\s*[-–]\s*(${NUM}))?\s*(${UNIT_RE})${END}`, 'i')
const AFTER_COLON = new RegExp(String.raw`(:\s*)(${NUM})(?:\s*[-–]\s*(${NUM}))?\s*$`)
const METRIC = /^(g|gr|gram|kg|mg|ml|cl|l|lt|litre)$/i

function toNumber(s: string): number {
  const t = s.trim()
  const mixed = t.match(/^(\d+)\s+(\d+)\/(\d+)$/)
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])
  const frac = t.match(/^(\d+)\/(\d+)$/)
  if (frac) return Number(frac[1]) / Number(frac[2])
  const glyph = t.match(/^(\d+(?:[.,]\d+)?)?\s?([½¼¾⅓⅔⅛])$/)
  if (glyph) return Number((glyph[1] ?? '0').replace(',', '.')) + FRAC[glyph[2]]
  return Number(t.replace(',', '.'))
}

const WITH_UNIT_ALL = new RegExp(WITH_UNIT.source, 'gi')
/** "1 tam yumurta + 1 yumurta sarısı" gibi artıdan sonra gelen sayı */
const PLUS_ALL = new RegExp(String.raw`(\+\s*)(${NUM})()(?=\s+\p{L})`, 'gu')

// m[1]: miktardan önceki kısım, m[2]/m[3]: miktar (aralık), m[4]: birim
function build(m: RegExpMatchArray, offset: number): Qty {
  const start = offset + m[1].length
  let span = m[0].slice(m[1].length)
  if (m[4]) span = span.slice(0, span.lastIndexOf(m[4]))
  span = span.trimEnd()
  return { start, end: start + span.length, a: toNumber(m[2]), b: m[3] ? toNumber(m[3]) : undefined, unit: m[4]?.replace(/\s+/g, ' ').toLocaleLowerCase('tr-TR') }
}

/** Bir malzeme satırındaki ilk miktarı bulur */
export function findQty(line: string): Qty | undefined {
  return findQtys(line)[0]
}

/**
 * Satırdaki tüm ölçeklenebilir miktarlar: baştaki sayı, birimli her miktar ("kışın 70 g / yazın 100 g"),
 * artıdan sonraki sayı; hiçbiri yoksa "Yumurta: 4" gibi sondaki sayı.
 */
export function findQtys(line: string): Qty[] {
  const found: Qty[] = []
  const lead = line.match(LEADING)
  if (lead) found.push(build(lead, 0))
  for (const m of [...line.matchAll(WITH_UNIT_ALL), ...line.matchAll(PLUS_ALL)]) found.push(build(m, m.index ?? 0))
  if (!found.length) {
    const m = line.match(AFTER_COLON)
    if (m && m.index !== undefined) found.push(build(m, m.index))
  }
  // Sırala, çakışanları ve geçersizleri at
  const out: Qty[] = []
  for (const q of found.sort((x, y) => x.start - y.start)) {
    if (!Number.isFinite(q.a) || q.a <= 0) continue
    if (out.length && q.start < out[out.length - 1].end) continue
    out.push(q)
  }
  return out
}

const isHead = (t: string) => /:\s*$/.test(t) && t.length <= 70

/** Malzeme metnini satırlara ayırır */
export function parseIngredients(text: string): RecipeLine[] {
  const out: RecipeLine[] = []
  for (const raw of text.split('\n')) {
    const t = raw.trim()
    if (!t) continue
    if (t.startsWith('#')) out.push({ kind: 'head', text: t.replace(/^#+\s*/, '').replace(/:\s*$/, '') })
    else if (isHead(t)) out.push({ kind: 'head', text: t.replace(/:\s*$/, '') })
    else {
      const text = t.replace(/^[-•*·]\s*/, '')
      out.push({ kind: 'item', text, qtys: findQtys(text) })
    }
  }
  return out
}

/** Yapılışı metnini adımlara ayırır (baştaki "1." ya da madde işareti atılır) */
export function parseSteps(text: string): RecipeLine[] {
  const out: RecipeLine[] = []
  for (const raw of text.split('\n')) {
    const t = raw.trim()
    if (!t) continue
    if (t.startsWith('#')) out.push({ kind: 'head', text: t.replace(/^#+\s*/, '').replace(/:\s*$/, '') })
    else if (/:\s*$/.test(t) && t.length <= 50) out.push({ kind: 'head', text: t.replace(/:\s*$/, '') })
    else out.push({ kind: 'item', text: t.replace(/^(\d+\s*[.)-]\s+|[-•*·]\s*)/, ''), qtys: [] })
  }
  return out
}

const GLYPH: [number, string][] = [
  [0, ''],
  [1 / 4, '¼'],
  [1 / 3, '⅓'],
  [1 / 2, '½'],
  [2 / 3, '⅔'],
  [3 / 4, '¾'],
  [1, ''],
]

/** Ölçeklenmiş miktarı okunur yazar: gram/ml ondalıklı, kaşık/bardak/adet kesirli (1½) */
export function fmtQty(n: number, unit?: string): string {
  if (unit && METRIC.test(unit)) {
    const r = n >= 10 ? Math.round(n) : Math.round(n * 100) / 100
    return r.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
  }
  let whole = Math.floor(n)
  const rest = n - whole
  let best = GLYPH[0]
  for (const g of GLYPH) if (Math.abs(g[0] - rest) < Math.abs(best[0] - rest)) best = g
  if (best[0] === 1) {
    whole += 1
    best = GLYPH[0]
  }
  if (!whole && !best[1]) return '¼'
  return `${whole || ''}${best[1]}`
}

/** Satırı ölçekler: metin parçaları ve (vurgulanacak) miktarlar sırayla */
export function scaleLine(line: { text: string; qtys: Qty[] }, factor: number): { text: string; qty?: boolean }[] {
  const out: { text: string; qty?: boolean }[] = []
  let at = 0
  for (const q of line.qtys) {
    if (q.start > at) out.push({ text: line.text.slice(at, q.start) })
    const orig = line.text.slice(q.start, q.end)
    const val = factor === 1 ? orig : q.b !== undefined ? `${fmtQty(q.a * factor, q.unit)}–${fmtQty(q.b * factor, q.unit)}` : fmtQty(q.a * factor, q.unit)
    out.push({ text: val, qty: true })
    at = q.end
  }
  if (at < line.text.length) out.push({ text: line.text.slice(at) })
  return out
}

/** Verim metnindeki kalıp çapı ("2 adet 20 cm kalıp" -> 20) */
export function moldFromYield(y?: string): number | undefined {
  const m = y?.match(/(\d{2})\s*cm/i)
  return m ? Number(m[1]) : undefined
}

/** Yuvarlak kalıp çevirme çarpanı: alan oranı */
export function moldFactor(from: number, to: number): number {
  return from > 0 && to > 0 ? (to / from) ** 2 : 1
}

export function fmtFactor(f: number): string {
  return `×${(Math.round(f * 100) / 100).toLocaleString('tr-TR', { maximumFractionDigits: 2 })}`
}
