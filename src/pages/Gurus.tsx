import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Building2, ExternalLink, Layers3, TrendingUp } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge, Button, Card, CardContent, CardHeader, Column, DataTable, PageHeader, SearchInput, Select, Skeleton, Tabs } from '../components/ui'
import { cn } from '../lib/utils'
import { changeColor, formatDate, formatPercent, formatShares, formatValue } from '../lib/format'
import { findGuru, useJson, type GurusData, type Holding } from '../lib/data'

const CHART_COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)']

export function Gurus() {
  const { data, loading } = useJson<GurusData>('gurus.json')
  const [query, setQuery] = useState('')
  const [style, setStyle] = useState('all')
  const [sort, setSort] = useState('value')

  const gurus = data?.gurus ?? []
  const styles = useMemo(() => Array.from(new Set(gurus.flatMap((g) => g.tags))).sort(), [gurus])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = gurus.filter((g) => {
      const matchQuery = !q || [g.name, g.nameEn, g.firm, g.id].some((v) => v.toLowerCase().includes(q))
      const matchStyle = style === 'all' || g.tags.includes(style)
      return matchQuery && matchStyle
    })
    return [...filtered].sort((a, b) => {
      if (sort === 'value') return b.totalValue - a.totalValue
      if (sort === 'holdings') return b.holdingsCount - a.holdingsCount
      if (sort === 'turnover') return b.turnover - a.turnover
      return a.name.localeCompare(b.name, 'zh-CN')
    })
  }, [gurus, query, style, sort])

  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: 'name', header: '投资大师', sortValue: (g) => g.name,
      render: (g) => (
        <Link to={`/gurus/${g.id}`} className="group flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-gradient-to-br from-primary/15 to-transparent text-[10px] font-bold text-primary">
            {g.nameEn.split(' ').map((w) => w[0]).slice(0, 2).join('')}
          </div>
          <div className="min-w-0">
            <div className="font-medium group-hover:text-primary">{g.name}</div>
            <div className="text-[10px] text-muted-foreground">{g.firm}</div>
          </div>
        </Link>
      ),
    },
    {
      key: 'tags', header: '投资风格',
      render: (g) => <div className="flex flex-wrap gap-1">{g.tags.slice(0, 2).map((t) => <Badge key={t} variant="outline">{t}</Badge>)}</div>,
    },
    { key: 'value', header: '持仓市值', align: 'right', sortValue: (g) => g.totalValue, render: (g) => <span className="font-semibold num">{formatValue(g.totalValue)}</span> },
    { key: 'count', header: '持仓数', align: 'right', sortValue: (g) => g.holdingsCount, render: (g) => <span className="num">{g.holdingsCount.toLocaleString('zh-CN')}</span> },
    { key: 'turnover', header: '换手率', align: 'right', sortValue: (g) => g.turnover, render: (g) => <span className="num">{g.turnover.toFixed(2)}%</span> },
    { key: 'top', header: '前五大持仓', render: (g) => <div className="flex gap-1">{g.topHoldings.slice(0, 5).map((h) => <Badge key={h.ticker} variant="secondary">{h.ticker}</Badge>)}</div> },
    { key: 'quarter', header: '报告期', align: 'right', sortValue: (g) => g.reportDate, render: (g) => <span className="text-xs text-muted-foreground">{g.quarter}<br />{formatDate(g.filingDate)}</span> },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Guru Directory"
        title="投资大师"
        description="由 SEC 13F-HR 申报文件自动生成的机构持仓档案。筛选投资风格，比较管理规模、持仓数量与换手率。"
        action={<Badge variant="outline">{gurus.length} 位大师 · 自动更新</Badge>}
      />
      <Card className="mb-5 p-4">
        <div className="flex flex-wrap gap-3">
          <SearchInput value={query} onChange={setQuery} placeholder="搜索大师、机构或代码…" className="min-w-56 flex-1" />
          <Select value={style} onChange={setStyle} options={[{ value: 'all', label: '全部风格' }, ...styles.map((s) => ({ value: s, label: s }))]} />
          <Select value={sort} onChange={setSort} options={[
            { value: 'value', label: '按持仓市值' },
            { value: 'holdings', label: '按持仓数量' },
            { value: 'turnover', label: '按换手率' },
            { value: 'name', label: '按名称' },
          ]} />
        </div>
      </Card>
      {loading ? <Skeleton className="h-96" /> : <DataTable columns={columns} rows={rows} defaultSortKey="value" pageSize={12} rowKey={(g) => g.id} empty="没有匹配的大师" />}
    </div>
  )
}

export function GuruDetail() {
  const { id } = useParams()
  const { data, loading } = useJson<GurusData>('gurus.json')
  const [tab, setTab] = useState('holdings')
  const guru = findGuru(data?.gurus, id)

  if (loading) return <Skeleton className="h-96" />
  if (!guru) {
    return (
      <Card className="p-12 text-center">
        <p className="text-lg font-medium">未找到该大师</p>
        <Link to="/gurus" className="mt-4 inline-block"><Button variant="outline"><ArrowLeft className="h-4 w-4" />返回大师列表</Button></Link>
      </Card>
    )
  }

  const holdingsColumns: Column<Holding>[] = [
    { key: 'rank', header: '#', render: (h) => <span className="text-xs text-muted-foreground num">{h.rank}</span> },
    {
      key: 'ticker', header: '代码 / 名称', sortValue: (h) => h.ticker,
      render: (h) => (
        <Link to={`/stocks?q=${encodeURIComponent(h.ticker)}`} className="group">
          <div className="font-semibold group-hover:text-primary">{h.ticker}</div>
          <div className="text-[10px] text-muted-foreground">{h.name}</div>
        </Link>
      ),
    },
    { key: 'sector', header: '行业', render: (h) => <Badge variant="outline">{h.sector}</Badge> },
    { key: 'shares', header: '股数', align: 'right', sortValue: (h) => h.shares, render: (h) => <span className="num">{formatShares(h.shares)}</span> },
    { key: 'value', header: '市值', align: 'right', sortValue: (h) => h.value, render: (h) => <span className="font-semibold num">{formatValue(h.value)}</span> },
    { key: 'weight', header: '仓位占比', align: 'right', sortValue: (h) => h.weight, render: (h) => <div className="flex items-center justify-end gap-2"><div className="h-1.5 w-12 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, h.weight * 3)}%` }} /></div><span className="num">{h.weight.toFixed(2)}%</span></div> },
    { key: 'change', header: '季度变动', align: 'right', sortValue: (h) => h.changePct, render: (h) => <span className={cn('font-medium num', changeColor(h.changePct))}>{h.changeType === '新建仓' ? '新建仓' : formatPercent(h.changePct, 1)}</span> },
  ]

  return (
    <div className="space-y-6">
      <Link to="/gurus" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="h-3.5 w-3.5" />返回大师列表</Link>

      <section className="reveal rounded-2xl border bg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border bg-gradient-to-br from-primary/20 to-transparent text-xl font-bold text-primary">
              {guru.nameEn.split(' ').map((w) => w[0]).slice(0, 2).join('')}
            </div>
            <div>
              <div className="mb-1.5 flex flex-wrap gap-1.5">{guru.tags.map((t) => <Badge key={t} variant="outline">{t}</Badge>)}</div>
              <h1 className="text-2xl font-semibold tracking-tight">{guru.name}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{guru.firm} · {guru.nameEn}</p>
              <a href={guru.source} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-[11px] text-primary hover:underline">
                <ExternalLink className="h-3 w-3" />查看 SEC 原始申报文件
              </a>
            </div>
          </div>
          <div className="text-right">
            <Badge variant="default">{guru.quarter} 最新报告</Badge>
            <p className="mt-2 text-[11px] text-muted-foreground">申报日期 {formatDate(guru.filingDate)}</p>
          </div>
        </div>
        <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: '持仓市值', value: formatValue(guru.totalValue), icon: <TrendingUp className="h-4 w-4" /> },
            { label: '持仓数量', value: guru.holdingsCount.toLocaleString('zh-CN'), icon: <Layers3 className="h-4 w-4" /> },
            { label: '季度换手率', value: `${guru.turnover.toFixed(2)}%`, icon: <ArrowUpRight className="h-4 w-4" /> },
            { label: '报告日期', value: formatDate(guru.reportDate), icon: <Building2 className="h-4 w-4" /> },
          ].map((s) => (
            <div key={s.label} className="rounded-lg border bg-background/50 p-3.5">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground"><span>{s.label}</span>{s.icon}</div>
              <div className="pop-in mt-1.5 text-xl font-semibold num">{s.value}</div>
            </div>
          ))}
        </div>
      </section>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'holdings', label: '持仓明细', count: guru.holdings.length },
          { value: 'changes', label: '季度调仓', count: guru.changes.length },
          { value: 'sectors', label: '行业分布' },
          { value: 'about', label: '投资哲学' },
        ]}
      />

      {tab === 'holdings' && (
        <div className="space-y-5">
          <Card>
            <CardHeader title={`${guru.name} · 前十大持仓`} description={`截至 ${formatDate(guru.reportDate)} · 按市值排序`} />
            <CardContent>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={guru.history} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <defs><linearGradient id="guruGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.3} /><stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="quarter" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatValue(v, 0)} width={64} />
                    <Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 11 }} formatter={(v: number) => formatValue(v)} />
                    <Area type="monotone" dataKey="value" stroke="var(--chart-1)" strokeWidth={2} fill="url(#guruGrad)" dot={{ r: 3 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-1 text-center text-[10px] text-muted-foreground">历年 13F 申报组合市值变化</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="全部持仓明细" description="展示最新季度前 200 项持仓" />
            <CardContent><DataTable columns={holdingsColumns} rows={guru.holdings} defaultSortKey="value" pageSize={15} rowKey={(h) => h.ticker} /></CardContent>
          </Card>
        </div>
      )}

      {tab === 'changes' && (
        <Card>
          <CardHeader title="季度调仓明细" description="与上一季度 13F 报告对比 · 含已清仓头寸" />
          <CardContent>
            <DataTable
              rows={guru.changes}
              pageSize={15}
              rowKey={(c, i) => `${c.ticker}-${i}`}
              columns={[
                { key: 'ticker', header: '代码', sortValue: (c) => c.ticker, render: (c) => <span className="font-semibold">{c.ticker}<span className="ml-1.5 font-normal text-muted-foreground">{c.name}</span></span> },
                { key: 'type', header: '动作', render: (c) => <Badge variant={c.type === '减持' || c.type === '清仓' ? 'down' : 'up'}>{c.type}</Badge> },
                { key: 'sector', header: '行业', render: (c) => <Badge variant="outline">{c.sector}</Badge> },
                { key: 'change', header: '股数变动', align: 'right', sortValue: (c) => c.shareDelta, render: (c) => <span className={cn('num', changeColor(c.shareDelta))}>{formatShares(c.shareDelta)}</span> },
                { key: 'pct', header: '变动幅度', align: 'right', sortValue: (c) => c.changePct, render: (c) => <span className={cn('num', changeColor(c.changePct))}>{formatPercent(c.changePct, 1)}</span> },
                { key: 'delta', header: '市值变动', align: 'right', sortValue: (c) => Math.abs(c.valueDelta), render: (c) => <span className={cn('num', changeColor(c.valueDelta))}>{formatValue(c.valueDelta)}</span> },
              ]}
            />
          </CardContent>
        </Card>
      )}

      {tab === 'sectors' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="行业配置" description="按持仓市值占比" />
            <CardContent>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={guru.sectors.slice(0, 8)} dataKey="value" nameKey="sector" cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={2} stroke="none">
                      {guru.sectors.slice(0, 8).map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 11 }} formatter={(v: number) => formatValue(v)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="行业明细" />
            <CardContent className="space-y-2">
              {guru.sectors.map((s, i) => (
                <div key={s.sector} className="flex items-center gap-3">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                  <span className="w-24 text-xs">{s.sector}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${Math.min(100, s.weight)}%`, background: CHART_COLORS[i % CHART_COLORS.length] }} /></div>
                  <span className="w-14 text-right text-xs tabular-nums">{s.weight.toFixed(1)}%</span>
                  <span className="w-20 text-right text-[11px] text-muted-foreground num">{formatValue(s.value, 1)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'about' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card><CardHeader title={`关于${guru.name}`} /><CardContent><p className="text-sm leading-7 text-muted-foreground">{guru.bio}</p></CardContent></Card>
          <Card><CardHeader title="投资策略" /><CardContent><p className="text-sm leading-7 text-muted-foreground">{guru.strategy}</p></CardContent></Card>
        </div>
      )}
    </div>
  )
}
