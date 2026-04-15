import type { RiskStatus } from '../api/types'

const styles: Record<RiskStatus, string> = {
  Healthy: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  Watch: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  'Order Now': 'bg-orange-50 text-orange-800 ring-orange-600/20',
  Expedite: 'bg-rose-50 text-rose-800 ring-rose-600/20',
  'Missing Inputs': 'bg-slate-100 text-slate-700 ring-slate-400/30',
}

export function RiskBadge(props: { status: RiskStatus }) {
  return (
    <span
      className={[
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset',
        styles[props.status],
      ].join(' ')}
    >
      {props.status}
    </span>
  )
}

