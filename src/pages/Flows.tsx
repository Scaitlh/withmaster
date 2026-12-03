import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowDownRight, ArrowUpRight, Info, TrendingUp } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from 'recharts'
import { Badge, Card, CardContent, CardHeader, Column, DataTable, PageHeader, SearchInput, Select, Skeleton, Stat } from '../components/ui'
import { cn } from '../lib/utils'
import { changeColor, formatDate, formatPercent, formatShares, formatValue } from '../lib/format'
import { useJson, type GurusData } from '../lib/data'

interface FlowRow {
  ticker: string
  name: string
  sector: string
  guruName: string
  guruId: string
  type: string
  changePct: number
  shareDelta: number
  valueDelta: number
  value: number
  quarter: string
  reportDate: string
}

function useFlows(mode: 'buy' | 'sell'): FlowRow[] {
  const { data } = useJson<GurusData>('gurus.json')
  return useMemo(() => {
    if (!data) return []
    return data.gurus.flatMap((g) =>
      g.changes
        .filter((c) => mode === 'buy'
          ? c.type === '新建仓' || c.type === '增持'
          : c.type === '减持' || c.type === '清仓')
        .map((c) => ({
          ...c,
          guruName: g.name,
          guruId: g.id,
          value: Math.abs(c.valueDelta),
          quarter: g.quarter,
          reportDate: g.reportDate,
        })),
    ).sort((a, b) => Math.abs(b.valueDelta) - Math.abs(a.valueDelta))
  }, [data, mode])
}

const flowColumns: Column<FlowRow>[] = [
  {
    key: 'ticker', header: '股票', sortValue: (r) => r.ticker,
    render: (r) => <Link to={`/stocks?q=${encodeURIComponent(r.ticker)}`} className="group"><div className="font-semibold group-hover:text-primary">{r.ticker}</div><div className="text-[10px] text-muted-foreground">{r.name}</div></Link>,
  },
  { key: 'sector', header: '行业', render: (r) => <Badge variant="outline">{r.sector}</Badge> },
  { key: 'guru', header: '投资大师', sortValue: (r) => r.guruName, render: (r) => <Link to={`/gurus/${r.guruId}`} className="text-xs hover:text-primary">{r.guruName}</Link> },
  { key: 'type', header: '动作', render: (r) => <Badge variant={r.type === '减持' || r.type === '清仓' ? 'down' : 'up'}>{r.type}</Badge> },
  { key: 'shares', header: '股数变动', align: 'right', sortValue: (r) => Math.abs(r.shareDelta), render: (r) => <span className={cn('num', changeColor(r.shareDelta))}>{formatShares(r.shareDelta)}</span> },
  { key: 'pct', header: '变动幅度', align: 'right', sortValue: (r) => r.changePct, render: (r) => <span className={cn('num', changeColor(r.changePct))}>{formatPercent(r.changePct, 1)}</span> },
  { key: 'value', header: '市值变动', align: 'right', sortValue: (r) => Math.abs(r.valueDelta), render: (r) => <span className={cn('font-semibold num', changeColor(r.valueDelta))}>{formatValue(r.valueDelta)}</span> },
  { key: 'quarter', header: '报告期', align: 'right', render: (r) => <span className="text-[11px] text-muted-foreground">{r.quarter}<br />{formatDate(r.reportDate)}</span> },
]

function FlowTable({ mode }: { mode: 'buy' | 'sell' }) {
  const rows = useFlows(mode)
  const { data } = useJson<GurusData>('gurus.json')
  const [query, setQuery] = useState('')
  const [sector, setSector] = useState('all')
  const sectors = useMemo(() => Array.from(new Set(rows.map((r) => r.sector))).sort(), [rows])
  const filtered = rows.filter((r) => {
    const q = query.trim().toLowerCase()
    return (!q || [r.ticker, r.name, r.guruName].some((v) => v.toLowerCase().includes(q)))
      && (sector === 'all' || r.sector === sector)
  })

  const isBuy = mode === 'buy'
  return (
    <div>
      <PageHeader
        eyebrow={isBuy ? 'Most Bought' : 'Most Sold'}
        title={isBuy ? '重仓买入' : '重仓卖出'}
        description={isBuy
          ? '最新季度大师新建仓与增持的证券，按市值变动金额排序。'
          : '最新季度大师减持与清仓的证券，按市值变动金额排序。'}
        action={<Badge variant="outline">{rows.length} 条调仓记录</Badge>}
      />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={isBuy ? '买入记录' : '卖出记录'} value={rows.length} hint="来自最新 13F 对比" icon={isBuy ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />} />
        <Stat label="涉及股票" value={new Set(rows.map((r) => r.ticker)).size} icon={<Activity className="h-4 w-4" />} />
        <Stat label={isBuy ? '买入总额' : '卖出总额'} value={formatValue(rows.reduce((s, r) => s + Math.abs(r.valueDelta), 0))} icon={<TrendingUp className="h-4 w-4" />} />
        <Stat label="最新报告期" value={data?.quarter ?? '—'} icon={<Activity className="h-4 w-4" />} />
      </div>
      <Card className="mb-5 p-4">
        <div className="flex flex-wrap gap-3">
          <SearchInput value={query} onChange={setQuery} placeholder="搜索股票或大师…" className="min-w-56 flex-1" />
          <Select value={sector} onChange={setSector} options={[{ value: 'all', label: '全部行业' }, ...sectors.map((s) => ({ value: s, label: s }))]} />
        </div>
      </Card>
      {data ? <DataTable columns={flowColumns} rows={filtered} defaultSortKey="value" pageSize={15} rowKey={(r, i) => `${r.guruId}-${r.ticker}-${i}`} empty="没有匹配的记录" /> : <Skeleton className="h-96" />}
    </div>
  )
}

export function MostBought() { return <FlowTable mode="buy" /> }
export function MostSold() { return <FlowTable mode="sell" /> }

export function Insider() {
  const { data, loading } = useJson<GurusData>('gurus.json')

  const stats = useMemo(() => {
    if (!data) return null
    const all = data.gurus.flatMap((g) => g.changes.map((c) => ({ ...c, guruName: g.name })))
    const buys = all.filter((c) => c.type === '新建仓' || c.type === '增持')
    const sells = all.filter((c) => c.type === '减持' || c.type === '清仓')
    const buyValue = buys.reduce((s, c) => s + Math.abs(c.valueDelta), 0)
    const sellValue = sells.reduce((s, c) => s + Math.abs(c.valueDelta), 0)
    const bySector = new Map<string, { name: string; 买入: number; 卖出: number }>()
    all.forEach((c) => {
      const row = bySector.get(c.sector) ?? { name: c.sector, 买入: 0, 卖出: 0 }
      if (c.valueDelta > 0) row.买入 += c.valueDelta
      else row.卖出 += -c.valueDelta
      bySector.set(c.sector, row)
    })
    return {
      buyCount: buys.length,
      sellCount: sells.length,
      buyValue,
      sellValue,
      ratio: buyValue + sellValue ? Math.round(buyValue / (buyValue + sellValue) * 100) : 50,
      sectors: Array.from(bySector.values()).sort((a, b) => (b.买入 + b.卖出) - (a.买入 + a.卖出)).slice(0, 8),
      clusters: Array.from(new Set(buys.map((c) => c.ticker))).map((ticker) => {
        const rows = buys.filter((c) => c.ticker === ticker)
        return { ticker, name: rows[0].name, count: rows.length, value: rows.reduce((s, c) => s + c.valueDelta, 0), gurus: rows.map((r) => r.guruName) }
      }).sort((a, b) => b.count - a.count || b.value - a.value).slice(0, 8),
    }
  }, [data])

  if (loading || !stats) return <Skeleton className="h-[600px]" />

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Smart Money Signals"
        title="内部人交易信号"
        description="聚合多位投资大师在最新 13F 报告中的同向动作，识别集体增持与集中卖出的方向。"
        action={<Badge variant="outline">{data?.quarter}</Badge>}
      />
      <Card className="border-primary/25 bg-primary/[0.03]">
        <CardContent className="flex items-start gap-3 py-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p className="text-xs leading-6 text-muted-foreground">
            本节展示的是<span className="font-medium text-foreground">机构 13F 调仓信号</span>（季度频率、滞后披露），
            而非 SEC Form 4 的公司高管交易。二者数据源与时效不同，请勿混用。
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="集体买入" value={stats.buyCount} hint="新建仓 + 增持" icon={<ArrowUpRight className="h-4 w-4" />} />
        <Stat label="集体卖出" value={stats.sellCount} hint="减持 + 清仓" icon={<ArrowDownRight className="h-4 w-4" />} />
        <Stat label="买入金额" value={formatValue(stats.buyValue)} icon={<TrendingUp className="h-4 w-4" />} />
        <Stat label="多空金额比" value={`${stats.ratio}% / ${100 - stats.ratio}%`} hint="按 13F 市值变动计算" icon={<Activity className="h-4 w-4" />} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="行业资金方向" description="大师调仓按行业聚合" />
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.sectors} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatValue(v, 0)} width={60} />
                  <Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 11 }} formatter={(v: number) => formatValue(v)} />
                  <Bar dataKey="买入" fill="var(--up)" radius={[4, 4, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="卖出" fill="var(--down)" radius={[4, 4, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="集体增持标的" description="被多位大师同时买入的股票" />
          <CardContent className="space-y-2">
            {stats.clusters.map((c) => (
              <Link key={c.ticker} to={`/stocks?q=${encodeURIComponent(c.ticker)}`} className="group flex items-center gap-3 rounded-lg border px-3 py-2 transition-colors hover:bg-muted/40">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-up/10 text-[10px] font-bold text-up">{c.ticker.slice(0, 3)}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold group-hover:text-primary">{c.ticker} <span className="font-normal text-muted-foreground">{c.name}</span></div>
                  <div className="truncate text-[10px] text-muted-foreground">{c.gurus.slice(0, 3).join('、')}</div>
                </div>
                <div className="text-right">
                  <Badge variant="up">{c.count} 位大师</Badge>
                  <div className="mt-0.5 text-[10px] text-muted-foreground num">{formatValue(c.value, 1)}</div>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
