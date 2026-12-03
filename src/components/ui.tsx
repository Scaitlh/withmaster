import { type ReactNode, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Moon, Search, Sun } from 'lucide-react'
import { cn } from '../lib/utils'

/* ── Button ─────────────────────────────────────────────────── */
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'secondary' | 'outline' | 'ghost' | 'link'
  size?: 'sm' | 'md' | 'lg' | 'icon'
}
export function Button({ className, variant = 'default', size = 'md', ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap',
        'transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        'disabled:pointer-events-none disabled:opacity-50',
        {
          default: 'bg-primary text-primary-foreground hover:bg-primary/90',
          secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
          outline: 'border bg-background hover:bg-accent hover:text-accent-foreground',
          ghost: 'hover:bg-accent hover:text-accent-foreground',
          link: 'text-primary underline-offset-4 hover:underline',
        }[variant],
        {
          sm: 'h-8 rounded-md px-3 text-xs',
          md: 'h-9 rounded-md px-4 text-sm',
          lg: 'h-11 rounded-lg px-6 text-sm',
          icon: 'h-9 w-9 rounded-md',
        }[size],
        className,
      )}
      {...props}
    />
  )
}

/* ── Badge ──────────────────────────────────────────────────── */
export function Badge({ children, variant = 'secondary', className }: {
  children: ReactNode
  variant?: 'default' | 'secondary' | 'outline' | 'up' | 'down'
  className?: string
}) {
  return (
    <span className={cn(
      'inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium leading-5 whitespace-nowrap',
      {
        default: 'bg-primary text-primary-foreground',
        secondary: 'bg-secondary text-secondary-foreground',
        outline: 'border text-muted-foreground',
        up: 'bg-up/10 text-up',
        down: 'bg-down/10 text-down',
      }[variant],
      className,
    )}>
      {children}
    </span>
  )
}

/* ── Card ───────────────────────────────────────────────────── */
export function Card({ children, className, interactive }: { children: ReactNode; className?: string; interactive?: boolean }) {
  return <div className={cn('rounded-xl border bg-card text-card-foreground', interactive && 'card-interactive', className)}>{children}</div>
}
export function CardHeader({ title, description, action, className }: { title: ReactNode; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-3 px-5 pt-5 pb-3', className)}>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
        {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  )
}
export function CardContent({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('px-5 pb-5', className)}>{children}</div>
}

/* ── Tabs ───────────────────────────────────────────────────── */
export function Tabs({ items, value, onChange, className }: {
  items: { value: string; label: string; count?: number }[]
  value: string
  onChange: (v: string) => void
  className?: string
}) {
  return (
    <div className={cn('inline-flex items-center gap-1 rounded-lg border bg-muted/60 p-1', className)}>
      {items.map((item) => (
        <button
          key={item.value}
          onClick={() => onChange(item.value)}
          className={cn(
            'relative rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap',
            'transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
            value === item.value
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {item.label}
          {item.count !== undefined && <span className="ml-1.5 text-[10px] opacity-60">{item.count}</span>}
        </button>
      ))}
    </div>
  )
}

/* ── Search ─────────────────────────────────────────────────── */
export function SearchInput({ value, onChange, placeholder = '搜索…', className }: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  className?: string
}) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20"
      />
    </div>
  )
}

export function Select({ value, onChange, options, className }: {
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
  className?: string
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn('h-9 rounded-md border bg-background px-3 text-xs outline-none transition-colors focus:border-ring focus:ring-2 focus:ring-ring/20', className)}
    >
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

/* ── Table ──────────────────────────────────────────────────── */
export interface Column<T> {
  key: string
  header: string
  render: (row: T, index: number) => ReactNode
  align?: 'left' | 'right' | 'center'
  sortValue?: (row: T) => number | string
  className?: string
  headerClassName?: string
}

export function DataTable<T>({
  columns, rows, defaultSortKey, defaultDesc = true, pageSize = 12, empty = '暂无数据', rowKey,
}: {
  columns: Column<T>[]
  rows: T[]
  defaultSortKey?: string
  defaultDesc?: boolean
  pageSize?: number
  empty?: string
  rowKey?: (row: T, i: number) => string
}) {
  const [sortKey, setSortKey] = useState(defaultSortKey ?? '')
  const [desc, setDesc] = useState(defaultDesc)
  const [page, setPage] = useState(0)

  const sorted = useMemo(() => {
    if (!sortKey) return rows
    const col = columns.find((c) => c.key === sortKey)
    if (!col?.sortValue) return rows
    return [...rows].sort((a, b) => {
      const av = col.sortValue!(a)
      const bv = col.sortValue!(b)
      const cmp = typeof av === 'number' && typeof bv === 'number'
        ? av - bv
        : String(av).localeCompare(String(bv), 'zh-CN')
      return desc ? -cmp : cmp
    })
  }, [rows, sortKey, desc, columns])

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize))
  const current = Math.min(page, pageCount - 1)
  const visible = sorted.slice(current * pageSize, (current + 1) * pageSize)

  function toggleSort(key: string) {
    if (sortKey === key) setDesc((d) => !d)
    else { setSortKey(key); setDesc(true) }
    setPage(0)
  }

  if (!rows.length) {
    return <div className="rounded-lg border border-dashed py-14 text-center text-sm text-muted-foreground">{empty}</div>
  }

  return (
    <div>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40">
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => col.sortValue && toggleSort(col.key)}
                  className={cn(
                    'h-10 px-3 text-[11px] font-medium text-muted-foreground whitespace-nowrap',
                    col.sortValue && 'cursor-pointer select-none hover:text-foreground',
                    col.align === 'right' && 'text-right',
                    col.align === 'center' && 'text-center',
                    !col.align && 'text-left',
                    col.headerClassName,
                  )}
                >
                  <span className="inline-flex items-center gap-1">
                    {col.header}
                    {sortKey === col.key && (desc ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((row, i) => (
              <tr key={rowKey ? rowKey(row, i) : i} className="border-b last:border-0 transition-colors hover:bg-muted/40">
                {columns.map((col) => (
                  <td key={col.key} className={cn(
                    'px-3 py-2.5 whitespace-nowrap',
                    col.align === 'right' && 'text-right',
                    col.align === 'center' && 'text-center',
                    col.className,
                  )}>
                    {col.render(row, current * pageSize + i)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pageCount > 1 && (
        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>第 {current + 1} / {pageCount} 页 · 共 {sorted.length} 条</span>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="icon" className="h-7 w-7" disabled={current === 0} onClick={() => setPage(current - 1)}>
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button variant="outline" size="icon" className="h-7 w-7" disabled={current >= pageCount - 1} onClick={() => setPage(current + 1)}>
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Misc ───────────────────────────────────────────────────── */
export function Stat({ label, value, hint, icon }: { label: string; value: ReactNode; hint?: string; icon?: ReactNode }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        {icon}
      </div>
      <div className="pop-in mt-2 text-2xl font-semibold tracking-tight num">{value}</div>
      {hint && <div className="mt-1 text-[11px] text-muted-foreground">{hint}</div>}
    </Card>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-md', className)} />
}

export function PageHeader({ eyebrow, title, description, action }: {
  eyebrow?: string
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="reveal mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-primary">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function ThemeToggle({ dark, onToggle }: { dark: boolean; onToggle: () => void }) {
  return (
    <Button variant="ghost" size="icon" onClick={onToggle} aria-label="切换主题">
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  )
}
