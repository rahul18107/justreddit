import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

// Checks navigation and signup with mocked responses; never creates a signup.
const base = process.env.SITE_CHECK_URL || 'http://localhost:3100';
const baseline = process.env.SITE_CHECK_BASELINE === '1';
const profile = resolve(`.next/site-check-chrome-${process.pid}`);
await mkdir(profile, { recursive: true });
const chrome = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
let socket;
try {
  const browserUrl = await new Promise((done, fail) => {
    let output = '';
    const timer = setTimeout(() => fail(new Error('Chrome startup timed out')), 15000);
    chrome.stderr.on('data', chunk => {
      output += chunk;
      const match = output.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) { clearTimeout(timer); done(match[1]); }
    });
    chrome.on('error', error => { clearTimeout(timer); fail(error); });
  });
  const tabs = await (await fetch(`http://127.0.0.1:${new URL(browserUrl).port}/json/list`)).json();
  socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  let id = 0;
  const pending = new Map();
  const exceptions = [];
  socket.onmessage = event => {
    const data = JSON.parse(event.data);
    if (data.id) pending.get(data.id)?.(data);
    if (data.method === 'Runtime.exceptionThrown') exceptions.push(data.params.exceptionDetails.text);
  };
  const send = (method, params = {}) => new Promise((done, fail) => {
    const requestId = ++id;
    const timer = setTimeout(() => { pending.delete(requestId); fail(new Error(`${method} timed out`)); }, 20000);
    pending.set(requestId, data => {
      clearTimeout(timer); pending.delete(requestId);
      if (data.error) fail(new Error(JSON.stringify(data.error)));
      else done(data.result);
    });
    socket.send(JSON.stringify({ id: requestId, method, params }));
  });
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const until = async expression => {
    const deadline = Date.now() + 12000;
    while (Date.now() < deadline) {
      if (await evaluate(expression)) return;
      await new Promise(done => setTimeout(done, 100));
    }
    throw new Error(`Timed out: ${expression}`);
  };
  const click = async selector => {
    const point = await evaluate(`(() => { const el=document.querySelector(${JSON.stringify(selector)}); const r=el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...point });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...point });
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.__longTasks=[];
    new PerformanceObserver(list=>window.__longTasks.push(...list.getEntries().map(e=>Math.round(e.duration)))).observe({type:'longtask',buffered:true});
  ` });
  const measurements = [];
  for (const width of [1440, 390]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: width === 390 ? 844 : 1050, deviceScaleFactor: 1, mobile: width === 390 });
    await send('Emulation.setTouchEmulationEnabled', { enabled: width === 390 });
    await send('Page.navigate', { url: base });
    await until(`document.readyState==='complete' && Boolean(document.querySelector('#waitlist-email'))`);
    await until(`Object.keys(document.querySelector('header a[href="#waitlist"]')).some(k=>k.startsWith('__reactProps'))`);
    await evaluate('document.fonts.ready');
    await new Promise(done => setTimeout(done, 300));
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, 'No horizontal overflow');
    for (const selector of ['header a[href="#waitlist"]', '.liquid-morph-button--hero', '.brand-bento .pricing-cta', '.creator-bento .pricing-cta']) {
      await evaluate(`document.activeElement?.blur(); document.querySelector(${JSON.stringify(selector)}).scrollIntoView({behavior:'instant',block:'center'})`);
      await click(selector);
      await new Promise(done => setTimeout(done, baseline ? 1800 : 100));
      const state = await evaluate(`(() => { const r=document.querySelector('#waitlist-email').getBoundingClientRect(); return {hash:location.hash,scrollY:Math.round(scrollY),sectionTop:Math.round(document.querySelector('#waitlist').getBoundingClientRect().top),emailVisible:r.top>=64 && r.bottom<=innerHeight,role:document.querySelector('input[name="role"]:checked').value,focused:document.activeElement.id,longTasks:window.__longTasks}; })()`);
      measurements.push({ width, selector, ...state });
      if (!baseline) {
        assert.equal(state.hash, '#waitlist');
        assert.equal(state.emailVisible, true, `${width}px ${selector}: email must be visible after click`);
        assert.equal(state.role, selector.includes('creator-bento') ? 'creator' : 'brand');
        if (width !== 390) assert.equal(state.focused, 'waitlist-email');
        else assert.notEqual(state.focused, 'waitlist-email', 'Do not open the touch keyboard automatically');
      }
    }
    if (!baseline) {
      // No real signup or provider calls: exercise failure recovery, then success.
      await evaluate(`(() => { window.__signupCalls=0; const original=fetch; window.fetch=(url,options)=>{if(url!=='/api/waitlist')return original(url,options); window.__signupCalls++; return Promise.resolve(new Response(JSON.stringify(window.__signupCalls===1?{error:'Please try again.'}:{success:true}),{status:window.__signupCalls===1?503:200,headers:{'Content-Type':'application/json'}}));}; })()`);
      await evaluate(`document.querySelector('#waitlist-email').focus()`);
      await send('Input.insertText', { text: 'browser-check@example.com' });
      await evaluate(`document.querySelector('.waitlist-signup').requestSubmit()`);
      await until(`Boolean(document.querySelector('.waitlist-signup [role="alert"]'))`);
      assert.equal(await evaluate(`document.querySelector('.waitlist-signup button[type="submit"]').disabled`), false);
      await evaluate(`document.querySelector('.waitlist-signup').requestSubmit()`);
      await until(`document.querySelector('.waitlist-signup [role="status"]')?.textContent.includes("You're on the waitlist")`);
      assert.equal(await evaluate('window.__signupCalls'), 2);
    }
  }
  if (!baseline) {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await send('Page.navigate', { url: `${base}/?role=creator#waitlist` });
    await until(`document.querySelector('input[name="role"]:checked')?.value==='creator'`);
    await evaluate('document.fonts.ready');
    await until(`document.querySelector('#waitlist').getBoundingClientRect().top < innerHeight`);
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('html')).scrollBehavior`), 'auto');
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('h1')).animationName`), 'none');
    assert.equal(await evaluate(`document.querySelector('video').paused`), true);
    await send('Emulation.setScriptExecutionDisabled', { value: true });
    await send('Page.navigate', { url: base });
    await until(`document.readyState==='complete' && Boolean(document.querySelector('header a[href="#waitlist"]'))`);
    await click('header a[href="#waitlist"]');
    await until(`location.hash==='#waitlist'`);
    assert.equal(await evaluate(`document.querySelector('#waitlist').getBoundingClientRect().top < innerHeight`), true, 'Native anchor works without JavaScript');
    await send('Emulation.setScriptExecutionDisabled', { value: false });
  }
  assert.deepEqual(exceptions, []);
  console.log(JSON.stringify({ passed: !baseline, measurements, exceptions, realSignups: 0 }, null, 2));
} finally {
  if (socket?.readyState === WebSocket.OPEN) socket.close();
  chrome.kill();
}
