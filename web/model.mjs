export function optionsFor(items, value, fallback) {
  return Object.hasOwn(items, value) ? value : Object.hasOwn(items, fallback) ? fallback : Object.keys(items)[0];
}
export function formatCell(cell, unit) {
  const value = cell?.[0], quality = cell?.[1] || '';
  let text = 'Unavailable';
  if (Number.isFinite(value)) {
    if (unit === '$/hour') text = 'CA$' + value.toFixed(2) + '/h';
    else if (unit === '%') text = value.toFixed(1) + '%';
    else text = value.toLocaleString('en-CA') + ' ' + unit;
  }
  return text + (quality ? ' [' + quality + ']' : '');
}
export function previousDates(periods, chosen, sameSeason) {
  return Object.keys(periods).filter(d => d < chosen && (!sameSeason || d.slice(-2) === chosen.slice(-2))).sort().reverse().slice(0,6);
}

// Job Bank uses ER + the SGC code. Never infer it from a table position or
// a place name. A pooled survey area without a DGUID has no exact match.
export function wageRegion(dguid,directOnly=false) {
  if(typeof dguid !== 'string') return null;
  const regional=/^2021S0500(\d{4})$/.exec(dguid);
  if(regional) return 'ER'+regional[1];
  if(/^(2016|2021)A000011124$/.test(dguid)) return 'ER00';
  const province=/^(?:2016|2021)A0002(10|11|12|13|24|35|46|47|48|59|60|61|62)$/.exec(dguid);
  if(!province) return null;
  // PEI and the territories have one economic region each in Job Bank.
  const code=province[1];
  if(['11','60','61','62'].includes(code)) return directOnly ? null : 'ER'+code+'10';
  return 'ER'+code;
}

export function wageLink(areas,noc) {
  const [region,other]=areas.map(a=>wageRegion(a?.dguid));
  if(!region || !other || region===other) return null;
  const fields=new URLSearchParams({via:'vacancywindow',region,other});
  if(/^\d{5}$/.test(noc)) fields.set('noc',noc);
  return 'https://coolcode.ca/wagewindow/?'+fields+'#wage-compare';
}

export function surveyPair(areas,params) {
  const codes=['region','other'].map(k=>params.get(k));
  if(!codes[0] || !codes[1] || codes[0]===codes[1]) return null;
  const matched=codes.map(code=>Object.entries(areas).filter(([,a])=>
    /^2021/.test(a.dguid) && wageRegion(a.dguid,true)===code));
  return matched.every(rows=>rows.length===1)?matched.map(rows=>rows[0][0]):null;
}

// Use the table's reference keys. A missing survey period is not zero.
export function sameSeasonSeries(periods, chosen, areas, metric) {
  const rows = Object.keys(periods)
    .filter(date => date.slice(-2) === chosen.slice(-2))
    .sort().reverse()
    .map(date => ({date, label: periods[date], cells: areas.map(area => area.rows[date]?.[metric])}));
  const max = Math.max(0, ...rows.flatMap(row => row.cells.map(cell =>
    Number.isFinite(cell?.[0]) ? cell[0] : 0)));
  return {rows, max};
}

export function yearChange(area, chosen, metric, unit) {
  const year = Number(chosen.slice(0,4)) - 1;
  const prior = year + chosen.slice(4);
  const now = area.rows[chosen]?.[metric], then = area.rows[prior]?.[metric];
  if (![now, then].every(cell => Number.isFinite(cell?.[0]) && cell[1] !== 'F')) return null;
  const precision = unit === '%' ? 1 : unit === '$/hour' ? 2 : 0;
  const scale = 10 ** precision;
  const change = (Math.round(now[0] * scale) - Math.round(then[0] * scale)) / scale;
  const magnitude = Math.abs(change);
  const amount = unit === '%' ? magnitude.toFixed(1) + (magnitude === 1 ? ' percentage point' : ' percentage points')
    : formatCell([magnitude],unit);
  const delta = change === 0 ? 'Unchanged' : (change < 0 ? '−' : '+') + amount;
  return {delta, prior, base: formatCell(then, unit)};
}
