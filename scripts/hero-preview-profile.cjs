const { chromium } = require(process.env.PW_MODULE || 'playwright');
const [url, label] = process.argv.slice(2);
const loc = url.startsWith('file:');
(async () => {
 const browser = await chromium.launch({executablePath:process.env.CHROME || undefined, args:['--enable-unsafe-swiftshader']});
 try {
 for (const [device,w,h,dpr,throttle] of [['phone',390,844,2,4]]) {
  const page = await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:dpr,hasTouch:device==='phone',isMobile:device==='phone',locale:'en-CA'});
  const client=await page.context().newCDPSession(page);
  await client.send('Emulation.setCPUThrottlingRate',{rate:throttle});
  await client.send('Performance.enable'); const diagnostics=[];
  page.on('pageerror',err=>diagnostics.push(err.message));
  await page.addInitScript(()=>{window.heroLcp=0;new PerformanceObserver(list=>{for(const e of list.getEntries()){window.heroLcp=e.startTime;window.heroLcpElement=e.element?.tagName+'.'+e.element?.className}}).observe({type:'largest-contentful-paint',buffered:true})});
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:85000});
  const hero=page.locator('.lion-hero').first(); await hero.waitFor({state:'attached',timeout:30000});
  await page.waitForTimeout(loc?350:4000);
  await page.waitForFunction(()=>document.documentElement.dataset.splashComplete==='true',null,{timeout:85000});
  if(label==='no-ray-draw')await page.evaluate(()=>{for(const T of [window.WebGLRenderingContext,window.WebGL2RenderingContext]) {if (!T)continue;for(const method of ['drawArrays','drawElements']){const draw=T.prototype[method];T.prototype[method]=function(...args){if(this.canvas.closest?.('[data-hero-light-rays]')) return;return draw.apply(this,args)}}}});
  if(label==='work-hidden')await page.addStyleTag({content:'[data-opening-cards-layer]{visibility:hidden!important}'});
  if(label==='film-paused')await page.evaluate(()=>{for(const v of document.querySelectorAll('[data-opening-cards-layer] video'))v.pause();document.addEventListener('play',e=>{if(e.target instanceof HTMLVideoElement && e.target.closest('[data-opening-cards-layer]'))e.target.pause()},true)});
  const title=page.locator('#hero-heading').first();
  const box=await title.boundingBox();
  console.log('OPEN',label,device,JSON.stringify({box,initial:await page.evaluate(()=>({lcp:Math.round(window.heroLcp),lcpElement:window.heroLcpElement,scripts:document.scripts.length,graphics:[...document.querySelectorAll('.lion-hero canvas,[data-hero-light-rays] canvas')].map(c=>[c.width,c.height]),intro:document.querySelector('[data-intro-roar]')?.getAttribute('data-intro-roar')}))}));
  for(const phase of ['handoff']){
   if(phase==='exit'){await page.evaluate(()=>{if(location.protocol==='file:')document.querySelector('[data-opening-hero]').setAttribute('inert','');else window.scrollTo(0,innerHeight*3)});await page.waitForTimeout(1000);}
   const cpu=async()=>Object.fromEntries((await client.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
   const before=await cpu();
   const result=await page.evaluate(async({phase,device})=>{
    const hero=document.querySelector('.lion-hero'), times=[], rect=hero.getBoundingClientRect();
    const modes=new Set(),wordmark=hero.querySelector('[data-roar-3d]'); const start=performance.now(); let last=start,tap=-1;
    const fire=(type,x,y)=>hero.dispatchEvent(new PointerEvent(type,{bubbles:true,clientX:x,clientY:y,pointerType:device==='phone'?'touch':'mouse'}));
    return await new Promise(done=>{function tick(now){
      if(wordmark)modes.add(wordmark.dataset.roarRendering||'initial'); const t=now-start; if(last!==start)times.push(now-last);last=now;
      if(phase==='pointer' && device==='desktop')fire('pointermove',rect.left+rect.width*(.5+.37*Math.sin(t/420)),rect.top+rect.height*(.5+.24*Math.cos(t/320)));
      // Cross the authored hero-to-film fade in document space.
      if(phase==='handoff') window.scrollTo({top:innerHeight * Math.min(1,t/2100) * .85,behavior:'instant'});
      if(phase==='ripple'){const n=Math.floor(t/520);if(n!==tap){tap=n;fire('pointerdown',rect.left+rect.width*(.2+.22*(n%3)),rect.top+rect.height*.5);}}
      if(t<2400){requestAnimationFrame(tick);return}
      if(phase==='pointer')hero.dispatchEvent(new PointerEvent('pointerleave'));
      const sorted=times.slice().sort((a,b)=>a-b);
      done({roarModes:[...modes],elapsed:t,frames:times.length,p95:Math.round(sorted[Math.floor(sorted.length*.95)]*10)/10,over33:times.filter(t=>t>33.5).length, inert:!!hero.closest('[inert]'),rayPixels:(()=>{const c=document.querySelector('[data-hero-light-rays] canvas');return c?c.width*c.height:0})()});
    }requestAnimationFrame(tick)});
   },{phase,device});
   const after=await cpu();
   const report={label,device,phase,...result,jsMsPerSecond:+((after.ScriptDuration-before.ScriptDuration)*1e6/result.elapsed).toFixed(1),taskMsPerSecond:+((after.TaskDuration-before.TaskDuration)*1e6/result.elapsed).toFixed(1)};
   console.log('PROFILE',JSON.stringify(report));await page.waitForTimeout(450);
  }
  console.log('ERRORS',device,JSON.stringify(diagnostics.slice(0,3)));await page.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err.message);process.exit(1)});
