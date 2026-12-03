import { Link } from 'react-router-dom'
import { ArrowUpRight, Building2, Check, Database, ExternalLink, Github, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react'
import { Badge, Button, Card, CardContent, CardHeader, Column, DataTable, PageHeader, Skeleton } from '../components/ui'
import { formatDate, formatValue } from '../lib/format'
import { useJson, type Guru, type GurusData } from '../lib/data'

export function Filers() {
  const { data, loading } = useJson<GurusData>('gurus.json')
  const columns: Column<Guru>[] = [
    {
      key: 'firm', header: '机构名称', sortValue: (g) => g.firm,
      render: (g) => (
        <Link to={`/gurus/${g.id}`} className="group flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary"><Building2 className="h-4 w-4" /></div>
          <div><div className="font-medium group-hover:text-primary">{g.firm}</div><div className="text-[10px] text-muted-foreground">{g.name} · {g.nameEn}</div></div>
        </Link>
      ),
    },
    { key: 'cik', header: 'SEC CIK', render: (g) => <span className="font-mono text-xs text-muted-foreground">{g.cik}</span> },
    { key: 'value', header: '申报市值', align: 'right', sortValue: (g) => g.totalValue, render: (g) => <span className="font-semibold num">{formatValue(g.totalValue)}</span> },
    { key: 'count', header: '申报条目', align: 'right', sortValue: (g) => g.holdingsCount, render: (g) => <span className="num">{g.holdingsCount.toLocaleString('zh-CN')}</span> },
    { key: 'quarter', header: '报告期', align: 'right', sortValue: (g) => g.reportDate, render: (g) => <span className="text-xs text-muted-foreground">{g.quarter}<br />{formatDate(g.filingDate)}</span> },
    {
      key: 'source', header: '原始文件',
      render: (g) => <a href={g.source} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">13F-HR <ExternalLink className="h-3 w-3" /></a>,
    },
  ]

  if (loading || !data) return <Skeleton className="h-96" />
  return (
    <div>
      <PageHeader
        eyebrow="SEC Filers"
        title="机构档案"
        description="所有被追踪的 13F 申报机构及其最新申报文件。每个数字都可回溯到 SEC EDGAR 原始披露。"
        action={<Badge variant="outline">{data.gurus.length} 个机构</Badge>}
      />
      <Card><CardContent className="pt-5"><DataTable columns={columns} rows={data.gurus} defaultSortKey="value" pageSize={15} rowKey={(g) => g.id} /></CardContent></Card>
    </div>
  )
}

const PLANS = [
  {
    name: '开源版',
    price: '¥0',
    desc: '本地部署 · 数据完全透明',
    features: ['18 位大师 13F 持仓', '大师共识矩阵图', '季度调仓对比', 'GitHub Actions 自动更新', 'SEC 原始文件可回溯'],
    action: '当前版本',
    href: 'https://github.com/Scaitlh/withmaster',
    highlighted: true,
  },
  {
    name: '扩展版',
    price: '自行接入',
    desc: '把数据源换成你自己的',
    features: ['扩展到全部 13F 申报机构', '接入 SEC Form 4 高管交易', '自建价格与因子数据', '自定义大师名单', '部署到任意静态托管'],
    action: '查看源码',
    href: 'https://github.com/Scaitlh/withmaster/tree/main/scripts',
    highlighted: false,
  },
]

export function Pricing() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Plans"
        title="方案与定价"
        description="WithMaster 是开源项目，核心功能完全免费。所有数据来自 SEC 公开披露，不设付费墙。"
      />
      <div className="grid gap-5 md:grid-cols-2">
        {PLANS.map((plan) => (
          <Card key={plan.name} className={plan.highlighted ? 'border-primary/40 bg-primary/[0.03] p-6' : 'p-6'}>
            {plan.highlighted && <Badge variant="default" className="mb-3"><Sparkles className="mr-1 h-3 w-3" />推荐</Badge>}
            <h3 className="text-lg font-semibold">{plan.name}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{plan.desc}</p>
            <div className="mt-5 text-3xl font-semibold tracking-tight num">{plan.price}</div>
            <div className="mt-6 space-y-2.5 border-t pt-5">
              {plan.features.map((f) => (
                <div key={f} className="flex items-center gap-2 text-sm">
                  <Check className="h-3.5 w-3.5 text-primary" />
                  <span className="text-muted-foreground">{f}</span>
                </div>
              ))}
            </div>
            <a href={plan.href} target="_blank" rel="noreferrer" className="mt-6 block">
              <Button className="w-full" variant={plan.highlighted ? 'default' : 'outline'}>
                <Github className="h-4 w-4" />{plan.action}
              </Button>
            </a>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          { icon: <RefreshCw className="h-4 w-4" />, title: '自动更新', desc: 'GitHub Actions 每季度自动抓取最新 13F 报告，无需手动维护。' },
          { icon: <Database className="h-4 w-4" />, title: '数据可追溯', desc: '每条持仓都来自 SEC EDGAR 公开申报，一键跳回原始 XML 文件。' },
          { icon: <ShieldCheck className="h-4 w-4" />, title: '仅供研究', desc: '13F 数据有 45 天披露延迟，且不含空头与非美股头寸，不构成投资建议。' },
        ].map((item) => (
          <Card key={item.title} className="p-5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">{item.icon}</div>
            <h4 className="mt-3 text-sm font-semibold">{item.title}</h4>
            <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{item.desc}</p>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader title="常见问题" />
        <CardContent className="space-y-4">
          {[
            { q: '13F 是什么？', a: '美国 SEC 要求管理资产超过 1 亿美元的机构按季度披露其美股多头持仓，申报文件称为 13F-HR。通常在季度结束后 45 天内提交。' },
            { q: '数据多久更新一次？', a: '抓取器每天运行一次；SEC 在季度申报季（1/4/5/7/8/11 月）会有大量新文件，其余时间数据保持不变。页面顶部显示最近同步时间。' },
            { q: '大师共识矩阵准吗？', a: '共识基于最新的 13F 申报，反映仓位权重与重叠程度。由于披露滞后，它适合观察中长期方向，不适合短线择时。' },
            { q: '能追踪更多大师吗？', a: '可以。编辑 scripts/gurus_config.json 添加机构的 CIK 与中文信息，重新运行 python scripts/fetch_13f.py 即可。' },
          ].map((item) => (
            <div key={item.q}>
              <p className="text-sm font-medium">{item.q}</p>
              <p className="mt-1 text-xs leading-6 text-muted-foreground">{item.a}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
