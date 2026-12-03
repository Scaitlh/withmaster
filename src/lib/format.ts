export function formatValue(value: number, digits = 2): string {
  if (!Number.isFinite(value) || value === 0) return '—'
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(digits)}万亿`
  if (abs >= 1e8) return `${sign}$${(abs / 1e8).toFixed(digits)}亿`
  if (abs >= 1e4) return `${sign}$${(abs / 1e4).toFixed(digits)}万`
  return `${sign}$${abs.toFixed(0)}`
}

export function formatCompact(value: number, digits = 1): string {
  if (!Number.isFinite(value) || value === 0) return '—'
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(digits)}T`
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(digits)}B`
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(digits)}M`
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(digits)}K`
  return `${sign}${abs.toFixed(0)}`
}

export function formatShares(value: number): string {
  if (!Number.isFinite(value) || value === 0) return '0'
  const abs = Math.abs(value)
  if (abs >= 1e8) return `${(value / 1e8).toFixed(2)}亿`
  if (abs >= 1e4) return `${(value / 1e4).toFixed(2)}万`
  return Math.round(value).toLocaleString('zh-CN')
}

export function formatPercent(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '—'
  return `${value > 0 ? '+' : ''}${value.toFixed(digits)}%`
}

export function formatDate(value: string): string {
  if (!value) return '—'
  const parts = value.split('-')
  if (parts.length === 3) return `${parts[0]}/${parts[1]}/${parts[2]}`
  return value
}

export function relativeTime(iso: string): string {
  if (!iso) return '—'
  const diff = Date.now() - new Date(iso).getTime()
  const hours = Math.floor(diff / 3_600_000)
  if (hours < 1) return '刚刚更新'
  if (hours < 24) return `${hours} 小时前更新`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days} 天前更新`
  return `${Math.floor(days / 30)} 个月前更新`
}

export function changeColor(value: number): string {
  if (value > 0) return 'text-up'
  if (value < 0) return 'text-down'
  return 'text-muted-foreground'
}

export function changeBg(value: number): string {
  if (value > 0) return 'bg-up/10 text-up'
  if (value < 0) return 'bg-down/10 text-down'
  return 'bg-muted text-muted-foreground'
}
