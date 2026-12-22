import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Empty, Loaded } from '@/components/ui/feedback'
import { Select } from '@/components/ui/fields'
import { Card, Page, Section, Stat, Stats } from '@/components/ui/Page'
import { load } from '@/lib/data'
import { formatCount, formatDate, formatDateTime, formatUsd } from '@/lib/format'
import { db } from '@/lib/supabase'

type Usage = {
  by_day: { day: string; requests: number; cost: number; failed: number }[]
  by_model: {
    model: string
    purpose: string
    requests: number
    input_tokens: number
    output_tokens: number
    cost: number
    latency_ms: number | null
    failed: number
  }[]
  failures: { created_at: string; purpose: string; model: string; error_code: string | null }[]
}

function Table({
  label,
  headings,
  rows,
}: {
  label: string
  headings: string[]
  rows: (string | number)[][]
}) {
  return (
    <div
      className="overflow-x-auto rounded-xl border border-line bg-white"
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      <table className="w-full min-w-150 text-left">
        <thead className="border-b border-line text-sm text-slate">
          <tr>
            {headings.map((heading) => (
              <th key={heading} scope="col" className="px-4 py-3 font-semibold">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line tabular-nums">
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, n) => (
                <td key={n} className="px-4 py-3">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function UsagePage() {
  const [days, setDays] = useState('30')
  const usage = useQuery({
    queryKey: ['usage', days],
    queryFn: () => load<Usage>(db().rpc('admin_ai_report', { p_days: Number(days) })),
  })
  return (
    <Page
      title="AI usage"
      intro="Costs are calculated from recorded tokens and the prices in AI settings. The provider’s invoice is the final figure."
    >
      <Select
        label="Period"
        className="max-w-xs"
        value={days}
        onChange={(event) => setDays(event.target.value)}
        options={[
          ['7', 'Last 7 days'],
          ['30', 'Last 30 days'],
          ['90', 'Last 90 days'],
        ]}
      />
      <Loaded query={usage}>
        {(data) => {
          const sum = (key: 'requests' | 'cost' | 'failed') =>
            data.by_day.reduce((total, day) => total + day[key], 0)
          if (!sum('requests')) return <Empty title="No AI requests in this period" />
          return (
            <>
              <Stats>
                <Stat label="Requests" value={formatCount(sum('requests'))} />
                <Stat label="Failed" value={formatCount(sum('failed'))} />
                <Stat label="Calculated cost" value={formatUsd(sum('cost'))} />
                <Stat label="Per request" value={formatUsd(sum('cost') / sum('requests'))} />
              </Stats>
              <Section title="Requests per day">
                <Card>
                  <p className="sr-only">
                    {data.by_day.map((d) => `${formatDate(d.day)}: ${d.requests}`).join(', ')}
                  </p>
                  <div className="h-64" aria-hidden="true">
                    <ResponsiveContainer>
                      <BarChart
                        accessibilityLayer={false}
                        data={data.by_day.map((d) => ({ ...d, day: formatDate(d.day) }))}
                        margin={{ top: 8, right: 8, bottom: 0, left: -18 }}
                      >
                        <CartesianGrid stroke="var(--color-line)" vertical={false} />
                        <XAxis
                          dataKey="day"
                          tick={{ fill: 'var(--color-slate)', fontSize: 13 }}
                          tickLine={false}
                          minTickGap={36}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fill: 'var(--color-slate)', fontSize: 13 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip formatter={(value) => [value, 'Requests']} />
                        <Bar
                          dataKey="requests"
                          fill="var(--color-teal)"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={36}
                          isAnimationActive={false}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </Section>
              <Section title="By model and purpose">
                <Table
                  label="Usage by model and purpose"
                  headings={[
                    'Model',
                    'Purpose',
                    'Requests',
                    'Failed',
                    'Input tokens',
                    'Output tokens',
                    'Average time',
                    'Cost',
                  ]}
                  rows={data.by_model.map((m) => [
                    m.model,
                    m.purpose,
                    formatCount(m.requests),
                    formatCount(m.failed),
                    formatCount(m.input_tokens),
                    formatCount(m.output_tokens),
                    m.latency_ms === null ? 'Unknown' : `${(m.latency_ms / 1000).toFixed(1)} s`,
                    formatUsd(m.cost),
                  ])}
                />
              </Section>
              {data.failures.length > 0 && (
                <Section title="Latest failures">
                  <Table
                    label="Latest failures"
                    headings={['Time', 'Purpose', 'Model', 'Reason']}
                    rows={data.failures.map((f) => [
                      formatDateTime(f.created_at),
                      f.purpose,
                      f.model,
                      f.error_code ?? 'Unknown',
                    ])}
                  />
                </Section>
              )}
            </>
          )
        }}
      </Loaded>
    </Page>
  )
}
