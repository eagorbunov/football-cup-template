import { useEffect, useState } from 'react';
import type { AppLanguage, AuditLogRecord, ResolvedMatchDTO } from '../../shared/tournament-engine';
import { fetchAuditLogs } from '../api/client';
import type { Translations } from '../i18n/translations';
import { ModalDialog } from './ModalDialog';

interface AuditLogModalProps {
  open: boolean;
  matches: ResolvedMatchDTO[];
  lang: AppLanguage;
  t: Translations;
  onClose: () => void;
}

function formatAuditPayload(jsonStr: string | null): string {
  if (!jsonStr) return '–';
  try {
    const obj = JSON.parse(jsonStr) as Record<string, unknown>;
    if ('scoreA' in obj || 'status' in obj) {
      const score =
        obj.scoreA !== null && obj.scoreB !== null ? `${obj.scoreA}:${obj.scoreB}` : '–:–';
      const method = obj.tieBreakMethod ? ` (${String(obj.tieBreakMethod)})` : '';
      return `${String(obj.status ?? '')} · ${score}${method}`;
    }
    return jsonStr;
  } catch {
    return jsonStr;
  }
}

export function AuditLogModal({ open, matches, lang, t, onClose }: AuditLogModalProps) {
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError(null);
    fetchAuditLogs()
      .then((data) => setLogs(data))
      .catch((err) => setError(err instanceof Error ? err.message : 'Error loading log.'))
      .finally(() => setLoading(false));
  }, [open]);

  const matchCodeMap = new Map(matches.map((m) => [m.id, m.code]));

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      closeLabel={t.common.close}
      title={t.auditModal.title}
      subtitle={t.auditModal.subtitle}
      maxWidthClass="max-w-2xl"
    >
      {loading ? (
        <p className="py-6 text-center text-sm text-slate-500">{t.common.loading}</p>
      ) : error ? (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-800">
          {error}
        </p>
      ) : logs.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">{t.auditModal.empty}</p>
      ) : (
        <ul className="divide-y divide-slate-100 text-xs">
          {logs.map((log) => (
            <li key={log.id} className="py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-bold text-brand-primary">
                  {log.match_id ? matchCodeMap.get(log.match_id) ?? log.match_id : 'Group'} ·{' '}
                  {log.action}
                </span>
                <time className="text-slate-400">
                  {new Date(log.created_at).toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    day: '2-digit',
                    month: '2-digit',
                  })}
                </time>
              </div>
              <p className="mt-1 text-slate-600">
                <span className="text-slate-400">{t.auditModal.before}:</span>{' '}
                {formatAuditPayload(log.previous_value)} →{' '}
                <span className="font-semibold text-slate-800">
                  {formatAuditPayload(log.new_value)}
                </span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </ModalDialog>
  );
}
