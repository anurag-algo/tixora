import { NavLink, Outlet } from 'react-router-dom';
import { PageContainer } from '../components/layout/PageContainer';
import { ButtonLink } from '../components/ui/Button';

const ADMIN_TABS = [
  { label: 'Overview', to: '/admin', end: true, icon: 'dashboard' },
  { label: 'Events', to: '/admin/events', end: false, icon: 'event' },
  { label: 'Bookings', to: '/admin/bookings', end: false, icon: 'receipt_long' },
] as const;

export function AdminLayout() {
  return (
    <div className="bg-light-surface min-h-[calc(100vh-5rem)]">
      <div className="bg-light-surface-container-low border-b border-light-outline-variant/50 py-gutter-lg">
        <PageContainer className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div>
            <span className="font-label text-label-md text-light-primary uppercase tracking-wider">
              Tixora Operations
            </span>
            <h1 className="font-headline text-headline-lg text-light-on-surface">Admin Console</h1>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <nav aria-label="Admin sections" className="flex flex-wrap items-center gap-gutter-xs">
              {ADMIN_TABS.map((tab) => (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  end={tab.end}
                  className={({ isActive }) =>
                    isActive
                      ? 'inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md shadow-sm'
                      : 'inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant font-label text-label-md hover:bg-light-secondary-container hover:text-light-on-secondary-container transition-colors'
                  }
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                </NavLink>
              ))}
            </nav>

            <ButtonLink to="/events" variant="outline" size="sm">
              Public Catalog
            </ButtonLink>
          </div>
        </PageContainer>
      </div>

      <PageContainer className="py-gutter-xl">
        <Outlet />
      </PageContainer>
    </div>
  );
}
