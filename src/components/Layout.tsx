import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, Link, useLocation } from 'react-router-dom'
import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3, Building2, ChevronRight,
  Compass, Database, Github, LayoutDashboard, Menu, Sparkles, Target, TrendingUp,
  Users, Wallet, X,
} from 'lucide-react'
import { Button, ThemeToggle } from './ui'
import { cn } from '../lib/utils'
import { useJson, type MetaData } from '../lib/data'
import { relativeTime } from '../lib/format'

const NAV_GROUPS = [
  {
    label: '核心',
    items: [
      { to: '/', label: '总览', icon: LayoutDashboard, end: true },
      { to: '/gurus', label: '投资大师', icon: Users },
      { to: '/consensus', label: '大师共识', icon: Sparkles, highlight: true },
    ],
  },
  {
    label: '发现',
    items: [
      { to: '/ownership', label: '共识持仓', icon: Target },
      { to: '/conviction', label: '高信心股票', icon: Compass },
      { to: '/most-bought', label: '重仓买入', icon: ArrowUpRight },
      { to: '/most-sold', label: '重仓卖出', icon: ArrowDownRight },
    ],
  },
  {
    label: '数据',
    items: [
      { to: '/stocks', label: '股票库', icon: BarChart3 },
      { to: '/insider', label: '内部人交易', icon: Activity },
      { to: '/filers', label: '机构档案', icon: Building2 },
    ],
  },
  {
    label: '账户',
    items: [
      { to: '/pricing', label: '方案与定价', icon: Wallet },
    ],
  },
]

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <Link to="/" onClick={onNavigate} className="flex h-16 items-center gap-2.5 border-b px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <TrendingUp className="h-4.5 w-4.5" strokeWidth={2.2} />
        </div>
        <div className="leading-tight">
          <div className="text-[15px] font-semibold tracking-tight">WithMaster</div>
          <div className="text-[10px] text-muted-foreground">Smart Money Radar</div>
        </div>
      </Link>

      <nav className="flex-1 overflow-y-auto px-3 py-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-5">
            <p className="mb-2 px-3 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground">{group.label}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) => cn(
                    'group flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium',
                    'transition-colors duration-150 ease-out',
                    isActive
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                  <span className="flex-1">{item.label}</span>
                  {'highlight' in item && item.highlight && (
                    <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[9px] font-semibold text-primary">NEW</span>
                  )}
                  <ChevronRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-60" />
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t p-4">
        <a
          href="https://www.sec.gov/edgar/searchedgar/companysearch"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2.5 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Database className="h-3.5 w-3.5" />
          <span className="flex-1">数据源 SEC EDGAR</span>
          <ArrowUpRight className="h-3 w-3" />
        </a>
      </div>
    </div>
  )
}

export function Layout({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(() => localStorage.getItem('withmaster-theme') === 'dark')
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const { data: meta } = useJson<MetaData>('meta.json')

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('withmaster-theme', dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => {
    setMobileOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [location.pathname])

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r bg-sidebar lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-sidebar shadow-xl" style={{ animation: 'rise-in 250ms cubic-bezier(0.22,1,0.36,1) both' }}>
            <Button variant="ghost" size="icon" className="absolute right-3 top-4 z-10" onClick={() => setMobileOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Top bar */}
      <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-xl sm:px-6 lg:pl-[264px]">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)}>
          <Menu className="h-5 w-5" />
        </Button>
        <Link to="/" className="text-sm font-semibold tracking-tight lg:hidden">WithMaster</Link>
        <div className="hidden flex-1 items-center gap-2 text-xs text-muted-foreground sm:flex lg:justify-end">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-down opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-down" />
          </span>
          <span>{meta ? relativeTime(meta.generatedAt) : '正在同步数据…'}</span>
          <span className="text-border">·</span>
          <span>{meta?.quarter ?? '—'} 持仓快照</span>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle dark={dark} onToggle={() => setDark((d) => !d)} />
          <a
            href="https://github.com/Scaitlh/withmaster"
            target="_blank"
            rel="noreferrer"
          >
            <Button variant="ghost" size="icon"><Github className="h-4 w-4" /></Button>
          </a>
        </div>
      </header>

      <main className="px-4 py-7 sm:px-6 lg:pl-[264px] lg:pr-8 lg:py-9">
        <div className="mx-auto w-full max-w-[1500px]">{children}</div>
      </main>

      <footer className="border-t py-6 pl-0 text-center text-[11px] text-muted-foreground lg:pl-[240px]">
        <p>WithMaster · 数据来自 SEC EDGAR 公开 13F-HR 申报文件，仅供研究参考，不构成投资建议。</p>
        <p className="mt-1">自动更新 · GitHub Actions · {meta?.generatedAt ? new Date(meta.generatedAt).toLocaleDateString('zh-CN') : '—'}</p>
      </footer>
    </div>
  )
}
