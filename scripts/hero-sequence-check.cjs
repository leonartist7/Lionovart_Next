const { chromium } = require(process.env.PW_MODULE || 'playwright');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try {
 for(const [w,h] of [[1440,900],[390,844],[768,1024]]) {
  const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:w<600,isMobile:w<600});
  await page.goto(process.argv[2],{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.splashComplete==='true',null,{timeout:85000});
  await page.locator('[data-card-exit]').waitFor({state:'attached'});
  await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(600);
  assert.equal(await page.locator('.lion-hero [data-trust-content="brands"],.lion-hero [class*=bridge] p').count(),0);
  assert.equal(await page.locator('[data-trust-slot="video"][data-trust-content="brands"]').count(),1);
  if(w===1440){
   await page.locator('[data-hero-matrix]').evaluate(c=>{const ctx=c.getContext('2d');window.hexSample={sides:0,hex:0,arcs:0};for(const key of ['moveTo','lineTo','closePath','arc']){const raw=ctx[key].bind(ctx);ctx[key]=(...args)=>{if(key==='moveTo')hexSample.sides=0;if(key==='lineTo')hexSample.sides++;if(key==='closePath'&&hexSample.sides===5)hexSample.hex++;if(key==='arc')hexSample.arcs++;return raw(...args)}}});
   await page.mouse.move(150,160);await page.mouse.move(430,300);
   const p=await page.locator('.magnetic-cursor').evaluate(e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,getComputedStyle(e).clipPath]});
   console.log('CURSOR',JSON.stringify(p));assert.ok(Math.abs(p[0]-430)<1 && Math.abs(p[1]-300)<1);assert.match(p[2],/polygon/);
   await page.waitForTimeout(160);const shape=await page.evaluate(()=>window.hexSample);assert.ok(shape.hex>0 && shape.arcs===0);console.log('HOVER',shape);
   assert.ok(await page.locator('[data-hero-matrix]').evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((x,i)=>i%4===3&&x>0)));
  }
  const jump=async y=>{await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),y);await page.waitForTimeout(350)};
  const read=()=>page.evaluate(()=>{
    const e=document.querySelector('[data-card-exit]'),lead=document.querySelector('[data-brand-beat=lead]'),trust=document.querySelector('[data-opening-trust]'),proof=document.querySelector('.opening-proof-stage'),film=document.querySelector('[data-opening-film]');
    const panes=[...document.querySelectorAll('[data-scene-opening] [data-persistent-card]')].map(e=>e.getBoundingClientRect());
    const top=Math.min(...panes.map(r=>r.top)),bottom=Math.max(...panes.map(r=>r.bottom)),left=Math.min(...panes.map(r=>r.left)),right=Math.max(...panes.map(r=>r.right));
    const b=film.getBoundingClientRect();
    return {p:Number(e.dataset.handoffProgress),lead:Number(getComputedStyle(lead).opacity),light:Number(document.querySelector('[data-service-world]').style.getPropertyValue('--world-light')),x:(left+right)/2,y:(top+bottom)/2,bottom,captionY:lead.getBoundingClientRect().top,trust:Number(getComputedStyle(trust).opacity)*Number(getComputedStyle(proof).opacity),film:b.bottom>0&&b.top<innerHeight};});
  const exit=await page.locator('[data-card-exit]').evaluate(e=>({y:e.getBoundingClientRect().top+scrollY,h:e.offsetHeight}));
  const until=async p=>{await jump(exit.y-h+(exit.h+h)*p); return await read()};
  assert.equal((await read()).trust,0);
  let found=false;
  for(let f=.05;f<=.65;f+=.04){await jump((exit.y-h)*f);const r=await read();if(r.trust>.4&&r.film){console.log('FILM',w,r.trust);found=true;break}}
  assert.ok(found,'trust appears with film at '+w);
  for(const p of [.36,.52,.67,.80,.36]){
   const r=await until(p);console.log('SCENE',w,p,JSON.stringify(r));
   if(p<=.52){assert.equal(r.lead,0);assert.ok(Math.abs(r.x-w/2)<w*.1);assert.ok(Math.abs(r.y-h/2)<h*.14,'card center '+r.y+' at '+w);}
   else {assert.ok(r.lead>.20 && r.light>0);if(p===.8)assert.ok(r.captionY>=r.bottom-2,'caption overlaps settled cards at '+w)}
  }
  await page.close();
 }
 const review=await browser.newPage({viewport:{width:1440,height:900}});
 await review.goto(new URL('/review/innovation',process.argv[2]).href);
 await review.waitForFunction(()=>Number(document.querySelector('[data-brand-needed]')&&getComputedStyle(document.querySelector('[data-brand-needed]')).opacity)>.98&&Number(document.querySelector('[data-card-exit]')?.dataset.handoffProgress)>.79,null,{timeout:35000});console.log('White section direct link passed');await review.close();
 const simple=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});await simple.goto(process.argv[2]);await simple.waitForFunction(()=>document.querySelector('[data-service-world]')?.dataset.storyStatic==='true');const paper=await simple.locator('[data-shaping-message]').evaluate(e=>getComputedStyle(e).backgroundColor);console.log('Reading layout paper',paper);assert.equal(paper,'rgb(247, 244, 239)');await simple.close();
 } finally {await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
