import { createServer } from 'vite';
import { chromium, devices } from '@playwright/test';
import fs from 'node:fs/promises';
const out = new URL('./', import.meta.url).pathname;
const server = await createServer({ server: { host: '127.0.0.1', port: 4174 }, appType: 'spa' });
await server.listen();
const domain = await server.ssrLoadModule('/src/domain.ts');
const coaching = await server.ssrLoadModule('/src/features/coaching/model.ts');
const product = await server.ssrLoadModule('/src/features/product/model.ts');
const development = await server.ssrLoadModule('/src/features/development/model.ts');
const backup = await server.ssrLoadModule('/src/features/coaching/backup.ts');
const now = new Date('2026-12-02T12:00:00+01:00');
const checkpoints = [0,1,5,10,30,100];
const personas = ['beginner','junior','club','shooter','pointer','returning'];
function makeSession(persona, i, total) {
  const junior = persona === 'junior';
  const mode = persona === 'shooter' ? 'shoot' : persona === 'pointer' || persona === 'beginner' ? 'point' : ['point','shoot','lob'][i % 3];
  const distance = junior ? [6,7][Math.floor(i/3)%2] : persona === 'beginner' ? 6 : persona === 'shooter' ? 8 : persona === 'pointer' ? 7 : [6,7,8][Math.floor(i/3)%3];
  const count = persona === 'beginner' || junior ? 6 : 20;
  let rate = Math.min(0.85, (persona === 'beginner' ? .25 : junior ? .35 : .5) + i*.006);
  if (persona === 'shooter' && i >= total-5 && total >= 10) rate = .25;
  if (persona === 'pointer' && i >= total-5 && total >= 10) rate = .9;
  const day = new Date(now.getTime() - ((total-i)*2 + (persona === 'returning' ? 30 : 0))*86400000);
  const hits = Math.round(count*rate);
  const results = Array.from({length:count}, (_,j) => {
    const hit = ((j*7)%count) < hits;
    const options = domain.choices[mode].filter(c=>c.hit===hit);
    const c = options[j%options.length];
    return {id:`${persona}-${i}-${j}`,mode,distance,result:c.label,points:c.points,hit:c.hit,carreau:!!c.carreau,outside:false,...(mode==='lob'?{landingHit:hit}:{})};
  });
  return {id:`${persona}-${i}`,drillId:mode==='point'?'point-basic':mode==='shoot'?'shoot-basic':'lob',kind:'training',coach:{source:'manual'},startedAt:day.toISOString(),completedAt:new Date(day.getTime()+20*60000).toISOString(),difficulty:'łatwy',targetSize:100,boundary:60,plan:results.map(({mode,distance})=>({mode,distance})),results,score:results.reduce((a,r)=>a+r.points,0)};
}
function makeState(persona,n) {
  let state = {...structuredClone(domain.emptyState),player:{id:persona,name:persona,preferredRole:persona==='shooter'?'strzelec':'puenter',preferredHand:'prawa',createdAt:'2026-05-01',level:persona==='beginner'?'beginner':'advanced',audience:persona==='junior'?'junior':'athlete',trainingGoal:persona==='shooter'?'shoot':persona==='pointer'?'point':'next'}};
  for(let i=0;i<n;i++) {
    const s=makeSession(persona,i,n);
    let next=domain.awardAchievements({...state,sessions:[...state.sessions,s]},s.completedAt);
    next=development.awardDevelopment(state,next,new Date(s.completedAt));
    state=next;
  }
  backup.parseBackup(JSON.stringify(state));
  return state;
}
const browser=await chromium.launch();
const rows=[]; const errors=[];
try {
for(const persona of personas) for(const n of checkpoints) {
  const state=makeState(persona,n);
  const key=`${persona}-${n}`;
  await fs.writeFile(`${out}fixtures/${key}.json`,JSON.stringify(state,null,2));
  const r=coaching.recommendation(state,now);
  const row={key,persona,n,rate:domain.stats(state).point,shoot:domain.stats(state).shoot,xp:development.xpLevel(state.coaching?.xpEvents),badges:domain.achievements(state).filter(a=>a.unlocked).map(a=>a.name),recommendation:{mode:r.mode,distance:r.distance,rate:r.rate,stableRate:r.stableRate,count:r.count,reason:r.reason},progress:product.progressEvidence(state,now),cards:coaching.trainingRecommendations(state,now),skills:development.skillScores(state,now),views:[]};
  const context=await browser.newContext({...devices['Pixel 7'],locale:'pl-PL',timezoneId:'Europe/Warsaw'});
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push({key,error:e.message}));
  await page.clock.install({time:now});
  await page.goto('http://127.0.0.1:4174');
  await page.getByRole('heading',{name:'Dzisiaj',exact:true}).waitFor();
  await page.evaluate(async state=>{
    localStorage.setItem('jedna-kula-analytics-consent','off');
    await new Promise((resolve,reject)=>{const req=indexedDB.open('jedna-kula',1);req.onsuccess=()=>{const db=req.result;const tx=db.transaction('state','readwrite');tx.objectStore('state').put(state,'local');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)}});
  },state);
  for(const path of ['/','/progress','/history','/training','/coach/development']) {
    await page.goto(`http://127.0.0.1:4174${path}`);
    await page.locator('h1').waitFor();
    const label=path==='/'?'today':path.slice(1).replaceAll('/','-');
    const metrics=await page.evaluate(()=>({title:document.querySelector('h1')?.textContent,text:document.body.innerText,height:document.documentElement.scrollHeight,width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,historyItems:document.querySelectorAll('.history-list>a').length,options:[...document.querySelectorAll('select')].map(e=>({label:e.parentElement.textContent.trim(),values:[...e.options].map(o=>o.value)}))}));
    row.views.push({path,...metrics});
    if(n===100 || n===0 || persona==='beginner' || (persona==='junior'&&n===10)) await page.screenshot({path:`${out}screenshots/${key}-${label}.png`,fullPage:true});
  }
  await context.close(); rows.push(row);
  console.log(key, r.mode,r.distance,r.rate, row.views.some(v=>v.overflow)?'OVERFLOW':'');
}
await fs.writeFile(`${out}results.json`,JSON.stringify({now:now.toISOString(),rows,errors},null,2));
} finally {await browser.close();await server.close()}
