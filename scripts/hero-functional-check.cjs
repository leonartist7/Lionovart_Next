const { chromium } = require(process.env.PW_MODULE || 'playwright');
(async () => { const b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try {
 for(const [w,h] of [[1440,900],[390,844],[320,568]]){
  const page=await b.newPage({viewport:{width:w,height:h},isMobile:w<600,hasTouch:w<600});
  await page.goto(process.argv[2],{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.splashComplete==='true',null,{timeout:85000});
  const hero=page.locator('.lion-hero').first();
  const press=async(locator)=>{
   await locator.waitFor({state:'visible',timeout:12000});
   const handle=await locator.elementHandle();
   try {await page.waitForFunction(e=>{const r=e.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return hit && e.contains(hit)},handle,{timeout:8500})} catch(err){ console.log('MISS',w,await locator.evaluate(e=>{const r=e.getBoundingClientRect();return [e.tagName,r.toJSON(),scrollY,document.activeElement?.outerHTML.slice(0,100),document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,220),document.querySelector('[data-opening-hero]')?.outerHTML.slice(0,170),document.querySelector('[data-opening-cards-layer]')?.outerHTML.slice(0,170)]}));throw err}
   const r=await locator.boundingBox();const x=r.x+r.width/2,y=r.y+r.height/2;
   if(w<600)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
  };
  const bounds=()=>page.evaluate(()=>{const h=document.querySelector('.lion-hero'),b=h.getBoundingClientRect();return {w:innerWidth,overflow:b.right>innerWidth+1,visibleRays:document.querySelector('[data-hero-light-rays]')?.dataset.raysActive,base:h.querySelector('[data-hero-matrix-base]')?.width,roar:h.querySelector('[data-roar-3d]')?.dataset.mode||'flat'}});
  console.log('READY',w,JSON.stringify(await bounds()));
  if((await bounds()).overflow)throw Error('Horizontal overflow');
  await press(hero.locator('.hero-capsule-trigger'));
  await hero.locator('#hero-introduction').waitFor({state:'visible',timeout:6000});
  await press(hero.locator('button[aria-label="Close"]')); await hero.locator('.hero-capsule-trigger').waitFor({state:'visible'});
  console.log('SETTINGS',w,await hero.locator('summary').evaluate(e=>{const r=e.getBoundingClientRect();return [r.top,r.bottom,scrollY,document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.className]}));
  await press(hero.locator('summary'));
  await hero.getByLabel('Pattern').selectOption('hexagon');
  await hero.getByLabel('Lighting').selectOption('blue');
  await hero.getByLabel('Button finish').selectOption('gold');
  await press(hero.locator('summary'));
  const state=await hero.evaluate(e=>[e.dataset.theme,e.dataset.finish]);
  if(state.join()!=='blue,gold')throw Error('Scene settings failed');
  await page.evaluate(()=>window.scrollTo(0,innerHeight*3));await page.waitForTimeout(1000);
  await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(1000);
  console.log('RETURN',w,JSON.stringify(await bounds()));
  await page.close();
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err.message);process.exit(1)});
