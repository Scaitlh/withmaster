import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Layers3, Target, Users } from 'lucide-react'
import { Badge, Button, Card, CardContent, CardHeader, Column, DataTable, PageHeader, SearchInput, Select, Skeleton, Stat } from '../components/ui'
import { useJson, type ConsensusData, type ConsensusStock, type GurusData } from '../lib/data'
import { formatValue, relativeTime } from '../lib/format'

export function Stocks() {
  const { data, loading } = useJson<ConsensusData>('consensus.json')
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const setQuery = (v: string) => setParams(v ? { q: v } : {}, { replace: true })
  const sectorValue = params.get('sector') ?? 'all'
  const setSectorValue = (v: string) => {
    const next = new URLSearchParams(params)
    if (v === 'all') next.delete('sector'); else next.set('sector', v)
    setParams(next, { replace: true })
  }
  const rows = useMemo(() => {
    const list = data?.stocks ?? []
    const q = query.trim().toLowerCase()
    return list.filter((s) => {
      const matchQ = !q || [s.ticker, s.name, s.sector].some((v) => v.toLowerCase().includes(q))
      const matchSector = sectorValue === 'all' || s.sector === sectorValue
      return matchQ && matchSector
    })
  }, [data, query, sectorValue])

  const sectors = useMemo(() => Array.from(new Set((data?.stocks ?? []).map((s) => s.sector))).sort(), [data])

  const columns: Column<ConsensusStock>[] = [
    {
      key: 'ticker', header: '代码 / 名称', sortValue: (s) => s.ticker,
      render: (s) => <div><div className="font-semibold">{s.ticker}</div><div className="text-[10px] text-muted-foreground">{s.name}</div></div>,
    },
    { key: 'sector', header: '行业', render: (s) => <Badge variant="outline">{s.sector}</Badge> },
    { key: 'holders', header: '持有大师', align: 'right', sortValue: (s) => s.holders, render: (s) => <span className="num font-semibold">{s.holders}</span> },
    { key: 'avg', header: '平均仓位', align: 'right', sortValue: (s) => s.avgWeight, render: (s) => <span className="num">{s.avgWeight.toFixed(2)}%</span> },
    { key: 'value', header: '合计持仓市值', align: 'right', sortValue: (s) => s.totalValue, render: (s) => <span className="num">{formatValue(s.totalValue)}</span> },
    {
      key: 'gurus', header: '持有者',
      render: (s) => <div className="flex flex-wrap gap-1">{s.gurus.slice(0, 4).map((g) => <Link key={g.id} to={`/gurus/${g.id}`}><Badge variant="secondary" className="hover:text-primary">{g.name}</Badge></Link>)}{s.gurus.length > 4 && <Badge variant="outline">+{s.gurus.length - 4}</Badge>}</div>,
    },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Stock Library"
        title="股票库"
        description="从大师 13F 持仓中聚合出的证券清单。查看哪些股票被最多机构持有、被押注了多大仓位。"
        action={<Badge variant="outline">{data?.stocks.length ?? 0} 只股票 · {relativeTime(data?.generatedAt ?? '')}</Badge>}
      />
      <Card className="mb-5 p-4">
        <div className="flex flex-wrap gap-3">
          <SearchInput value={query} onChange={setQuery} placeholder="搜索股票代码或名称…" className="min-w-56 flex-1" />
          <Select value={sectorValue} onChange={setSectorValue} options={[{ value: 'all', label: '全部行业' }, ...sectors.map((s) => ({ value: s, label: s }))]} />
        </div>
      </Card>
      {loading ? <Skeleton className="h-96" /> : (
        <DataTable columns={columns} rows={rows} defaultSortKey="holders" pageSize={15} rowKey={(s) => s.ticker} empty="没有匹配的股票" />
      )}
    </div>
  )
}

export function StockDetail() {
  const [params] = useSearchParams()
  const ticker = (params.get('q') ?? '').toUpperCase()
  const { data, loading } = useJson<ConsensusData>('consensus.json')
  const { data: gurusData } = useJson<GurusData>('gurus.json')

  const stock = data?.stocks.find((s) => s.ticker === ticker)
  const changes = useMemo(() => {
    if (!ticker || !gurusData) return []
    return gurusData.gurus.flatMap((g) =>
      g.changes.filter((c) => c.ticker === ticker).map((c) => ({ ...c, guruName: g.name, guruId: g.id })),
    ).sort((a, b) => Math.abs(b.valueDelta) - Math.abs(a.valueDelta))
  }, [ticker, gurusData])

  if (loading) return <Skeleton className="h-96" />
  if (!stock) {
    return (
      <Card className="p-12 text-center">
        <p className="text-lg font-medium">未找到股票 {ticker}</p>
        <p className="mt-2 text-sm text-muted-foreground">该股票可能仅被一位大师持有，未进入共识榜单。</p>
        <Link to="/stocks" className="mt-5 inline-block"><Button variant="outline"><ArrowLeft className="h-4 w-4" />返回股票库</Button></Link>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Link to="/stocks" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"><ArrowLeft className="h-3.5 w-3.5" />返回股票库</Link>

      <section className="reveal rounded-2xl border bg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl border bg-gradient-to-br from-primary/20 to-transparent text-base font-bold text-primary">{stock.ticker.slice(0, 4)}</div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">{stock.ticker}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{stock.name} · {stock.sector}</p>
            </div>
          </div>
          <Badge variant="default">{stock.holders} 位大师持有</Badge>
        </div>
        <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="持有大师" value={stock.holders} icon={<Users className="h-4 w-4" />} />
          <Stat label="平均仓位" value={`${stock.avgWeight.toFixed(2)}%`} icon={<Target className="h-4 w-4" />} />
          <Stat label="大师总持股市值" value={formatValue(stock.totalValue)} icon={<Layers3 className="h-4 w-4" />} />
          <Stat label="共识排名" value={`#${(data?.stocks.findIndex((s) => s.ticker === ticker) ?? 0) + 1}`} icon={<Target className="h-4 w-4" />} />
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="持有该股票的大师" description="按仓位权重排序" />
          <CardContent className="space-y-2">
            {stock.gurus.map((g) => (
              <Link key={g.id} to={`/gurus/${g.id}`} className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/40">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">{g.name.slice(0, 1)}</div>
                <span className="min-w-0 flex-1 truncate text-xs font-medium group-hover:text-primary">{g.name}</span>
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, g.weight * 4)}%` }} /></div>
                <span className="w-14 text-right text-xs tabular-nums">{g.weight.toFixed(2)}%</span>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="最新调仓记录" description="来自各位大师的最新 13F 对比" />
          <CardContent className="space-y-1.5">
            {changes.length ? changes.slice(0, 10).map((c, i) => (
              <Link key={`${c.guruId}-${i}`} to={`/gurus/${c.guruId}`} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/40">
                <span className="min-w-0 flex-1 truncate text-xs"><span className="text-muted-foreground">{c.guruName}</span> · {c.type}</span>
                <Badge variant={c.type === '减持' || c.type === '清仓' ? 'down' : 'up'}>{c.changePct.toFixed(1)}%</Badge>
                <span className="w-20 text-right text-[11px] text-muted-foreground num">{formatValue(c.valueDelta, 1)}</span>
              </Link>
            )) : <p className="py-10 text-center text-xs text-muted-foreground">最新季度无调仓记录</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
