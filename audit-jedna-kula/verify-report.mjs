import {chromium,expect} from '@playwright/test';
import fs from 'node:fs/promises';
const base=new URL('./',import.meta.url).pathname;
const browser=await chromium.launch();
try {
 const page=await browser.newPage({viewport:{width:1280,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(new URL('report.html',import.meta.url).href);
 await expect(page.locator('article')).toHaveCount(14);
 await expect(page.locator('[data-persona]')).toHaveCount(36);
 await page.locator('#persona').selectOption('junior');
 await expect(page.locator('[data-persona]:visible')).toHaveCount(6);
 await page.locator('#persona').selectOption('all');
 await expect(page.locator('[data-persona]:visible')).toHaveCount(36);
 await page.screenshot({path:base+'report-preview.png'});
 for(const source of ['shooter-100-progress.png','returning-100-today.png','junior-10-progress.png','club-100-coach-development.png','partial-one-throw.png']){
  await page.goto(new URL('screenshots/'+source,import.meta.url).href);await expect(page.locator('img')).toBeVisible();
 }
 const results={findings:14,profiles:36,filterWorks:true,missingFiles:[],errors};
 for(const f of JSON.parse(await fs.readFile(base+'findings.json'))){if(f.shot)try{await fs.access(base+'screenshots/'+f.shot)}catch{results.missingFiles.push(f.shot)}}
 await fs.writeFile(base+'report-check.json',JSON.stringify(results,null,2));
 console.log(results);
}finally{await browser.close()}
