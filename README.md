# 支払・請求照合

審査員への報酬・経費と、受審組織への審査費用を、社内規程から自動で算出し、請求と突き合わせる業務モックです。

- 審査員支払は AA405「審査支払報酬基準」版30（2026.9.1）
- 組織請求は AA402「審査・登録標準料金表」版30（2025.9.1）

フルスタック基盤は **Cloudflare Void**（`void` + `@void/react`）と **Vite+** です。画面は Cloudflare Kumo、バリデーションは Valibot、分岐は ts-pattern、日付は Temporal です。計算は `src/domain/compensation.ts` と `src/domain/billing.ts`、見積と審査計画は `src/domain/documents.ts`、経路は `src/domain/route.ts` に置いています。見積書は基本計画の工数で AA402 から発行し、請求は審査計画の日程を合計した実績工数で同じ式をやり直します。定額の諾否は申請モックと同じ A／B／C です。経路表は駅すぱあとそのものではなく、50km・700km・往復割引・神谷町駅または大阪駅を起点にする、という同じ条件のモックです。

```bash
bun install
bun run prepare:void
bun run dev
bun run test
```

<http://localhost:5175>
