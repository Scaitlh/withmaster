# WithMaster

投资大师 13F 持仓追踪 + **大师共识矩阵**。数据全部来自 SEC EDGAR 公开申报文件，由 GitHub Actions 自动抓取与更新。

## 功能

- **总览**：追踪规模、最新调仓信号、共识股票、板块资金流向、大师组合更新
- **投资大师**：18 位大师的持仓档案、搜索/风格筛选/排序
- **大师详情**：前十大持仓、全部持仓明细、季度调仓、行业分布、历年市值趋势、投资哲学
- **大师共识**（新增）：大师 × 股票热力矩阵，支持仓位占比 / 持仓市值 / 是否持有三种指标，点击格子查看完整头寸
- **共识持仓 / 高信心股票**：按持有大师数与平均仓位排序
- **股票库 / 股票详情**：共识股票、持有者列表、调仓记录
- **重仓买入 / 卖出**：按市值变动聚合的 13F 调仓榜
- **内部人交易信号**：基于 13F 的集体增持/卖出方向（已明确标注非 Form 4）
- **机构档案**：CIK、申报市值、原始 13F-HR 文件链接

## 技术栈

- React 18 + TypeScript + Vite 6
- Tailwind CSS v4 + shadcn/ui 语义 token 体系
- transitions.dev 动效 token（进慢出快、模糊交叉溶解、reduced-motion 降级）
- Recharts 图表 · lucide-react 图标
- 静态 JSON 数据快照，HashRouter，可直接部署到 GitHub Pages

## 本地运行

```bash
npm install
npm run dev
```

打开终端输出的本地地址即可。构建：

```bash
npm run build
npm run preview
```

## 数据自动化

```bash
python scripts/fetch_13f.py
```

脚本会：

1. 读取 `scripts/gurus_config.json` 中的大师与 CIK
2. 从 SEC `submissions` API 找到最新 13F-HR 申报
3. 下载 information table XML，聚合同一 CUSIP 的多条记录
4. 用 CUSIP 映射 + SEC 官方 ticker 表 + 名称模糊匹配识别证券
5. 与上一季度对比，计算新建仓 / 增持 / 减持 / 清仓
6. 输出 `public/data/*.json`（大师、共识矩阵、股票、板块流向、元数据）

`.github/workflows/update-data.yml` 每天自动运行一次：**抓取 → 提交 → 构建 → 发布到 Cloudflare Pages**，
全部在同一次运行里完成，不依赖跨工作流触发或 webhook。
`.github/workflows/deploy.yml` 在推送到 `main` 后同样自动构建并发布。

> 首次使用需要在仓库 **Settings → Secrets and variables → Actions** 添加两个 secret：
> - `CLOUDFLARE_API_TOKEN`：Cloudflare API Token，权限 `Account / Cloudflare Pages: Edit`
> - `CLOUDFLARE_ACCOUNT_ID`：Cloudflare 账户 ID（Dashboard 右侧栏可见）
>
> 工作流会自动创建名为 `withmaster` 的 Pages 项目，无需在 Cloudflare 侧连接 GitHub 仓库。
> 在线地址形如 `https://withmaster.pages.dev/`。

### 添加更多大师

编辑 `scripts/gurus_config.json`，增加一条记录：

```json
{
  "id": "unique-slug",
  "name": "中文名",
  "nameEn": "English Name",
  "firm": "机构中文名",
  "firmQuery": "SEC 机构名",
  "cik": "0000000000",
  "tags": ["价值型投资"],
  "bio": "简介",
  "strategy": "策略"
}
```

CIK 可以留空，然后运行 `python scripts/discover_ciks.py` 通过 SEC 全文搜索自动补全。
如果某机构以千美元为单位申报（如 Baupost），添加 `"valueScale": 1000`。

## 设计说明

UI 遵循 `ui-design-languages` skill 中的组合策略：

- **shadcn/ui** 定骨架：语义 token、1px 边框分层、muted-foreground 信息层级、圆角单源派生
- **transitions.dev** 管交互：tabs 滑动、卡片 hover、文字/数字入场、骨架屏、blur 交叉溶解
- **中国股市配色**：涨红跌绿

亮暗双主题，右上角可切换；`prefers-reduced-motion` 自动降级。

## 数据局限

- 13F 只覆盖美国上市股票与部分 ETF，**不含空头、债券、非美股和现金**
- 披露滞后最多 45 天，不代表当前实时持仓
- 同一机构可能通过多个 CIK 申报，这里按配置的单一实体抓取
- 仅供研究学习，不构成任何投资建议

## 来源

- SEC EDGAR：https://www.sec.gov/edgar/searchedgar/companysearch
- 13F 说明：https://www.sec.gov/divisions/investment/13f.shtml
