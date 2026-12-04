const {chromium}=require(process.env.PW_MODULE||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');const out='/tmp/acty-results';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN || undefined,args:['--enable-unsafe-swiftshader']});
 try{
 for(const mode of (process.argv[3]?[process.argv[3]]:['desktop','portrait','reduced','no-webgl'])){
  const phone=mode==='portrait'||mode==='reduced', w=phone?390:1440,h=phone?844:900;
  const page=await browser.newPage({viewport:{width:w,height:h},isMobile:phone,hasTouch:phone,reducedMotion:mode==='reduced'?'reduce':'no-preference'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(mode=>{
    window.draws=[];window.releases=0;window.assetState=[];
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(name,...args){if(mode==='no-webgl'&&/^webgl/.test(name)&&this.closest('[data-acty-reveal]'))return null;return get.call(this,name,...args)};
    for(const ctor of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){
      if(!ctor)continue;const raw=ctor.prototype.drawArrays;
      ctor.prototype.drawArrays=function(...args){
        const result=raw.apply(this,args);const host=this.canvas.closest?.('[data-acty-reveal]');
        if(host){const gl=this;const buf=new Uint8Array(4);let max=0,min=255;for(const x of [.2,.45,.75])for(const y of [.2,.5,.75]){gl.readPixels(Math.floor(x*gl.drawingBufferWidth),Math.floor(y*gl.drawingBufferHeight),1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf);max=Math.max(max,...buf.slice(0,3));min=Math.min(min,...buf.slice(0,3))}
          const pr=gl.getParameter(gl.CURRENT_PROGRAM),u=gl.getUniform(pr,gl.getUniformLocation(pr,'uTransition'));window.draws.push({kind:host.dataset.actyReveal,p:u,max,min,angle:gl.getUniform(pr,gl.getUniformLocation(pr,'uAngle')),ratio:gl.getUniform(pr,gl.getUniformLocation(pr,'uRatio')),w:gl.drawingBufferWidth,h:gl.drawingBufferHeight});}
        return result;
      };
    }
  },mode);
  await page.goto(process.argv[2],{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.splashComplete==='true',null,{timeout:85000});
  const go=async(sel,p)=>{await page.evaluate(([sel,p])=>{const b=document.querySelector(sel).getBoundingClientRect();const top=scrollY+b.top-(sel==='[data-card-exit]'?innerHeight-p*(b.height+innerHeight):innerHeight*1.1*(1-p));window.scrollTo({top,behavior:'instant'})},[sel,p]);await page.waitForTimeout(300)};
  if(mode==='reduced'){await page.locator('#selected-work').evaluate(el=>el.scrollIntoView());await page.waitForTimeout(400);assert.equal(await page.locator('[data-acty-reveal]').count(),0);assert.ok(await page.locator('[data-gallery-stage]').count());console.log('PASS reduced motion');await page.close();continue;}
  const cdp=await page.context().newCDPSession(page);
  for(const [kind,sel,warm,mid,end] of [['cards','[data-card-exit]',.814,.875,.98],['gallery','[data-gallery-runway]',.54,.76,.985]]){
    if(kind==='gallery'){await go(sel,.015);await page.waitForTimeout(1250);}
    await go(sel,warm);
    if(mode!=='no-webgl' && kind==='gallery'){
      await page.waitForFunction(()=>document.querySelector('[data-service-content]')?.dataset.serviceLoading==='false');
      await page.waitForTimeout(1000);
      await page.waitForFunction(()=>{const list=document.querySelector('[data-persistent-card][data-position=center]')?.querySelectorAll('[data-media-layer]');const v=list?.[list.length-1]?.querySelector('video');return !v || v.error || (v.readyState>=2 && v.currentTime>.05)},null,{timeout:10000}).catch(()=>{});
    }
    const v=await page.evaluate(()=>{const layers=document.querySelectorAll('[data-persistent-card][data-position=center] [data-media-layer]');const v=layers[layers.length-1]?.querySelector('video');if(!v)return null;window.checkedVideo=v;return {time:v.currentTime,playing:!v.paused && v.readyState>=2,src:v.currentSrc,error:v.error?.message,ready:v.readyState}});
    await page.screenshot({path:out+'/'+mode+'-'+kind+'-out.png'});
    const layout=await page.locator(sel).evaluate(e=>e.offsetHeight);
    const delta=await page.locator(sel).evaluate((e,args)=>(args.mid-args.warm)*(args.kind==='cards'?e.offsetHeight+innerHeight:innerHeight*1.1),{mid,warm,kind});
    if(phone){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:195,y:640}]});for(let i=1;i<=12;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:195,y:640-Math.min(delta,480)*i/12}]});await page.waitForTimeout(35)}await page.waitForTimeout(140);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    else await page.mouse.wheel(0,delta);
    await page.waitForTimeout(500);
    if(mode!=='no-webgl'){const n=await page.evaluate(kind=>draws.filter(d=>d.kind===kind).length,kind);console.log('GESTURE',mode,kind,n);}
    await go(sel,mid);
    if(mode==='no-webgl'){await page.waitForTimeout(1200);assert.equal(await page.locator('[data-acty-reveal]:visible').count(),0);await go(sel,end);continue;}
    try {await page.waitForFunction(k=>draws.some(d=>d.kind===k&&d.p>.15&&d.p<.85),kind,{timeout:14000})}catch(err){console.log('DIAG',await page.evaluate(()=>({mode:document.querySelector('[data-service-world]')?.dataset,layer:document.querySelector('[data-acty-reveal]')?.outerHTML.slice(0,400),p:document.querySelector('[data-card-exit]')?.dataset,g:document.querySelector('[data-gallery-stage]')?.dataset,imgs:[...document.querySelectorAll('[data-persistent-card][data-position=center] img,[data-gallery-index="0"] img')].map(e=>[e.currentSrc,e.naturalWidth]),errs:window.draws.slice(-2)})));throw err}
    await page.screenshot({path:out+'/'+mode+'-'+kind+'-mid.png'});
    const sample=await page.evaluate(k=>draws.filter(d=>d.kind===k).at(-1),kind);console.log('MID',mode,JSON.stringify(sample));assert.ok(sample.max>16 && Math.abs(sample.angle-.8)<.001 && Math.abs(sample.ratio-sample.w/sample.h)<.001);
    if(kind==='gallery')assert.ok(v?.playing,'A site video must be playing before checking its clock: '+JSON.stringify(v));
    if(kind==='gallery'&&v){const live=await page.evaluate(()=>({same:window.checkedVideo.isConnected && !!window.checkedVideo.closest('[data-persistent-card][data-position=center]'),time:window.checkedVideo.currentTime,paused:window.checkedVideo.paused,src:window.checkedVideo.currentSrc}));console.log('VIDEO',mode,JSON.stringify({before:v,mid:live}));assert.ok(live.same && (!v.src || live.src===v.src));if(v.playing)assert.ok(!live.paused && live.time!==v.time);}
    assert.equal(await page.locator(sel).evaluate(e=>e.offsetHeight),layout,'Runway height stays fixed');
    const stats=await page.evaluate(k=>draws.filter(d=>d.kind===k),kind);assert.ok(stats.every(d=>d.max>8),'A sampled frame went black');
    if(phone){await page.touchscreen.tap(8,h-12);await page.touchscreen.tap(8,h-12);}
    else {await page.mouse.click(8,h-12);await page.mouse.click(8,h-12);}
    await go(sel,end);await page.screenshot({path:out+'/'+mode+'-'+kind+'-in.png'});
    const prev=await page.evaluate(()=>draws.length);await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>draws.length),prev);
    await go(sel,mid);await page.waitForFunction(k=>document.querySelector('[data-acty-reveal="'+k+'"]')?.dataset.backend,kind);
    await go(sel,end);assert.equal(await page.locator('[data-acty-reveal]').count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  }
  console.log('PASS',mode,'page errors',JSON.stringify(errors));assert.deepEqual(errors,[]);await page.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
