import { Link } from 'react-router-dom'
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, Building2, Eye, Layers3,
  Sparkles, TrendingUp, Users, Wallet,
} from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge, Button, Card, CardContent, CardHeader, Skeleton, Stat } from '../components/ui'
import { ConsensusMatrix } from '../components/ConsensusMatrix'
import { useJson, type ConsensusData, type GurusData, type MetaData, type SectorFlowData } from '../lib/data'
import { changeColor, formatDate, formatPercent, formatShares, formatValue, relativeTime } from '../lib/format'

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { name: string; value: number }[] }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg">
      <p className="font-medium">{payload[0].name}</p>
      <p className="mt-1 text-muted-foreground">{formatValue(payload[0].value, 1)}</p>
    </div>
  )
}

export function Home() {
  const { data: gurusData, loading } = useJson<GurusData>('gurus.json')
  const { data: consensus } = useJson<ConsensusData>('consensus.json')
  const { data: flow } = useJson<SectorFlowData>('sector-flow.json')
  const { data: meta } = useJson<MetaData>('meta.json')

  if (loading || !gurusData) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-44 w-full" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
        <Skeleton className="h-96 w-full" />
      </div>
    )
  }

  const gurus = gurusData.gurus
  const signals = gurus.flatMap((g) =>
    g.changes.filter((c) => c.type === '新建仓' || c.type === '增持' || c.type === '减持')
      .slice(0, 2)
      .map((c) => ({ ...c, guruName: g.name, guruId: g.id, quarter: g.quarter, filingDate: g.filingDate })),
  ).sort((a, b) => Math.abs(b.valueDelta) - Math.abs(a.valueDelta)).slice(0, 8)

  const sectorData = (flow?.rows ?? []).slice(0, 7).map((r) => ({
    name: r.sector,
    流入: r.inflow,
    流出: -r.outflow,
  }))

  return (
    <div className="space-y-7">
      {/* Hero */}
      <section className="reveal relative overflow-hidden rounded-2xl border bg-card px-6 py-9 sm:px-10 sm:py-12">
        <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-primary/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-chart-2/10 blur-3xl" />
        <div className="relative">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border bg-background/70 px-3 py-1 text-[11px] font-medium text-primary">
            <Sparkles className="h-3 w-3" />
            {gurusData.quarter} · 数据自动同步
          </div>
          <h1 className="max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-[42px]">
            跟着聪明的钱，<span className="text-primary">看见共识</span>。
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
            追踪顶尖投资大师的 13F 持仓、季度调仓与跨机构共识。
            把分散在数百份 SEC 申报文件里的信号，压缩成一张可以读懂的矩阵图。
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link to="/consensus"><Button size="lg"><Sparkles className="h-4 w-4" />进入大师共识</Button></Link>
            <Link to="/gurus"><Button size="lg" variant="outline"><Users className="h-4 w-4" />浏览全部大师</Button></Link>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="追踪大师" value={meta?.guruCount ?? gurus.length} hint="SEC 13F 申报机构" icon={<Users className="h-4 w-4" />} />
        <Stat label="覆盖股票" value={(meta?.stockCount ?? 0).toLocaleString('zh-CN')} hint="去重后的证券代码" icon={<Layers3 className="h-4 w-4" />} />
        <Stat label="追踪市值" value={formatValue(meta?.totalValue ?? 0, 2)} hint="最新季度持仓总额" icon={<Wallet className="h-4 w-4" />} />
        <Stat label="最新报告期" value={gurusData.quarter} hint={`申报于 ${formatDate(gurusData.reportDate)}`} icon={<TrendingUp className="h-4 w-4" />} />
      </section>

      {/* Consensus matrix */}
      {consensus && <ConsensusMatrix data={consensus} compact />}

      {/* Signals + consensus leaders */}
      <section className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="最新调仓信号"
            description={`来自 ${gurus.length} 位大师最新 13F 报告 · ${relativeTime(gurusData.generatedAt)}`}
            action={<Link to="/most-bought"><Button variant="ghost" size="sm">全部 <ArrowRight className="h-3.5 w-3.5" /></Button></Link>}
          />
          <CardContent className="space-y-1.5">
            {signals.map((s, i) => (
              <Link
                key={`${s.guruId}-${s.ticker}-${i}`}
                to={`/gurus/${s.guruId}`}
                className="group flex items-center gap-3 rounded-lg border border-transparent px-2.5 py-2 transition-colors hover:border-border hover:bg-muted/40"
              >
                <div className={s.type === '减持' ? 'text-down' : 'text-up'}>
                  {s.type === '减持' ? <ArrowDownRight className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium">
                    <span className="text-muted-foreground">{s.guruName}</span>
                    <span className="mx-1.5 text-border">·</span>
                    <span className="font-semibold">{s.ticker}</span>
                    <span className="ml-1.5 text-muted-foreground">{s.name}</span>
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">{s.type} · {formatShares(Math.abs(s.shareDelta))} 股 · {s.quarter}</p>
                </div>
                <div className="text-right">
                  <div className={`text-xs font-semibold tabular-nums ${changeColor(s.changePct)}`}>{formatPercent(s.changePct, 1)}</div>
                  <div className="text-[10px] text-muted-foreground">{formatValue(Math.abs(s.valueDelta), 1)}</div>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="大师持仓最多"
            description="被最多投资大师同时持有的股票"
            action={<Link to="/ownership"><Button variant="ghost" size="sm">全部 <ArrowRight className="h-3.5 w-3.5" /></Button></Link>}
          />
          <CardContent className="space-y-2">
            {(consensus?.stocks ?? []).slice(0, 7).map((s, i) => (
              <Link
                key={s.ticker}
                to={`/stocks?q=${encodeURIComponent(s.ticker)}`}
                className="group flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/40"
              >
                <span className="w-4 text-center text-[11px] tabular-nums text-muted-foreground">{i + 1}</span>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-[10px] font-bold text-primary">
                  {s.ticker.slice(0, 3)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold">{s.ticker} <span className="font-normal text-muted-foreground">{s.name}</span></p>
                  <p className="text-[10px] text-muted-foreground">{s.sector}</p>
                </div>
                <div className="text-right">
                  <Badge variant="outline">{s.holders} 位大师</Badge>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">均值 {s.avgWeight.toFixed(1)}%</p>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </section>

      {/* Sector flow */}
      {(sectorData.length > 0) && (
        <Card>
          <CardHeader title="板块资金流向" description="按大师调仓市值变动聚合 · 正值流入，负值流出" action={<Badge variant="outline">{gurusData.quarter}</Badge>} />
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sectorData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatValue(v, 0)} width={66} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--muted)' }} />
                  <Bar dataKey="流入" fill="var(--up)" radius={[4, 4, 0, 0]} maxBarSize={22} />
                  <Bar dataKey="流出" fill="var(--down)" radius={[4, 4, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Guru updates */}
      <section>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">大师组合更新</h2>
            <p className="mt-1 text-xs text-muted-foreground">最新季度新建仓、增持与减持</p>
          </div>
          <Link to="/gurus"><Button variant="ghost" size="sm">查看全部 <ArrowRight className="h-3.5 w-3.5" /></Button></Link>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {gurus.slice(0, 6).map((g) => (
            <Card key={g.id} interactive className="p-4">
              <Link to={`/gurus/${g.id}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{g.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{g.firm}</p>
                  </div>
                  <Badge variant="outline">{g.quarter}</Badge>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
                  <div><div className="text-muted-foreground">持仓市值</div><div className="mt-0.5 font-semibold num">{formatValue(g.totalValue, 1)}</div></div>
                  <div><div className="text-muted-foreground">持仓数</div><div className="mt-0.5 font-semibold num">{g.holdingsCount}</div></div>
                  <div><div className="text-muted-foreground">换手率</div><div className="mt-0.5 font-semibold num">{g.turnover.toFixed(1)}%</div></div>
                </div>
                <div className="mt-3 space-y-1.5 border-t pt-3">
                  {[
                    { label: '新建仓', list: g.changes.filter((c) => c.type === '新建仓').slice(0, 3), tone: 'text-primary' },
                    { label: '增持', list: g.changes.filter((c) => c.type === '增持').slice(0, 3), tone: 'text-up' },
                    { label: '减持', list: g.changes.filter((c) => c.type === '减持').slice(0, 3), tone: 'text-down' },
                  ].map((row) => (
                    <div key={row.label} className="flex items-start gap-2">
                      <span className={`w-8 shrink-0 text-[10px] ${row.tone}`}>{row.label}</span>
                      <span className="truncate text-[10px] text-muted-foreground">
                        {row.list.length ? row.list.map((c) => c.ticker).join(' · ') : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              </Link>
            </Card>
          ))}
        </div>
      </section>

      {/* Featured gurus */}
      <section>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">精选投资大师</h2>
            <p className="mt-1 text-xs text-muted-foreground">按最新申报持仓市值排序</p>
          </div>
          <Link to="/filers"><Button variant="ghost" size="sm">机构档案 <ArrowRight className="h-3.5 w-3.5" /></Button></Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {gurus.slice(0, 4).map((g, i) => (
            <Card key={g.id} interactive className="overflow-hidden">
              <Link to={`/gurus/${g.id}`} className="block p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-gradient-to-br from-primary/15 to-transparent text-sm font-bold text-primary">
                    {g.nameEn.split(' ').map((w) => w[0]).slice(0, 2).join('')}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{g.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{g.firm}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-1">
                  {g.tags.slice(0, 2).map((t) => <Badge key={t} variant="outline">{t}</Badge>)}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 border-t pt-3 text-[11px]">
                  <div><div className="text-muted-foreground">管理规模</div><div className="mt-0.5 font-semibold num">{formatValue(g.totalValue, 1)}</div></div>
                  <div><div className="text-muted-foreground">持仓数</div><div className="mt-0.5 font-semibold num">{g.holdingsCount}</div></div>
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <Eye className="h-3 w-3" />换手率 {g.turnover.toFixed(2)}%
                  <span className="ml-auto flex items-center gap-1"><Building2 className="h-3 w-3" />CIK {g.cik}</span>
                </div>
              </Link>
            </Card>
          ))}
        </div>
      </section>
    </div>
  )
}
