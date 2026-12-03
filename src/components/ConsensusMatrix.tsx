import { useMemo, useState } from 'react'
import { ArrowUpRight, Grid3X3, Info, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge, Button, Card, CardContent, CardHeader, Tabs } from './ui'
import { cn } from '../lib/utils'
import { formatValue } from '../lib/format'
import type { ConsensusData, MatrixCellData } from '../lib/data'

type Metric = 'weight' | 'value' | 'owned'

export function ConsensusMatrix({ data, compact = false }: { data: ConsensusData; compact?: boolean }) {
  const [metric, setMetric] = useState<Metric>('weight')
  const [hovered, setHovered] = useState<{ guru: string; ticker: string } | null>(null)
  const [selected, setSelected] = useState<MatrixCellData | null>(null)
  const [showAll, setShowAll] = useState(false)

  const gurus = useMemo(() => {
    const all = data.gurus
    return compact ? all.slice(0, 8) : (showAll ? all.slice(0, 18) : all.slice(0, 10))
  }, [data.gurus, compact, showAll])

  const stocks = useMemo(() => {
    return data.stocks.slice(0, compact ? 10 : 16)
  }, [data.stocks, compact])

  const cellMap = useMemo(() => {
    const map = new Map<string, MatrixCellData>()
    for (const cell of data.matrix) {
      map.set(`${cell.guruId}|${cell.ticker}`, cell)
    }
    return map
  }, [data.matrix])

  const maxWeight = useMemo(() => {
    let max = 1
    for (const cell of data.matrix) max = Math.max(max, cell.weight)
    return max
  }, [data.matrix])

  const maxValue = useMemo(() => {
    let max = 1
    for (const cell of data.matrix) max = Math.max(max, cell.value)
    return max
  }, [data.matrix])

  function cellStyle(cell: MatrixCellData | undefined): React.CSSProperties {
    if (!cell) return { background: 'var(--muted)' }
    if (metric === 'owned') {
      return { background: 'color-mix(in oklch, var(--primary) 78%, transparent)' }
    }
    const raw = metric === 'weight' ? cell.weight / maxWeight : cell.value / maxValue
    const intensity = Math.max(6, Math.pow(raw, 0.6) * 88)
    return { background: `color-mix(in oklch, var(--primary) ${intensity}%, var(--muted))` }
  }

  function cellLabel(cell: MatrixCellData | undefined): string {
    if (!cell) return ''
    if (metric === 'owned') return '●'
    if (metric === 'weight') return cell.weight.toFixed(1)
    return formatValue(cell.value, 1).replace('$', '')
  }

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Grid3X3 className="h-4 w-4 text-primary" />
            大师共识矩阵
            <Badge variant="outline">Heatmap</Badge>
          </span>
        }
        description={compact
          ? '颜色越深代表仓位占比越高 · 点击单元格查看详情'
          : '行是投资大师，列是共识股票。颜色深浅表示仓位权重，点击任意格子查看该大师在该股票上的完整持仓。'}
        action={compact
          ? <Link to="/consensus"><Button variant="ghost" size="sm">查看完整 <ArrowUpRight className="h-3.5 w-3.5" /></Button></Link>
          : (
            <Tabs
              value={metric}
              onChange={(v) => setMetric(v as Metric)}
              items={[
                { value: 'weight', label: '仓位占比' },
                { value: 'value', label: '持仓市值' },
                { value: 'owned', label: '是否持有' },
              ]}
            />
          )
        }
      />
      <CardContent>
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[620px]">
            <div
              className="grid gap-1"
              style={{ gridTemplateColumns: `120px repeat(${stocks.length}, minmax(48px, 1fr))` }}
            >
              <div className="sticky left-0 z-10 flex items-end bg-card pb-1 text-[10px] text-muted-foreground">
                大师 / 股票
              </div>
              {stocks.map((stock) => (
                <Link
                  key={stock.ticker}
                  to={`/stocks?q=${encodeURIComponent(stock.ticker)}`}
                  className={cn(
                    'group flex h-14 flex-col items-center justify-end gap-0.5 rounded-md pb-1 transition-colors hover:bg-accent',
                    hovered?.ticker === stock.ticker && 'bg-accent',
                  )}
                >
                  <span className="text-[10px] font-semibold tracking-tight">{stock.ticker}</span>
                  <span className="text-[9px] text-muted-foreground">{stock.holders}位</span>
                </Link>
              ))}

              {gurus.map((guru, rowIndex) => (
                <div key={guru.id} className="contents">
                  <Link
                    to={`/gurus/${guru.id}`}
                    className={cn(
                      'sticky left-0 z-10 flex items-center gap-2 rounded-md bg-card py-1 pr-2 transition-colors hover:bg-accent',
                      hovered?.guru === guru.id && 'bg-accent',
                    )}
                  >
                    <span className="w-4 text-right text-[10px] tabular-nums text-muted-foreground">{rowIndex + 1}</span>
                    <span className="truncate text-[11px] font-medium">{guru.name}</span>
                  </Link>
                  {stocks.map((stock) => {
                    const cell = cellMap.get(`${guru.id}|${stock.ticker}`)
                    const dim = hovered !== null && hovered.guru !== guru.id && hovered.ticker !== stock.ticker
                    return (
                      <button
                        key={stock.ticker}
                        onMouseEnter={() => setHovered({ guru: guru.id, ticker: stock.ticker })}
                        onMouseLeave={() => setHovered(null)}
                        onClick={() => cell && setSelected(cell)}
                        disabled={!cell}
                        title={cell ? `${guru.name} · ${stock.ticker} · 仓位 ${cell.weight}% · ${formatValue(cell.value)}` : `${guru.name} 未持有 ${stock.ticker}`}
                        className={cn(
                          'matrix-cell flex h-9 items-center justify-center rounded-[5px] text-[10px] font-medium tabular-nums',
                          cell
                            ? 'text-foreground/90'
                            : 'text-muted-foreground/25',
                          dim && 'dim',
                        )}
                        style={cellStyle(cell)}
                      >
                        {cellLabel(cell)}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-[10px] text-muted-foreground">
          <div className="flex items-center gap-2">
            <Info className="h-3 w-3" />
            <span>仓位占比（%）· 空白 = 未持有</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span>低</span>
            {[0.12, 0.28, 0.45, 0.65, 0.9].map((v) => (
              <span
                key={v}
                className="h-3 w-6 rounded-[3px] border border-border/40"
                style={{ background: `color-mix(in oklch, var(--primary) ${Math.max(6, Math.pow(v, 0.6) * 88)}%, var(--muted))` }}
              />
            ))}
            <span>高</span>
          </div>
          {!compact && (
            <button onClick={() => setShowAll((s) => !s)} className="text-primary hover:underline">
              {showAll ? '收起大师' : '展开更多大师'}
            </button>
          )}
        </div>
      </CardContent>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" />
          <div
            className="reveal relative w-full max-w-md rounded-xl border bg-card p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <Button variant="ghost" size="icon" className="absolute right-3 top-3" onClick={() => setSelected(null)}>
              <X className="h-4 w-4" />
            </Button>
            <p className="text-[11px] font-medium uppercase tracking-widest text-primary">共识矩阵详情</p>
            <h3 className="mt-1 text-xl font-semibold tracking-tight">{selected.name} · {selected.ticker}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{selected.guruName} 在最新 13F 报告中的持仓</p>
            <div className="mt-5 grid grid-cols-3 gap-2">
              <div className="rounded-lg border bg-muted/30 p-3">
                <div className="text-[10px] text-muted-foreground">仓位占比</div>
                <div className="mt-1 text-lg font-semibold num">{selected.weight.toFixed(2)}%</div>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <div className="text-[10px] text-muted-foreground">持仓市值</div>
                <div className="mt-1 text-lg font-semibold num">{formatValue(selected.value, 1)}</div>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <div className="text-[10px] text-muted-foreground">持股数</div>
                <div className="mt-1 text-lg font-semibold num">{(selected.shares / 1e6).toFixed(1)}M</div>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              <p className="text-xs font-medium">其他持有该股票的大师</p>
              {data.stocks.find((s) => s.ticker === selected.ticker)?.gurus.slice(0, 6).map((g) => (
                <div key={g.id} className="flex items-center gap-3 text-xs">
                  <span className="w-24 truncate text-muted-foreground">{g.name}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, g.weight * 4)}%` }} />
                  </div>
                  <span className="w-12 text-right tabular-nums">{g.weight.toFixed(1)}%</span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setSelected(null)}>关闭</Button>
              <Link to={`/gurus/${selected.guruId}`}>
                <Button size="sm" onClick={() => setSelected(null)}>查看大师组合</Button>
              </Link>
            </div>
          </div>
        </div>
      )}
    </Card>
  )
}
