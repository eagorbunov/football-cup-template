import { useEffect } from 'react';
import type { TournamentSnapshotDTO } from '../../shared/tournament-engine';
import type { Translations } from '../i18n/translations';

interface KickoffIntroSplashProps {
  visible: boolean;
  tournament: TournamentSnapshotDTO['tournament'] | null;
  t: Translations;
  onFinish: () => void;
}

export function KickoffIntroSplash({
  visible,
  tournament,
  t,
  onFinish,
}: KickoffIntroSplashProps) {
  useEffect(() => {
    if (!visible) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onFinish();
      return;
    }
    const timer = window.setTimeout(onFinish, 1900);
    return () => window.clearTimeout(timer);
  }, [visible, onFinish]);

  if (!visible || !tournament) return null;

  const logoPath = tournament.config.theme.logoPath || '/icons/club-logo.svg';
  const primary = tournament.config.theme.primaryColor;
  const accent = tournament.config.theme.accentColor;

  return (
    <div
      onClick={onFinish}
      aria-hidden="true"
      className="fixed inset-0 z-50 cursor-pointer overflow-hidden select-none"
    >
      <div className="intro-curtain-sweep absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-brand-primary-dark via-brand-primary to-brand-primary-light px-6 text-center text-white">
        <div className="intro-crest-pop relative z-10 flex flex-col items-center">
          <div className="rounded-3xl bg-white/10 p-4 shadow-2xl ring-2 ring-white/25 backdrop-blur-xs">
            <img
              src={logoPath}
              alt=""
              className="h-28 w-28 object-contain drop-shadow-[0_8px_20px_rgba(0,0,0,0.45)] sm:h-32 sm:w-32"
            />
          </div>
          <span className="mt-4 inline-flex items-center rounded-full bg-brand-accent px-3.5 py-1 text-xs font-black uppercase tracking-widest text-white shadow-md">
            {tournament.organizer} · {tournament.config.category}
          </span>
          <p className="mt-2.5 text-2xl font-black tracking-tight text-white sm:text-4xl">
            {tournament.name}
          </p>
          <p className="mt-1 text-xs font-semibold text-white/80">{t.intro.kickoffHint}</p>
        </div>
      </div>

      {/* Giant Spinning Football sweeping left -> right */}
      <div className="intro-ball-blast pointer-events-none absolute top-1/2 left-0 -mt-28 flex items-center sm:-mt-36">
        <div className="-mr-12 flex flex-col items-end gap-2.5 sm:-mr-16">
          <div className="h-3.5 w-36 rounded-full bg-gradient-to-r from-transparent via-white/80 to-white blur-[1px] sm:w-52" />
          <div
            className="h-5 w-48 rounded-full blur-[1px] sm:w-64"
            style={{
              background: `linear-gradient(to right, transparent, ${accent}, #ffffff)`,
            }}
          />
          <div className="h-3.5 w-32 rounded-full bg-gradient-to-r from-transparent via-white/75 to-white blur-[1px] sm:w-44" />
        </div>

        <div className="intro-ball-spin h-52 w-52 shrink-0 drop-shadow-[0_18px_36px_rgba(6,19,38,0.6)] sm:h-68 sm:w-68">
          <svg viewBox="0 0 200 200" className="h-full w-full" fill="none">
            <defs>
              <radialGradient id="cupBallShade" cx="35%" cy="30%" r="68%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="72%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#94A3B8" />
              </radialGradient>
            </defs>
            <circle cx="100" cy="100" r="94" fill="url(#cupBallShade)" stroke={primary} strokeWidth="6" />
            <polygon points="100,66 132,89 120,126 80,126 68,89" fill={primary} />
            <polygon points="100,6 122,22 114,42 86,42 78,22" fill={accent} />
            <polygon points="186,68 176,96 154,90 156,64 176,54" fill={primary} />
            <polygon points="154,178 130,180 124,156 146,144 164,158" fill={accent} />
            <polygon points="46,178 36,158 54,144 76,156 70,180" fill={primary} />
            <polygon points="14,68 24,54 44,64 46,90 24,96" fill={accent} />
            <path
              d="M100 66V42 M132 89L154 90 M120 126L124 156 M80 126L76 156 M68 89L46 90"
              stroke={primary}
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
