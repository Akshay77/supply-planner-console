import { NavLink, Outlet } from 'react-router-dom'
import { EnvironmentBanner } from './EnvironmentBanner'

function NavItem(props: { to: string; label: string }) {
  return (
    <NavLink
      to={props.to}
      className={({ isActive }) =>
        [
          'block rounded-md px-3 py-2 text-sm font-medium',
          isActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100',
        ].join(' ')
      }
    >
      {props.label}
    </NavLink>
  )
}

export function AppLayout() {
  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6">
        <aside className="w-64 shrink-0">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
            <div className="text-sm font-semibold">Supply Planner Console</div>
            <div className="mt-1 text-xs text-slate-500">SKU/location workbench</div>
            <nav className="mt-4 space-y-1">
              <NavItem to="/dashboard" label="Dashboard" />
              <NavItem to="/expedite" label="Expedite Queue" />
              <NavItem to="/supplier-export" label="Supplier Export" />
              <NavItem to="/data" label="Data" />
            </nav>
          </div>

          <div className="mt-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm ring-1 ring-slate-900/5">
            <div className="text-xs font-semibold text-slate-600">Operator notes</div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600">
              <li>Expedite means stockout before next inbound or lead time.</li>
              <li>Order Now means inventory position is below reorder point.</li>
              <li>Missing Inputs rows need master-data cleanup.</li>
            </ul>
          </div>
        </aside>

        <main className="min-w-0 flex-1 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm ring-1 ring-slate-900/5">
          <EnvironmentBanner />
          <Outlet />
        </main>
      </div>
    </div>
  )
}

