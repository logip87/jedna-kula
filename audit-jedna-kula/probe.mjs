import { createServer } from 'vite';
import { chromium, devices, expect } from '@playwright/test';
import fs from 'node:fs/promises';
const out=new URL('./',import.meta.url).pathname;
const vite=await createServer({server:{host:'127.0.0.1',port:4174}});
await vite.listen();
const d=await vite.ssrLoadModule('/src/domain.ts');
const c=await vite.ssrLoadModule('/src/features/coaching/model.ts');
const p=await vite.ssrLoadModule('/src/features/product/model.ts');
const dev=await vite.ssrLoadModule('/src/features/development/model.ts');
const now=new Date('2026-12-02T11:00:00Z');
const state=JSON.parse(await fs.readFile(`${out}fixtures/beginner-100.json`));
function session(i,rate,difficulty='łatwy') {
 const base=structuredClone(state.sessions[0]);
 const date=new Date(now.getTime()-(20-i)*86400000).toISOString();
 base.id=`probe-${i}-${difficulty}`;base.startedAt=date;base.completedAt=date;base.difficulty=difficulty;
 base.plan=Array.from({length:20},()=>({mode:'point',distance:6}));
 base.results=base.plan.map((a,j)=>{const ch=d.choices.point[j<rate/5?0:3];return {...a,id:`${base.id}-${j}`,result:ch.label,points:ch.points,hit:ch.hit,carreau:false,outside:false}});
 base.score=base.results.reduce((n,a)=>n+a.points,0);return base;
}
const decline={...state,sessions:Array.from({length:15},(_,i)=>session(i,i<10?90:20))};
const shift={...state,sessions:[...Array.from({length:5},(_,i)=>session(i,90)),...Array.from({length:5},(_,i)=>session(i+5,20,'trudny'))]};
const probes={decline:{recommendation:c.recommendation(decline,now),stats:d.stats(decline),progress:p.progressEvidence(decline,now)},conditions:{areas:p.progressResults(shift,now).areas,weaknesses:c.weaknesses(shift,now)},xpReplay:dev.awardDevelopment(state,state,now).coaching.xpEvents.length===state.coaching.xpEvents.length};
// Repeated recommendations as the player completes 20 identical, weak series.
let loop={...state,sessions:[]}; probes.loop=[];
for(let i=0;i<20;i++){loop={...loop,sessions:[...loop.sessions,session(i,30)]}; const rec=c.createRecommendedSession(loop,now);probes.loop.push({n:i+1,drill:rec.drillId,distance:rec.plan[0].distance,attempts:rec.plan.length})}
const browser=await chromium.launch();
try {
const context=await browser.newContext({...devices['Pixel 7'],locale:'pl-PL'});const page=await context.newPage();
await page.clock.install({time:now});
await page.goto('http://127.0.0.1:4174/');await page.locator('h1').waitFor();
const seed=async value=>{await page.evaluate(async value=>{localStorage.setItem('jedna-kula-analytics-consent','off');await new Promise(resolve=>{const r=indexedDB.open('jedna-kula',1);r.onsuccess=()=>{const tx=r.result.transaction('state','readwrite');tx.objectStore('state').put(value,'local');tx.oncomplete=()=>{r.result.close();resolve()}}})},value);await page.goto('http://127.0.0.1:4174/');await page.locator('h1').waitFor()};
await seed(d.emptyState);
await page.getByRole('button',{name:'Strzał',exact:true}).click();await page.locator('.training-fields select').nth(0).selectOption('9');await page.locator('.training-fields select').nth(1).selectOption('6');
await page.getByRole('button',{name:'ZACZNIJ TRENING',exact:true}).click();
for(let i=0;i<6;i++)await page.getByRole('button',{name:'Czyste trafienie +3 pkt',exact:true}).click();
await page.getByRole('button',{name:'Zapisz wynik',exact:true}).waitFor();await page.screenshot({path:`${out}screenshots/summary-before-save.png`,fullPage:true});
await page.getByRole('button',{name:'Zapisz wynik',exact:true}).click();
await page.getByText('ZAPISANY TRENING',{exact:true}).waitFor();
probes.manualFlow=await page.evaluate(()=>document.body.innerText);
const stored=async()=>page.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('jedna-kula');r.onsuccess=()=>{const q=r.result.transaction('state').objectStore('state').get('local');q.onsuccess=()=>{r.result.close();resolve(q.result)}}}));
probes.manualStored=await stored();
await page.goto('http://127.0.0.1:4174/');await page.locator('h1').waitFor();
probes.remembered=await page.locator('.training-fields select').nth(0).inputValue();
probes.cta=await page.getByRole('button',{name:'ZACZNIJ TRENING',exact:true}).boundingBox();
await page.screenshot({path:`${out}screenshots/first-viewport-412.png`});
await page.setViewportSize({width:375,height:667});await page.screenshot({path:`${out}screenshots/first-viewport-375.png`});
probes.cta375=await page.getByRole('button',{name:'ZACZNIJ TRENING',exact:true}).boundingBox();
await page.setViewportSize({width:412,height:839});
// Reproduce mission config race, then compare to explicit persistence wait.
await seed(d.emptyState);await page.goto('http://127.0.0.1:4174/adventure');await page.locator('h1').waitFor();if(!(await page.getByRole('button',{name:'Krótka seria',exact:true}).isVisible()))await page.locator('summary').filter({hasText:'Wybierz swoją ścieżkę'}).click();await page.getByRole('button',{name:'Krótka seria',exact:true}).click();await page.getByRole('button',{name:'10 treningów',exact:true}).click();await page.getByRole('button',{name:'Zapisz wybór ścieżki'}).click();await page.goto('http://127.0.0.1:4174/adventure/mission/1');await page.locator('h1').waitFor();probes.missionImmediate=await page.locator('main').innerText();
await page.goto('http://127.0.0.1:4174/adventure');await page.locator('h1').waitFor();if(!(await page.getByRole('button',{name:'Krótka seria',exact:true}).isVisible()))await page.locator('summary').filter({hasText:'Wybierz swoją ścieżkę'}).click();await page.getByRole('button',{name:'Krótka seria',exact:true}).click();await page.getByRole('button',{name:'10 treningów',exact:true}).click();await page.getByRole('button',{name:'Zapisz wybór ścieżki'}).click();
await expect.poll(async()=>page.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('jedna-kula');r.onsuccess=()=>{const q=r.result.transaction('state').objectStore('state').get('local');q.onsuccess=()=>{r.result.close();resolve(q.result?.adventure?.config?.audience)}}}))).toBe('junior');
await page.goto('http://127.0.0.1:4174/adventure/mission/1');await page.locator('h1').waitFor();probes.missionWaited=await page.locator('main').innerText();
await seed(d.emptyState);
await page.getByRole('button',{name:'ZACZNIJ TRENING',exact:true}).click();
await page.getByRole('button',{name:'0–30 cm +3 pkt',exact:true}).click();
await page.getByRole('button',{name:'Zakończ trening',exact:true}).click();
await page.getByRole('link',{name:'Podsumuj trening',exact:true}).click();
await page.getByRole('button',{name:'Zapisz wynik',exact:true}).click();
await page.getByText('ZAPISANY TRENING',{exact:true}).waitFor();
const partial=await stored();probes.partial={state:partial,stats:d.stats(partial),weekly:c.weeklyProgress(partial,now),xp:dev.xpLevel(partial.coaching?.xpEvents),badges:d.achievements(partial)};
await page.goto('http://127.0.0.1:4174/progress');await page.locator('h1').waitFor();await page.screenshot({path:`${out}screenshots/partial-one-throw.png`,fullPage:true});
await seed(decline);await page.goto('http://127.0.0.1:4174/progress');await page.locator('h1').waitFor();await page.screenshot({path:`${out}screenshots/controlled-decline.png`,fullPage:true});
await seed(shift);await page.goto('http://127.0.0.1:4174/progress');await page.locator('h1').waitFor();await page.screenshot({path:`${out}screenshots/mixed-conditions.png`,fullPage:true});
await context.close();
await fs.writeFile(`${out}probes.json`,JSON.stringify(probes,null,2));
} finally {await browser.close();await vite.close()}
