import { useEffect, useState } from 'react'

export interface Holding {
  rank: number
  ticker: string
  name: string
  issuer: string
  sector: string
  cusip: string
  shares: number
  value: number
  weight: number
  changePct: number
  changeType: '新建仓' | '增持' | '减持' | '持有'
  prevShares: number
}

export interface Change {
  ticker: string
  name: string
  type: string
  changePct: number
  shares: number
  shareDelta: number
  valueDelta: number
  sector: string
}

export interface Guru {
  id: string
  name: string
  nameEn: string
  firm: string
  cik: string
  tags: string[]
  bio: string
  strategy: string
  filingDate: string
  reportDate: string
  quarter: string
  form: string
  totalValue: number
  holdingsCount: number
  turnover: number
  holdings: Holding[]
  topHoldings: Holding[]
  changes: Change[]
  sectors: { sector: string; value: number; weight: number }[]
  history: { quarter: string; reportDate: string; value: number; count: number }[]
  source: string
  valueScale?: number
}

export interface GurusData {
  generatedAt: string
  quarter: string
  reportDate: string
  source: string
  gurus: Guru[]
}

export interface ConsensusGuru {
  id: string
  name: string
  firm: string
  tags: string[]
}

export interface ConsensusStock {
  ticker: string
  name: string
  sector: string
  holders: number
  totalValue: number
  weightSum: number
  avgWeight: number
  gurus: { id: string; name: string; weight: number }[]
}

export interface MatrixCellData {
  guruId: string
  guruName: string
  ticker: string
  name: string
  sector: string
  weight: number
  value: number
  shares: number
}

export interface ConsensusData {
  generatedAt: string
  gurus: ConsensusGuru[]
  stocks: ConsensusStock[]
  matrix: MatrixCellData[]
}

export interface StocksData {
  generatedAt: string
  stocks: ConsensusStock[]
}

export interface SectorFlowData {
  generatedAt: string
  rows: { sector: string; inflow: number; outflow: number; net: number }[]
}

export interface MetaData {
  generatedAt: string
  guruCount: number
  stockCount: number
  totalValue: number
  quarter: string
  reportDate: string
}

const cache = new Map<string, unknown>()

export function useJson<T>(file: string): { data: T | null; loading: boolean; error: string | null } {
  const [state, setState] = useState<{ data: T | null; loading: boolean; error: string | null }>({
    data: (cache.get(file) as T) ?? null,
    loading: !cache.has(file),
    error: null,
  })

  useEffect(() => {
    if (cache.has(file)) {
      setState({ data: cache.get(file) as T, loading: false, error: null })
      return
    }
    let alive = true
    const base = import.meta.env.BASE_URL || './'
    fetch(`${base}data/${file}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json() as Promise<T>
      })
      .then((json) => {
        cache.set(file, json)
        if (alive) setState({ data: json, loading: false, error: null })
      })
      .catch((err: Error) => {
        if (alive) setState({ data: null, loading: false, error: err.message })
      })
    return () => { alive = false }
  }, [file])

  return state
}

export function findGuru(gurus: Guru[] | undefined, id: string | undefined): Guru | undefined {
  if (!gurus || !id) return undefined
  return gurus.find((g) => g.id === id)
}
