import { Activity, Plus } from 'lucide-react';
import type { PerioExam, PerioToothData } from '@/types';
import { useData } from '@/data/store';
import { Badge } from '@/components/ui/primitives';
import { formatDateMed, todayISO } from '@/utils/dates';
import { uid } from '@/utils/id';

const UPPER = Array.from({ length: 16 }, (_, i) => i + 1); // 1..16
const LOWER = Array.from({ length: 16 }, (_, i) => 32 - i); // 32..17

function riskFromExam(exam: PerioExam): { label: PerioExam['riskClass']; deep: number } {
  let deep = 0;
  for (const t of Object.values(exam.teeth)) for (const d of t.pocketDepth) if (d >= 5) deep++;
  const label: PerioExam['riskClass'] = deep > 16 ? 'High' : deep > 6 ? 'Moderate' : 'Low';
  return { label, deep };
}

export function PerioChart({
  patientId,
  canEdit,
  actingProviderId,
}: {
  patientId: string;
  canEdit: boolean;
  actingProviderId?: string;
}) {
  const { db, update } = useData();
  const exams = db.perioExams
    .filter((e) => e.patientId === patientId)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const exam = exams[0];

  const startExam = () => {
    const teeth: Record<number, PerioToothData> = {};
    for (const t of [...UPPER, ...LOWER]) {
      if ([1, 16, 17, 32].includes(t)) continue;
      teeth[t] = {
        pocketDepth: [2, 2, 2, 2, 2, 2],
        bleeding: [false, false, false, false, false, false],
        recession: [0, 0, 0, 0, 0, 0],
        mobility: 0,
        furcation: 0,
      };
    }
    update((draft) => {
      draft.perioExams.push({
        id: uid('perio'),
        patientId,
        providerId: actingProviderId ?? 'p_hyg1',
        date: todayISO(),
        teeth,
        riskClass: 'Low',
      });
    });
  };

  if (!exam) {
    return (
      <div className="card">
        <div className="empty">
          <div className="empty-icon"><Activity /></div>
          <div className="bold">No periodontal exam on file</div>
          <div className="small muted">Record 6-point pocket depths to track periodontal health over time.</div>
          {canEdit && (
            <button className="btn btn-primary btn-sm" onClick={startExam}>
              <Plus size={15} /> Start new perio exam
            </button>
          )}
        </div>
      </div>
    );
  }

  const setSite = (tooth: number, site: number, mode: 'depth' | 'bleed') => {
    if (!canEdit) return;
    update((draft) => {
      const e = draft.perioExams.find((x) => x.id === exam.id);
      if (!e) return;
      const td = e.teeth[tooth];
      if (!td) return;
      if (mode === 'depth') td.pocketDepth[site] = td.pocketDepth[site] >= 9 ? 1 : td.pocketDepth[site] + 1;
      else td.bleeding[site] = !td.bleeding[site];
      e.riskClass = riskFromExam(e).label;
    });
  };

  const bumpMobility = (tooth: number) => {
    if (!canEdit) return;
    update((draft) => {
      const e = draft.perioExams.find((x) => x.id === exam.id);
      const td = e?.teeth[tooth];
      if (td) td.mobility = td.mobility >= 3 ? 0 : td.mobility + 1;
    });
  };

  const risk = riskFromExam(exam);

  return (
    <div className="card">
      <div className="card-head">
        <h3 className="row gap-8">
          Periodontal Chart
          <Badge variant={risk.label === 'High' ? 'danger' : risk.label === 'Moderate' ? 'warning' : 'success'} dot>
            {risk.label} risk
          </Badge>
        </h3>
        <div className="row gap-12">
          <span className="small muted">Exam: {formatDateMed(exam.date)}</span>
          {exams.length > 1 && <span className="small subtle">· {exams.length} on file</span>}
        </div>
      </div>
      <div className="card-body">
        {canEdit && (
          <div className="small muted" style={{ marginBottom: 10 }}>
            Click a site to increase pocket depth · Shift-click to toggle bleeding · sites ≥5mm flagged red.
          </div>
        )}
        <PerioArch label="Upper" nums={UPPER} exam={exam} onSite={setSite} onMobility={bumpMobility} />
        <div style={{ height: 14 }} />
        <PerioArch label="Lower" nums={LOWER} exam={exam} onSite={setSite} onMobility={bumpMobility} />

        <div className="row gap-16" style={{ marginTop: 18 }}>
          <Summary label="Sites ≥5mm" value={String(risk.deep)} />
          <Summary label="Bleeding sites" value={String(countBleeding(exam))} />
          <Summary label="Teeth charted" value={String(Object.keys(exam.teeth).length)} />
          <Summary label="PSR risk" value={risk.label} />
        </div>
      </div>
    </div>
  );
}

function countBleeding(exam: PerioExam): number {
  let n = 0;
  for (const t of Object.values(exam.teeth)) for (const b of t.bleeding) if (b) n++;
  return n;
}

function PerioArch({
  label, nums, exam, onSite, onMobility,
}: {
  label: string;
  nums: number[];
  exam: PerioExam;
  onSite: (tooth: number, site: number, mode: 'depth' | 'bleed') => void;
  onMobility: (tooth: number) => void;
}) {
  const siteClass = (d: number) => (d >= 5 ? 'site deep' : d >= 4 ? 'site mod' : 'site');
  return (
    <div className="perio">
      <table>
        <tbody>
          <tr>
            <td className="rowlabel">{label} · #</td>
            {nums.map((n) => (
              <td key={n} className="num toothcol">{n}</td>
            ))}
          </tr>
          {(['Buccal', 'Lingual'] as const).map((face, faceIdx) => (
            <tr key={face}>
              <td className="rowlabel">{face} PD</td>
              {nums.map((n) => {
                const td = exam.teeth[n];
                return (
                  <td key={n} className="toothcol">
                    {td ? (
                      <div className="sites">
                        {[0, 1, 2].map((s) => {
                          const idx = faceIdx * 3 + s;
                          const d = td.pocketDepth[idx];
                          return (
                            <div key={s} className="perio-site-wrap">
                              <button
                                className={`${siteClass(d)}${td.bleeding[idx] ? ' bleed' : ''}`}
                                onClick={(e) => onSite(n, idx, e.shiftKey ? 'bleed' : 'depth')}
                                title="Click: depth · Shift-click: bleeding"
                              >
                                {d}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr>
            <td className="rowlabel">Mobility</td>
            {nums.map((n) => {
              const td = exam.teeth[n];
              return (
                <td key={n} className="toothcol num" style={{ cursor: td ? 'pointer' : 'default' }} onClick={() => td && onMobility(n)}>
                  {td ? (td.mobility || '·') : ''}
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="col" style={{ gap: 2 }}>
      <span className="tiny muted uppercase">{label}</span>
      <span className="bold big">{value}</span>
    </div>
  );
}
