import { eventTypeLabel, type Envelope, type PartySizeType } from './types'

export function formatIls(amount: number): string {
  const rounded = Math.round(amount)
  return `${rounded.toLocaleString('he-IL')} ₪`
}

export function formatNet(diff: number): string {
  const sign = diff > 0 ? '+' : diff < 0 ? '' : ''
  return `${sign}${Math.round(diff).toLocaleString('he-IL')} ₪`
}

export function partyLabel(
  attended: boolean,
  type: PartySizeType,
  count: number,
): string {
  if (!attended) return 'לא הגעתי'
  if (type === 'solo') return 'הגעתי • לבד (1)'
  if (type === 'couple') return 'הגעתי • זוג (2)'
  const kids = Math.max(0, count - 2)
  return `הגעתי • זוג + ${kids} ילדים`
}

export function childrenFromCount(count: number): number {
  return Math.max(1, count - 2)
}

export function partyCountFrom(type: PartySizeType, children = 1): number {
  if (type === 'solo') return 1
  if (type === 'couple') return 2
  return 2 + Math.max(1, children)
}

export function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function reportRows(rows: Envelope[]) {
  return rows.map((r) => ({
    event: eventTypeLabel(r.event_type),
    host: r.host_name,
    date: r.event_date ?? '',
    attended: r.attended ? 'כן' : 'לא',
    party: partyLabel(r.attended, r.party_size_type, r.party_count),
    given: Number(r.amount_given) || 0,
    received: r.amount_received == null ? '' : Number(r.amount_received),
    notes: r.notes ?? '',
    created: r.created_at,
  }))
}

export function envelopesToCsv(rows: Envelope[]): string {
  const header = [
    'סוג אירוע',
    'מארחים',
    'תאריך',
    'הגעה',
    'הרכב',
    'סכום שניתן',
    'סכום שהתקבל',
    'הערות',
    'נוצר ב',
  ]
  const escape = (v: unknown) => {
    const s = v == null ? '' : String(v)
    return `"${s.replace(/"/g, '""')}"`
  }
  const lines = reportRows(rows).map((r) =>
    [r.event, r.host, r.date, r.attended, r.party, r.given, r.received, r.notes, r.created]
      .map(escape)
      .join(','),
  )
  return '\uFEFF' + [header.join(','), ...lines].join('\n')
}

function xmlEscape(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Excel-friendly SpreadsheetML (.xls) — opens in Excel / Google Sheets with Hebrew headers. */
export function envelopesToExcelXml(rows: Envelope[]): string {
  const header = [
    'סוג אירוע',
    'מארחים',
    'תאריך',
    'הגעה',
    'הרכב',
    'סכום שניתן',
    'סכום שהתקבל',
    'הערות',
    'נוצר ב',
  ]
  const data = reportRows(rows)
  const headerCells = header
    .map((h) => `<Cell><Data ss:Type="String">${xmlEscape(h)}</Data></Cell>`)
    .join('')
  const body = data
    .map((r) => {
      const cells = [
        ['String', r.event],
        ['String', r.host],
        ['String', r.date],
        ['String', r.attended],
        ['String', r.party],
        ['Number', r.given],
        r.received === '' ? ['String', ''] : ['Number', r.received],
        ['String', r.notes],
        ['String', r.created],
      ]
        .map(
          ([type, value]) =>
            `<Cell><Data ss:Type="${type}">${xmlEscape(value)}</Data></Cell>`,
        )
        .join('')
      return `<Row>${cells}</Row>`
    })
    .join('')

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="מעטפות">
  <Table>
   <Row>${headerCells}</Row>
   ${body}
  </Table>
 </Worksheet>
</Workbook>`
}

export function groupByHost(rows: Envelope[]) {
  const map = new Map<
    string,
    {
      host: string
      events: Envelope[]
      totalGiven: number
      attendedCount: number
    }
  >()
  for (const row of rows) {
    const key = row.host_name.trim()
    const existing = map.get(key)
    if (existing) {
      existing.events.push(row)
      existing.totalGiven += Number(row.amount_given) || 0
      if (row.attended) existing.attendedCount += 1
    } else {
      map.set(key, {
        host: key,
        events: [row],
        totalGiven: Number(row.amount_given) || 0,
        attendedCount: row.attended ? 1 : 0,
      })
    }
  }
  return [...map.values()].sort((a, b) => b.totalGiven - a.totalGiven)
}
