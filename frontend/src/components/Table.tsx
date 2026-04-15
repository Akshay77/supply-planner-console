import type { ReactNode } from 'react'

export function Table(props: { headers: string[]; children: ReactNode }) {
  return (
    <div className="overflow-auto rounded-xl border border-slate-200/80 bg-white shadow-sm ring-1 ring-slate-900/5">
      <table className="min-w-full text-sm">
        <thead className="sticky top-0 z-10 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-600">
          <tr>
            {props.headers.map((h) => (
              <th key={h} className="whitespace-nowrap border-b border-slate-200 px-3 py-2">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 [&_tr:hover]:bg-slate-50/70">{props.children}</tbody>
      </table>
    </div>
  )
}

export function Td(props: { children: ReactNode; className?: string }) {
  return <td className={['px-3 py-2.5 align-top', props.className ?? ''].join(' ')}>{props.children}</td>
}

