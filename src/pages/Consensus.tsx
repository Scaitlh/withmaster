import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3, Info, Layers3, Sparkles, Target } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge, Card, CardContent, CardHeader, Column, DataTable, PageHeader, SearchInput, Select, Skeleton } from '../components/ui'
import { ConsensusMatrix } from '../components/ConsensusMatrix'
import { useJson, type ConsensusData, type ConsensusStock } from '../lib/data'
import { formatValue, relativeTime } from '../lib/format'

export function Consensus() {
  const { data, loading } = useJson<ConsensusData>('consensus.json')

  if (loading || !data) return <Skeleton className="h-[700px]" />

  const sectorStats = useMemo(() => {
    const map = new Map<string, number>()
    data.stocks.forEach((s) => map.set(s.sector, (map.get(s.sector) ?? 0) + 1))
    return Array.from(map, ([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 8)
  }, [data])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master Consensus"
        title="大师共识"
        description="把多位顶尖投资大师的最新 13F 持仓放在同一张图上。重叠越深，说明越多聪明钱在同一个方向上押注。"
        action={<Badge variant="outline"><Sparkles className="mr-1 h-3 w-3" />{data.gurus.length} 位大师 · {data.stocks.length} 只共识股</Badge>}
      />

      <Card className="border-primary/25 bg-primary/[0.03]">
        <CardContent className="flex items-start gap-3 py-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p className="text-xs leading-6 text-muted-foreground">
            <span className="font-medium text-foreground">怎么读这张图：</span>
            每一行是一位投资大师，每一列是一只被多位大师同时持有的股票。
            颜色越深代表该大师在这只股票上的仓位越重；空白表示最新季度未持有。
            点击任意色块可查看该大师的完整头寸，以及还有谁在持有同一只股票。
            数据来自 SEC EDGAR 的公开 13F-HR 申报，{relativeTime(data.generatedAt)}。
          </p>
        </CardContent>
      </Card>

      <ConsensusMatrix data={data} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="共识股票行业分布" description="被两位以上大师持有的股票按行业归类" />
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sectorStats} layout="vertical" margin={{ top: 4, right: 12, left: 12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                  <XAxis type="number" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} width={64} />
                  <Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 11 }} />
                  <Bar dataKey="count" name="股票数" fill="var(--chart-1)" radius={[0, 4, 4, 0]} maxBarSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="共识度排行榜" description="按同时持有该股票的大师数量排序" action={<Link to="/ownership" className="text-xs text-primary hover:underline">完整榜单</Link>} />
          <CardContent className="space-y-2">
            {data.stocks.slice(0, 8).map((s, i) => (
              <Link key={s.ticker} to={`/stocks?q=${encodeURIComponent(s.ticker)}`} className="flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/40">
                <span className="w-4 text-center text-xs text-muted-foreground num">{i + 1}</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-[10px] font-bold text-primary">{s.ticker.slice(0, 3)}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold">{s.ticker} <span className="font-normal text-muted-foreground">{s.name}</span></div>
                  <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(s.holders / data.gurus.length) * 100}%` }} /></div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-semibold num">{s.holders} 位</div>
                  <div className="text-[10px] text-muted-foreground num">{formatValue(s.totalValue, 1)}</div>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function ConsensusTable({ mode }: { mode: 'ownership' | 'conviction' }) {
  const { data, loading } = useJson<ConsensusData>('consensus.json')
  const [query, setQuery] = useState('')
  const [sector, setSector] = useState('all')

  const rows = useMemo(() => {
    const list = data?.stocks ?? []
    const q = query.trim().toLowerCase()
    return list.filter((s) => {
      const matchQ = !q || [s.ticker, s.name, s.sector].some((v) => v.toLowerCase().includes(q))
      const matchSector = sector === 'all' || s.sector === sector
      return matchQ && matchSector
    }).sort((a, b) => mode === 'ownership' ? b.holders - a.holders || b.totalValue - a.totalValue : b.avgWeight - a.avgWeight || b.holders - a.holders)
  }, [data, query, sector, mode])

  const sectors = useMemo(() => Array.from(new Set((data?.stocks ?? []).map((s) => s.sector))).sort(), [data])

  const columns: Column<ConsensusStock>[] = [
    {
      key: 'ticker', header: '股票', sortValue: (s) => s.ticker,
      render: (s) => (
        <Link to={`/stocks?q=${encodeURIComponent(s.ticker)}`} className="group">
          <div className="font-semibold group-hover:text-primary">{s.ticker}</div>
          <div className="text-[10px] text-muted-foreground">{s.name}</div>
        </Link>
      ),
    },
    { key: 'sector', header: '行业', render: (s) => <Badge variant="outline">{s.sector}</Badge> },
    { key: 'holders', header: '大师数量', align: 'right', sortValue: (s) => s.holders, render: (s) => <span className="font-semibold num">{s.holders} 位</span> },
    { key: 'avg', header: '平均仓位', align: 'right', sortValue: (s) => s.avgWeight, render: (s) => <span className="num">{s.avgWeight.toFixed(2)}%</span> },
    { key: 'value', header: '大师总持股', align: 'right', sortValue: (s) => s.totalValue, render: (s) => <span className="num">{formatValue(s.totalValue)}</span> },
    {
      key: 'gurus', header: '主要持有者',
      render: (s) => <div className="flex flex-wrap gap-1">{s.gurus.slice(0, 3).map((g) => <Badge key={g.id} variant="secondary">{g.name}</Badge>)}{s.gurus.length > 3 && <Badge variant="outline">+{s.gurus.length - 3}</Badge>}</div>,
    },
  ]

  const isOwnership = mode === 'ownership'
  return (
    <div>
      <PageHeader
        eyebrow={isOwnership ? 'Guru Ownership' : 'Guru Conviction'}
        title={isOwnership ? '共识持仓' : '高信心股票'}
        description={isOwnership
          ? '按同时持有该股票的大师数量排序，发现华尔街最集中的共识方向。'
          : '按大师平均仓位权重排序，找出被重仓押注、而不只是被广泛持有的标的。'}
        action={<Badge variant="outline">{rows.length} 只股票</Badge>}
      />
      <Card className="mb-5 p-4">
        <div className="flex flex-wrap gap-3">
          <SearchInput value={query} onChange={setQuery} placeholder="搜索代码、名称或行业…" className="min-w-56 flex-1" />
          <Select value={sector} onChange={setSector} options={[{ value: 'all', label: '全部行业' }, ...sectors.map((s) => ({ value: s, label: s }))]} />
        </div>
      </Card>
      {loading ? <Skeleton className="h-96" /> : (
        <DataTable
          columns={columns} rows={rows} pageSize={15}
          defaultSortKey={isOwnership ? 'holders' : 'avg'}
          rowKey={(s) => s.ticker}
          empty="没有匹配的股票"
        />
      )}
    </div>
  )
}

export function Ownership() { return <ConsensusTable mode="ownership" /> }
export function Conviction() { return <ConsensusTable mode="conviction" /> }
