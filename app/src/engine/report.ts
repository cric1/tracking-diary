import type { AppData, CycleSnapshot, SymptomTrend } from '../types/cycle';
import type { CycleFlag } from './cycleEngine';
import { addDays, formatDateFr, getCycleEpisodes, diffDays, PAIN_LABELS } from './cycleEngine';
import { summarizeReliefs } from './insights';
import { getAdherence } from './pill';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Résumé imprimable pour un rendez-vous : 12 derniers cycles, douleurs, flux, symptômes. Jamais les notes libres. */
export function buildMedicalReport(data: AppData, snapshot: CycleSnapshot, trends: SymptomTrend[], flags: CycleFlag[]): string {
  const episodes = getCycleEpisodes(data.periods).slice(-13);
  const rows = episodes
    .map((e, i) => {
      const next = episodes[i + 1];
      const entries = Object.values(data.journal).filter(
        (j) => j.date >= e.startDate && j.date <= (e.endDate ?? addDays(e.startDate, snapshot.periodLength - 1))
      );
      const heavy = entries.filter((j) => j.flow === 'abondant').length;
      const pain = Math.max(0, ...entries.map((j) => j.painIntensity));
      return `<tr><td>${formatDateFr(e.startDate)} ${e.startDate.slice(0, 4)}</td><td>${
        next ? `${diffDays(e.startDate, next.startDate)} j` : `en cours (jour ${snapshot.cycleDay})`
      }</td><td>${e.endDate ? `${diffDays(e.startDate, e.endDate) + 1} j` : 'fin non notée'}</td><td>${
        entries.length ? `${heavy} j` : '–'
      }</td><td>${entries.length ? `${pain}/10` : '–'}</td></tr>`;
    })
    .reverse()
    .join('');

  const since = addDays(snapshot.today, -180);
  const recent = Object.values(data.journal).filter((j) => j.date >= since);
  const pains = (Object.keys(PAIN_LABELS) as (keyof typeof PAIN_LABELS)[])
    .map((id) => {
      const days = recent.filter((j) => j.pains.includes(id));
      const avg = days.reduce((s, j) => s + j.painIntensity, 0) / (days.length || 1);
      return { label: PAIN_LABELS[id], n: days.length, avg: String(Math.round(avg * 10) / 10).replace('.', ',') };
    })
    .filter((p) => p.n > 0)
    .sort((a, b) => b.n - a.n);
  const reliefs = summarizeReliefs(recent);
  const adherence = data.pill.enabled ? getAdherence(data.pill, snapshot.today) : null;
  const list = (items: string[], empty: string) =>
    items.length ? `<ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul>` : `<p>${empty}</p>`;

  return `<!doctype html><html lang="fr-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Résumé du cycle, ${snapshot.today}</title><style>
body{font:15px/1.5 system-ui,sans-serif;max-width:720px;margin:28px auto;padding:0 18px;color:#2f2320}
h1{font-size:24px;margin:0}h2{font-size:17px;margin:26px 0 6px}p{margin:6px 0}
.wrap{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:14px}th,td{border-bottom:1px solid #ddd;padding:7px 8px;text-align:left;white-space:nowrap}
.small{font-size:13px;color:#665}@media print{body{margin:0}}
</style></head><body>
<h1>Résumé du cycle</h1><p class="small">Produit le ${formatDateFr(snapshot.today)} ${snapshot.today.slice(0, 4)} à partir de données notées par la personne.</p>
<h2>En bref</h2>${list(
    [
      `Cycle moyen : ${snapshot.cycleLength} jours (${snapshot.completedCyclesCount} cycles complets notés, ${esc(snapshot.regularityLabel.toLowerCase())})`,
      `Durée moyenne des règles : ${snapshot.periodLength} jours`,
      ...(data.pill.enabled
        ? [`Pilule contraceptive (${data.pill.activePills} + ${data.pill.placeboPills})${adherence ? `, ${adherence.taken} prises cochées sur ${adherence.expected} en 3 mois` : ''}. Les saignements notés peuvent être des saignements de retrait.`]
        : []),
      ...flags.map((f) => `<strong>${esc(f.text)}</strong>`)
    ],
    ''
  )}
<h2>Cycles notés</h2><div class="wrap"><table><thead><tr><th>Début</th><th>Cycle</th><th>Règles</th><th>Flux abondant</th><th>Douleur max.</th></tr></thead><tbody>${rows || '<tr><td colspan="5">Aucun cycle noté</td></tr>'}</tbody></table></div>
<h2>Douleurs, 6 derniers mois</h2>${list(
    pains.map((p) => `${esc(p.label)} : ${p.n} jour${p.n > 1 ? 's' : ''}, intensité moyenne ${p.avg}/10`),
    'Aucune douleur notée.'
  )}
${
    reliefs.days
      ? `<h2>Ce qui a soulagé les douleurs, 6 derniers mois</h2>${list(
          reliefs.items.map((r) => `${esc(r.label)} : ${r.count} jour${r.count > 1 ? 's' : ''} sur ${reliefs.days}`),
          ''
        )}`
      : ''
  }
<h2>Symptômes les plus fréquents</h2>${list(trends.map((t) => `${esc(t.label)} : ${esc(t.detail.toLowerCase())}`), 'Aucun symptôme récurrent noté.')}
<p class="small">Repères usuels chez l’adulte (FIGO, 2018) : cycles de 24 à 38 jours, règles de 8 jours ou moins. Ce document n’est pas un diagnostic.</p>
</body></html>`;
}
