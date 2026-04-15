import type { ReactNode } from 'react'

export function Card(props: { title?: string; children: ReactNode; className?: string }) {
  return (
    <div
      className={[
        'rounded-xl border border-slate-200/80 bg-white shadow-sm ring-1 ring-slate-900/5',
        props.className ?? '',
      ].join(' ')}
    >
      {props.title ? (
        <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">{props.title}</div>
      ) : null}
      <div className="p-4">{props.children}</div>
    </div>
  )
}

export function KpiCard(props: { label: string; value: number | string; sub?: string }) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{props.label}</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{props.value}</div>
      {props.sub ? <div className="mt-1 text-xs text-slate-500">{props.sub}</div> : null}
    </div>
  )
}

