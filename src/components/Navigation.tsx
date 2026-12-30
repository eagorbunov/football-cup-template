import { CalendarDays, Flame, Table2, Trophy } from 'lucide-react';
import type { Translations } from '../i18n/translations';

export type NavTab = 'live' | 'schedule' | 'groups' | 'playoffs';

interface NavigationProps {
  activeTab: NavTab;
  onChange: (tab: NavTab) => void;
  t: Translations;
  hasKnockoutStage: boolean;
  liveCount: number;
  hasAttentionGroups: boolean;
  hasAttentionPlayoffs: boolean;
}

export function DesktopNavigation({
  activeTab,
  onChange,
  t,
  hasKnockoutStage,
  liveCount,
  hasAttentionGroups,
  hasAttentionPlayoffs,
}: NavigationProps) {
  const tabs: Array<{ id: NavTab; label: string; icon: typeof Flame }> = [
    { id: 'live', label: t.nav.live, icon: Flame },
    { id: 'schedule', label: t.nav.schedule, icon: CalendarDays },
    { id: 'groups', label: t.nav.groups, icon: Table2 },
    ...(hasKnockoutStage ? [{ id: 'playoffs' as const, label: t.nav.playoffs, icon: Trophy }] : []),
  ];

  return (
    <nav aria-label="Main navigation" className="hidden border-b border-slate-200 bg-white md:block">
      <div className="mx-auto flex max-w-6xl items-center gap-1 px-6">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const showDot =
            (tab.id === 'groups' && hasAttentionGroups) ||
            (tab.id === 'playoffs' && hasAttentionPlayoffs);

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${
                active
                  ? 'border-brand-accent text-brand-primary'
                  : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-brand-primary'
              }`}
            >
              <Icon
                className={`h-4 w-4 ${active ? 'text-brand-accent' : 'text-slate-400'}`}
                aria-hidden="true"
              />
              <span>{tab.label}</span>
              {tab.id === 'live' && liveCount > 0 && (
                <span className="inline-flex items-center rounded-full bg-brand-accent px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
                  {liveCount}
                </span>
              )}
              {showDot && <span className="h-2 w-2 rounded-full bg-amber-500" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function MobileBottomNavigation({
  activeTab,
  onChange,
  t,
  hasKnockoutStage,
  liveCount,
  hasAttentionGroups,
  hasAttentionPlayoffs,
}: NavigationProps) {
  const tabs: Array<{ id: NavTab; label: string; icon: typeof Flame }> = [
    { id: 'live', label: t.nav.live, icon: Flame },
    { id: 'schedule', label: t.nav.schedule, icon: CalendarDays },
    { id: 'groups', label: t.nav.groups, icon: Table2 },
    ...(hasKnockoutStage ? [{ id: 'playoffs' as const, label: t.nav.playoffs, icon: Trophy }] : []),
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="bottom-nav-bar fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 shadow-[0_-4px_16px_rgba(11,31,58,0.08)] backdrop-blur md:hidden"
    >
      <div
        className={`mx-auto grid max-w-lg gap-1 pt-1.5 ${
          tabs.length === 3 ? 'grid-cols-3' : 'grid-cols-4'
        }`}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const showDot =
            (tab.id === 'groups' && hasAttentionGroups) ||
            (tab.id === 'playoffs' && hasAttentionPlayoffs);

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`touch-target relative flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-brand-accent-soft text-brand-accent'
                  : 'text-slate-600 hover:text-brand-primary'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" aria-hidden="true" />
                {tab.id === 'live' && liveCount > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-accent px-1 text-[10px] font-bold text-white">
                    {liveCount}
                  </span>
                )}
                {showDot && (
                  <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white" />
                )}
              </div>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
