const { chromium } = require(process.env.PW_MODULE || 'playwright');
(async () => { const b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try {
 for(const [w,h] of [[1440,900],[390,844],[320,568]]){
  const page=await b.newPage({viewport:{width:w,height:h},isMobile:w<600,hasTouch:w<600});
  await page.goto(process.argv[2],{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.splashComplete==='true',null,{timeout:85000});
  const hero=page.locator('.lion-hero').first();
  const bounds=()=>page.evaluate(()=>{const h=document.querySelector('.lion-hero'),b=h.getBoundingClientRect();return {w:innerWidth,overflow:b.right>innerWidth+1,visibleRays:document.querySelector('[data-hero-light-rays]')?.dataset.raysActive,base:h.querySelector('[data-hero-matrix-base]')?.width,roar:h.querySelector('[data-roar-3d]')?.dataset.mode||'flat'}});
  console.log('READY',w,JSON.stringify(await bounds()));
  if((await bounds()).overflow)throw Error('Horizontal overflow');
  await hero.locator('.hero-capsule-trigger').click({timeout:15000});
  await hero.locator('#hero-introduction').waitFor({state:'visible',timeout:6000});
  await hero.locator('button[aria-label="Close"]').click();
  console.log('SETTINGS',w,await hero.locator('summary').evaluate(e=>{const r=e.getBoundingClientRect();return [r.top,r.bottom,scrollY,document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.className]}));
  try { await hero.locator('summary').click({timeout:10000}); } catch(err) {
   console.log('HITTEST',w,await hero.locator('summary').evaluate(e=>{const r=e.getBoundingClientRect();return {position:[r.x,r.y,r.width,r.height,scrollY],hero:e.closest('[data-opening-hero]')?.outerHTML.slice(0,170),film:document.querySelector('[data-opening-cards-layer]')?.outerHTML.slice(0,170),stack:document.elementsFromPoint(r.x+r.width/2,r.y+r.height/2).slice(0,8).map(x=>[x.tagName,x.className])}})); throw err; }
  await hero.getByLabel('Pattern').selectOption('hexagon');
  await hero.getByLabel('Lighting').selectOption('blue');
  await hero.getByLabel('Button finish').selectOption('gold');
  await hero.locator('summary').click();
  const state=await hero.evaluate(e=>[e.dataset.theme,e.dataset.finish]);
  if(state.join()!=='blue,gold')throw Error('Scene settings failed');
  await page.evaluate(()=>window.scrollTo(0,innerHeight*3));await page.waitForTimeout(1000);
  await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(1000);
  console.log('RETURN',w,JSON.stringify(await bounds()));
  await page.close();
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err.message);process.exit(1)});
