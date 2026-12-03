import { useSearchParams } from 'react-router-dom'
import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Home } from './pages/Home'
import { GuruDetail, Gurus } from './pages/Gurus'
import { Consensus, Conviction, Ownership } from './pages/Consensus'
import { StockDetail, Stocks } from './pages/Stocks'
import { Insider, MostBought, MostSold } from './pages/Flows'
import { Filers, Pricing } from './pages/Misc'

function StocksRoute() {
  const [params] = useSearchParams()
  return params.get('q') ? <StockDetail /> : <Stocks />
}

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/gurus" element={<Gurus />} />
        <Route path="/gurus/:id" element={<GuruDetail />} />
        <Route path="/consensus" element={<Consensus />} />
        <Route path="/ownership" element={<Ownership />} />
        <Route path="/conviction" element={<Conviction />} />
        <Route path="/stocks" element={<StocksRoute />} />
        <Route path="/insider" element={<Insider />} />
        <Route path="/most-bought" element={<MostBought />} />
        <Route path="/most-sold" element={<MostSold />} />
        <Route path="/filers" element={<Filers />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </Layout>
  )
}
