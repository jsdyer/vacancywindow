import {optionsFor,formatCell,previousDates,surveyPair,wageLink,sameSeasonSeries,yearChange} from './model.mjs?v=street';
const el = id => document.getElementById(id);
const node = (tag, text) => { const n = document.createElement(tag); n.textContent = text; return n; };
const ids = ['group','period','a','b','measure'];
const params = new URLSearchParams(location.search);
const fromWages = params.get('via')==='wagewindow';
const noc = (fromWages || params.get('via')==='jobbank') && /^\d{5}$/.test(params.get('noc')) ? params.get('noc') : null;
let config, request = 0;
const cache = new Map();
async function load(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Snapshot unavailable');
  return response.json();
}
function select(id, pairs, selected) {
  el(id).replaceChildren(...pairs.map(([key, label]) => new Option(label, key, false, key === selected)));
  el(id).disabled = false;
}
function drawTable(caption, headings, rows) {
  const wrap = node('div', ''); wrap.className = 'scroll';
  const table = node('table',''); table.append(node('caption',caption));
  const header = table.createTHead().insertRow();
  for (const title of headings) { const th = node('th',title); th.scope = 'col'; header.append(th); }
  const body = table.createTBody();
  for (const [label, ...cells] of rows) {
    const tr = body.insertRow(); const th = node('th',label); th.scope='row'; tr.append(th);
    for(const value of cells) tr.append(node('td',value));
  }
  wrap.append(table); return wrap;
}
function trendChart(data, chosen, areas, key, selected, measure) {
  const {rows, max} = sameSeasonSeries(data.periods, chosen, areas, selected);
  const block = node('section','');
  block.id = 'season';
  block.tabIndex = -1;
  const heading = node('div', ''); heading.className='heading';
  const back = node('a', 'Edit areas ↑'); back.href='#a';
  heading.append(node('h2', 'Year by year'),back);
  const group = config.groups[key];
  const season = data.periods[chosen].replace(/\d{4}/,'').trim();
  const info = node('p', measure.name+' · '+season+' only. Choose a row to show that period above.');
  const legend = node('div',''); legend.className='legend';
  legend.append(node('span','Year'), ...areas.map(area=>node('strong', area.name)));
  block.append(heading, info, legend);
  for (const {date,label,cells} of rows) {
    const row = node('button',''); row.type='button'; row.className='season-row';
    row.dataset.date=date;
    row.setAttribute('aria-pressed',String(date===chosen));
    row.setAttribute('aria-label', [label, ...cells.map((cell,i)=>areas[i].name+' '+formatCell(cell,measure.unit))].join(', '));
    row.append(node('strong', date.slice(0,4)));
    for (const cell of cells) {
      const reading=node('span',formatCell(cell,measure.unit));
      if(Number.isFinite(cell?.[0]) && max>0)
        reading.style.setProperty('--length', Math.max(0,100*cell[0]/max)+'%');
      row.append(reading);
    }
    row.addEventListener('click',()=>{
      if (el('period').value===date) return;
      el('period').value=date;
      render('season').catch(failed);
    });
    block.append(row);
  }
  const source = config.sources.find(s=>s.url.includes('pid='+group.table));
  const credit=node('p','Both areas use the same scale from zero to the largest estimate. Read the labels for zeroes and missing values. ');
  credit.className='credit';
  if(source){
    const link=node('a',source.name); link.href=source.url;
    credit.append(link);
  }
  block.append(credit);
  return block;
}

async function render(changed) {
  const stamp = ++request;
  el('latest').disabled=true;
  el('jump').hidden=true;
  if(changed !== 'season' && (fromWages || changed)) el('output').replaceChildren();
  const first = config.presets[0];
  const key = optionsFor(config.groups, changed ? el('group').value : params.get('group'),first.group);
  select('group', Object.entries(config.groups).map(([k,v])=>[k,v.label]),key);
  if (!cache.has(key)) cache.set(key,load('./data/'+key+'.json').catch(error=>{ cache.delete(key); throw error; }));
  const data = await cache.get(key);
  if (stamp !== request) return;
  const metrics=config.groups[key].metrics;
  const areas = Object.entries(data.areas).sort(([,a],[,b])=>a.name.localeCompare(b.name,'en-CA'));
  const areaOptions = areas.map(([code, record])=>[code,record.name]);
  const defaultPair = config.presets.find(p=>p.group===key) || first;
  const starting = !changed;
  const read = (id,param=id) => starting ? params.get(param) : el(id).value;
  const linked = starting && fromWages;
  const pair = linked && key==='quarterly' ? surveyPair(data.areas,params) : null;
  const keys = ['a','b'].map((id,i)=>{
    const previous = pair ? pair[i] : changed === 'group' && config.groups[key].table ? null : read(id);
    const code = optionsFor(data.areas,previous,defaultPair[id] in data.areas ? defaultPair[id] : areas[i][0]);
    select(id,areaOptions,code); return code;
  });
  const dates=Object.keys(data.periods).sort().reverse();
  const chosen=optionsFor(data.periods,changed==='group' ? null : read('period'),dates[0]);
  select('period', dates.map(d=>[d,data.periods[d]]),chosen);
  const requested = read('measure','metric');
  const isValid = /^\d+$/.test(requested ?? '') && Number(requested) < metrics.length;
  const defaultMetric = metrics[defaultPair.metric] ? defaultPair.metric : 0;
  const rate = metrics.findIndex(m=>m.name==='Job vacancy rate' && m.unit==='%');
  const selected = String(linked && rate>=0 ? rate : isValid && changed !== 'group' ? Number(requested) : defaultMetric);
  select('measure',metrics.map((item,i)=>[String(i),item.name]),selected);
  const measure=metrics[selected];
  const byArea=keys.map(k=>data.areas[k]);
  const content = el('output'); content.replaceChildren();
  if(linked && (!pair || rate<0 || !noc || chosen!==params.get('period'))) {
    el('status').textContent='The linked places or quarter are unavailable. Choose a new comparison above.';
    return;
  }
  const date=node('p',data.periods[chosen]+' · '+measure.name); date.className='date';
  const cards=node('div',''); cards.className='cards';
  for (const area of byArea) {
    const card=node('article',''); card.append(node('h3',area.name),node('strong',formatCell(area.rows[chosen]?.[selected],measure.unit)));
    const change = yearChange(area,chosen,selected,measure.unit);
    if (change) {
      const delta=node('p',change.delta);
      delta.append(node('small','From '+change.base+' in '+data.periods[change.prior]));
      card.append(delta);
    }
    cards.append(card);
  }
  const names=byArea.map(a=>a.name);
  const values=(d,i,unit)=>byArea.map(a=>formatCell(a.rows[d]?.[i],unit));
  content.append(date,cards);
  const note=node('p','Letters show the quality of each estimate. ');
  note.className='key';
  const flags=node('a','Read the quality guide'); flags.href='#sources';
  note.append(flags); content.append(note);
  el('latest').disabled=chosen===dates[0];
  el('jump').hidden=false;
  const timeline=trendChart(data,chosen,byArea,key,selected,measure);
  const next=wageLink(byArea,noc);
  if(next) {
    const note=node('p',''); note.className='wage-link';
    const link=node('a',noc?'Compare NOC '+noc+' in Wage Window →':'Choose an occupation in Wage Window →');
    link.href=next; link.referrerPolicy='no-referrer';
    note.append(link,node('small','Vacancy figures cover all occupations. Job Bank wages use their own reference periods.'));
    content.append(note);
  }
  content.append(timeline);
  content.append(drawTable('All measures for '+data.periods[chosen],['Measure',...names],
    metrics.map((m,i)=>[m.name,...values(chosen,i,m.unit)])));
  const seasonal=Boolean(config.groups[key].table);
  const past=previousDates(data.periods,chosen,seasonal);
  if (past.length) content.append(drawTable(measure.name+(seasonal?' in the same season':' in earlier periods'),
      ['Reference period',...names],past.map(d=>[data.periods[d],...values(d,selected,measure.unit)])));
  el('status').textContent = byArea[0] === byArea[1] ? 'Both selections show the same area.' : '';
  if(changed === 'season') {
    timeline.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    el('status').textContent='Selected ' + data.periods[chosen] + '. ' + el('status').textContent;
  }
  if(changed) {
    const url = new URL(location.href);
    url.search = new URLSearchParams({group:key,period:chosen,a:keys[0],b:keys[1],metric:selected});
    if(noc) {
      url.searchParams.set('via','jobbank');
      url.searchParams.set('noc',noc);
    }
    history.replaceState(null,'',url);
  }
}
function failed() { el('status').textContent='The selected table could not be loaded. Open a saved comparison below or reload this page.'; }
try {
  if(fromWages) el('output').replaceChildren();
  config=await load('./config.json'); await render('');
  el('latest').addEventListener('click',()=>{
    el('period').selectedIndex=0;
    el('period').focus();
    render('period').catch(failed);
  });
  for(const id of ids) el(id).addEventListener('change',()=>render(id).catch(failed));
} catch { failed(); }
