import { Badge, Banner, Button, Input, InputArea } from '@cloudflare/kumo'
import {
  Airplane,
  ArrowCounterClockwise,
  CheckCircle,
  FileText,
  PaperPlaneTilt,
} from '@phosphor-icons/react'
import { action, Form, Link, useForm } from '@void/react'
import { useState } from 'react'
import { routeUrl } from 'void/routes'

import {
  CopyButton,
  DiffValue,
  Findings,
  Meta,
  Panel,
  PaymentWorkflowBadge,
  Timeline,
  VerdictBadge,
} from '@/components/ui'
import { formatDate } from '@/domain/dates'
import {
  formatYen,
  LODGING_ARRANGED_LABEL,
  LODGING_TIMING_LABEL,
  MODE_LABEL,
} from '@/domain/format'
import type { Props } from './[paymentId].server'

export default function PaymentPage({ payment, plan, quote, events }: Props) {
  const [busy, setBusy] = useState(false)

  const returnForm = useForm(
    '/payments/[paymentId]?returnClaim',
    {
      actor: '管理部門',
      note: payment?.returnNote ?? payment?.returnDraft ?? '',
    },
    {
      params: { paymentId: payment?.id ?? '' },
      preserveScroll: true,
    },
  )

  const flightForm = useForm(
    '/payments/[paymentId]?approveShortFlight',
    {
      actor: '計画部門',
      reason: '移動時間・費用面から合理的とセンター事前了承済',
    },
    {
      params: { paymentId: payment?.id ?? '' },
      preserveScroll: true,
    },
  )

  if (!payment) return <p>支払案件が見つかりません。</p>

  const runAction = async (task: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await task()
    } finally {
      setBusy(false)
    }
  }

  const rows = [
    [
      '報酬・手当',
      payment.expectedCompensationYen,
      payment.claimedCompensationYen,
    ],
    ['交通費', payment.travelExpectedYen, payment.travelClaimedYen],
    ['宿泊費', payment.lodgingPayableYen, payment.lodgingClaimedYen],
    ['昼食', 0, payment.lunchYen],
  ] as const

  const expectedSubtotal =
    payment.expectedCompensationYen +
    payment.travelExpectedYen +
    payment.lodgingPayableYen

  return (
    <div className="space-y-5">
      <Link href="/" className="text-sm text-kumo-brand">
        ← 照合ボードへ
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-kumo-subtle">
            {payment.code} · 受領 {formatDate(payment.receivedOn)}
          </p>
          <h1 className="mt-1 text-2xl font-semibold">{payment.title}</h1>
          <p className="mt-1 text-sm text-kumo-subtle">{payment.subtitle}</p>
          <Meta items={payment.meta} />
          <div className="mt-3 flex flex-wrap gap-4 text-sm">
            {plan ? (
              <Link
                href={routeUrl('/plans/[planId]', {
                  params: { planId: plan.id },
                })}
                className="text-kumo-brand"
              >
                審査計画 {plan.code}
              </Link>
            ) : null}
            {quote ? (
              <Link
                href={routeUrl('/quotes/[quoteId]', {
                  params: { quoteId: quote.id },
                })}
                className="text-kumo-brand"
              >
                見積 {quote.code}
              </Link>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <VerdictBadge verdict={payment.verdict} />
          <PaymentWorkflowBadge status={payment.workflow} />
        </div>
      </div>

      {payment.workflow === 'approved' ? (
        <Banner
          variant="default"
          description={`承認済みです。振込予定額 ${formatYen(payment.netYen)}${payment.dueOn ? `・支払期日 ${formatDate(payment.dueOn)}` : ''}（${payment.entity === 'individual' ? '個人：承認から1ヶ月以内' : '法人：承認月の翌月25日翌営業日'}）。`}
        />
      ) : null}

      {payment.workflow === 'returned' ? (
        <Banner
          variant="alert"
          description="審査員へ差戻し済みです。審査員から訂正請求が届いたら、右側の「訂正再提出を反映して再照合」で再チェックできます。"
        />
      ) : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.8fr)]">
        <div className="space-y-5">
          <Panel title="突合（規程額 vs 提出請求）">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-kumo-subtle">
                    <th className="py-2 pr-3 font-medium">項目</th>
                    <th className="py-2 pr-3 text-right font-medium">規程額</th>
                    <th className="py-2 pr-3 text-right font-medium">請求額</th>
                    <th className="py-2 text-right font-medium">差額</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([label, expected, claimed]) => {
                    const diff = claimed - expected
                    return (
                      <tr
                        key={label}
                        className={
                          diff !== 0
                            ? 'border-t border-kumo-line bg-red-50/40 dark:bg-red-950/15'
                            : 'border-t border-kumo-line'
                        }
                      >
                        <td className="py-2.5 pr-3 font-medium">{label}</td>
                        <td className="py-2.5 pr-3 text-right tabular-nums">
                          {formatYen(expected)}
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums">
                          {formatYen(claimed)}
                        </td>
                        <td className="py-2.5 text-right">
                          <DiffValue amount={diff} />
                        </td>
                      </tr>
                    )
                  })}
                  <tr className="border-t-2 border-kumo-line font-semibold">
                    <td className="py-2.5 pr-3">小計（税抜）</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {formatYen(expectedSubtotal)}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {formatYen(payment.claimedTotalYen)}
                    </td>
                    <td className="py-2.5 text-right">
                      <DiffValue
                        amount={payment.claimedTotalYen - expectedSubtotal}
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-4 rounded-md border border-kumo-line bg-kumo-elevated/40 p-3">
              <p className="text-xs font-medium text-kumo-subtle">
                振込額の算出（AA405 3.1(4) / 別紙(12)）
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <Amount
                  label={`${payment.adjustmentLabel}（${Math.round(payment.adjustmentRate * 100)}%）`}
                  value={payment.adjustmentYen}
                  prefix="+"
                />
                <Amount
                  label={
                    payment.entity === 'individual'
                      ? '源泉徴収（10.21%）'
                      : '源泉徴収（法人対象外）'
                  }
                  value={payment.withholdingYen}
                  prefix={payment.withholdingYen > 0 ? '−' : ''}
                />
                <Amount
                  label="採用旅費・宿泊"
                  value={payment.travelPayableYen + payment.lodgingPayableYen}
                  prefix="+"
                />
                <Amount label="振込提案額" value={payment.netYen} emphasize />
              </div>
              <p className="mt-2 text-xs text-kumo-subtle">
                支払期日：
                <span className="font-medium text-kumo-default">
                  {payment.dueOn
                    ? formatDate(payment.dueOn)
                    : payment.payableNow
                      ? '承認後に確定（個人：1ヶ月以内 / 法人：翌月25日翌営業日）'
                      : '差戻し・承認待ち解消まで支払保留'}
                </span>
              </p>
            </div>
          </Panel>

          <Panel title="報酬・手当の内訳">
            {payment.lines.length === 0 ? (
              <p className="text-sm text-kumo-subtle">
                報酬の対象がありません（オブザーバー・ウィットネスは旅費実費のみ）。
              </p>
            ) : (
              <ul className="divide-y divide-kumo-line">
                {payment.lines.map((item) => (
                  <li
                    key={item.code}
                    className="flex items-start justify-between gap-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium">{item.label}</p>
                      <p className="mt-0.5 text-xs text-kumo-subtle">
                        {item.clause} · {item.note}
                      </p>
                    </div>
                    <p className="text-sm font-medium tabular-nums">
                      {formatYen(item.amount)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {payment.route ? (
            <Panel
              title="交通費・経路照合"
              action={
                payment.departureTime && payment.auditStart ? (
                  <Badge
                    variant={payment.stayRuleAllowed ? 'info' : 'secondary'}
                  >
                    開始 {payment.auditStart} → 逆算出発 {payment.departureTime}
                    （
                    {payment.stayRuleAllowed
                      ? '6:30前・宿泊可'
                      : '6:30以降・宿泊不要'}
                    ）
                  </Badge>
                ) : null
              }
            >
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-md border border-kumo-line p-3">
                  <p className="text-xs font-semibold text-kumo-subtle">
                    規程上の合理的経路（駅すぱあと条件）
                  </p>
                  {payment.route.legs.length === 0 ? (
                    <p className="mt-2 text-sm">
                      自宅最寄りと組織最寄りが同じ駅です（0円）。
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-sm">
                      {payment.route.legs.map((leg) => (
                        <li
                          key={`${leg.fromId}-${leg.toId}-${leg.mode}`}
                          className="tabular-nums"
                        >
                          {leg.fromName} → {leg.toName} · {MODE_LABEL[leg.mode]}{' '}
                          · {leg.km}km · {leg.minutes}分 · {formatYen(leg.fare)}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-2.5 text-xs leading-5 text-kumo-subtle">
                    片道 {payment.route.oneWayMinutes} 分 /{' '}
                    {payment.route.oneWayKm}km。往復{' '}
                    {formatYen(payment.route.roundTripFare)}
                    {payment.route.roundTripDiscount ? '（往復割引適用）' : ''}
                    。
                  </p>
                </div>

                <div className="rounded-md border border-kumo-line p-3">
                  <p className="text-xs font-semibold text-kumo-subtle">
                    審査員から請求された経路
                  </p>
                  {payment.legs.length === 0 ? (
                    <p className="mt-2 text-sm text-kumo-subtle">
                      交通費の請求はありません。
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-2 text-sm">
                      {payment.legs.map((leg) => (
                        <li
                          key={`${leg.from}-${leg.to}-${leg.mode}`}
                          className="space-y-1"
                        >
                          <p className="tabular-nums">
                            {leg.from} → {leg.to} · {MODE_LABEL[leg.mode]} ·{' '}
                            {leg.km}km ·{' '}
                            <span className="font-medium">
                              {formatYen(leg.fareYen)}
                            </span>
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {leg.seat === 'green' ? (
                              <Badge variant="error">グリーン車</Badge>
                            ) : null}
                            {leg.seat === 'j_class' ? (
                              <Badge variant="info">Jクラス</Badge>
                            ) : null}
                            <Badge
                              variant={leg.receipt ? 'success' : 'secondary'}
                            >
                              {leg.receipt ? '領収書あり' : '領収書なし'}
                            </Badge>
                            {leg.approved ? (
                              <Badge variant="info">事前了承済</Badge>
                            ) : null}
                            {leg.pointsYen > 0 ? (
                              <Badge variant="warning">
                                ポイント {formatYen(leg.pointsYen)}
                              </Badge>
                            ) : null}
                          </div>
                          {leg.reason ? (
                            <p className="text-xs text-kumo-subtle">
                              理由：{leg.reason}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </Panel>
          ) : null}

          {payment.nights.length > 0 ? (
            <Panel title="宿泊明細（AA405 5.2）">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-kumo-subtle">
                      <th className="py-2 pr-3 font-medium">宿泊日</th>
                      <th className="py-2 pr-3 font-medium">区分・手配</th>
                      <th className="py-2 pr-3 font-medium">領収書</th>
                      <th className="py-2 pr-3 text-right font-medium">
                        請求額
                      </th>
                      <th className="py-2 text-right font-medium">控除</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payment.nights.map((night) => (
                      <tr
                        key={`${night.date}-${night.timing}`}
                        className="border-t border-kumo-line"
                      >
                        <td className="py-2 pr-3 tabular-nums">{night.date}</td>
                        <td className="py-2 pr-3">
                          {LODGING_TIMING_LABEL[night.timing]} ·{' '}
                          {LODGING_ARRANGED_LABEL[night.arrangedBy]}
                        </td>
                        <td className="py-2 pr-3">
                          <Badge variant={night.receipt ? 'success' : 'error'}>
                            {night.receipt ? '添付済' : '未添付'}
                          </Badge>
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums">
                          {formatYen(night.amountYen)}
                        </td>
                        <td className="py-2 text-right tabular-nums text-kumo-subtle">
                          {night.pointsYen + night.breakfastYen > 0
                            ? formatYen(night.pointsYen + night.breakfastYen)
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          ) : null}
        </div>

        <div className="space-y-5">
          <Panel title="オペレーション">
            <div className="space-y-4">
              <div className="rounded-md bg-kumo-tint px-3 py-2.5 text-sm">
                <p className="text-xs text-kumo-subtle">次のアクション</p>
                <p className="mt-0.5 font-semibold text-kumo-brand">
                  {payment.nextAction}
                </p>
              </div>

              {payment.verdict === 'hold' &&
              payment.reportSubmitted === false ? (
                <div className="space-y-2 rounded-md border border-kumo-line p-3">
                  <p className="text-sm font-medium">
                    審査報告書類の提出確認（AA405 3.1(3)）
                  </p>
                  <p className="text-xs leading-5 text-kumo-subtle">
                    リーダーの請求承認には、審査報告書類の提出完了確認が必要です。提出を確認できたら完了にしてください。
                  </p>
                  <Button
                    disabled={busy}
                    icon={<FileText size={16} />}
                    onClick={() =>
                      void runAction(() =>
                        action('/payments/[paymentId]?confirmReport', {
                          params: { paymentId: payment.id },
                          data: { actor: '管理部門' },
                          preserveScroll: true,
                        }),
                      )
                    }
                  >
                    審査報告書類の提出を確認済みにする
                  </Button>
                </div>
              ) : null}

              {payment.hasUnapprovedShortFlight ? (
                <Form
                  form={flightForm}
                  className="space-y-3 rounded-md border border-kumo-line p-3"
                >
                  <p className="text-sm font-medium">
                    700km 未満航空機の事前了承を反映（AA405 5.1(2)）
                  </p>
                  <p className="text-xs leading-5 text-kumo-subtle">
                    センターへ事前に了承を得ていた場合、理由を記録して再照合できます。
                  </p>
                  <Input
                    label="承認者"
                    value={flightForm.data.actor}
                    onChange={(event) =>
                      flightForm.setData('actor', event.target.value)
                    }
                  />
                  <Input
                    label="合理的判断・事前了承の理由"
                    value={flightForm.data.reason}
                    onChange={(event) =>
                      flightForm.setData('reason', event.target.value)
                    }
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    disabled={flightForm.pending}
                    icon={<Airplane size={16} />}
                  >
                    事前了承を記録して再照合
                  </Button>
                </Form>
              ) : null}

              {payment.payableNow && payment.workflow !== 'approved' ? (
                <div className="space-y-2">
                  <Button
                    className="w-full"
                    disabled={busy}
                    icon={<CheckCircle size={16} />}
                    onClick={() =>
                      void runAction(() =>
                        action('/payments/[paymentId]?approve', {
                          params: { paymentId: payment.id },
                          data: { actor: '管理部門' },
                          preserveScroll: true,
                        }),
                      )
                    }
                  >
                    {formatYen(payment.netYen)} で承認して支払確定
                  </Button>
                  <p className="text-xs text-kumo-subtle">
                    承認すると支払期日が確定し、承認済支払 CSV に出力されます。
                  </p>
                </div>
              ) : null}

              {payment.verdict === 'reject' ? (
                <div className="space-y-3 rounded-md border border-kumo-line p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium">
                      審査員への差戻し通知文面
                    </p>
                    <CopyButton
                      text={returnForm.data.note}
                      label="文面コピー"
                    />
                  </div>
                  <Form form={returnForm} className="space-y-3">
                    <Input
                      label="担当者"
                      value={returnForm.data.actor}
                      onChange={(event) =>
                        returnForm.setData('actor', event.target.value)
                      }
                    />
                    <InputArea
                      label="差戻しコメント（条項つき自動生成）"
                      rows={6}
                      value={returnForm.data.note}
                      onChange={(event) =>
                        returnForm.setData('note', event.target.value)
                      }
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="submit"
                        variant="destructive"
                        disabled={returnForm.pending}
                        icon={<PaperPlaneTilt size={16} />}
                      >
                        審査員へ差し戻す
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        icon={<ArrowCounterClockwise size={16} />}
                        onClick={() =>
                          void runAction(() =>
                            action('/payments/[paymentId]?acceptCorrected', {
                              params: { paymentId: payment.id },
                              data: { actor: '管理部門' },
                              preserveScroll: true,
                            }),
                          )
                        }
                      >
                        訂正再提出を反映して再照合
                      </Button>
                    </div>
                  </Form>
                </div>
              ) : null}
            </div>
          </Panel>

          <Panel title={`自動照合の指摘（${payment.findings.length}件）`}>
            <Findings findings={payment.findings} />
          </Panel>

          <Panel title="操作履歴">
            <Timeline events={events} />
          </Panel>
        </div>
      </div>
    </div>
  )
}

function Amount({
  label,
  value,
  prefix = '',
  emphasize = false,
}: {
  label: string
  value: number
  prefix?: string
  emphasize?: boolean
}) {
  return (
    <div
      className={
        emphasize
          ? 'rounded-md bg-kumo-brand/10 px-3 py-2 ring-1 ring-kumo-brand/30'
          : 'rounded-md bg-kumo-tint px-3 py-2'
      }
    >
      <p className="text-xs text-kumo-subtle">{label}</p>
      <p
        className={
          emphasize
            ? 'mt-1 text-base font-semibold tabular-nums text-kumo-brand'
            : 'mt-1 text-sm font-semibold tabular-nums'
        }
      >
        {prefix}
        {formatYen(value)}
      </p>
    </div>
  )
}
