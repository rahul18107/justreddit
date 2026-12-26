import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

// Production page-load diagnostic. Never submits forms or calls paid providers.
const profile = resolve(`.next/performance-chrome-${process.pid}`);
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
  const errors = [];
  let receivedBytes = 0;
  socket.onmessage = event => {
    const data = JSON.parse(event.data);
    if (data.id) {
      const callback = pending.get(data.id);
      if (callback) { pending.delete(data.id); callback(data); }
    }
    if (data.method === 'Runtime.exceptionThrown') errors.push(data.params.exceptionDetails.text);
    if (data.method === 'Network.dataReceived') receivedBytes += data.params.encodedDataLength;
  };
  const send = (method, params = {}) => new Promise((done, fail) => {
    const requestId = ++id;
    const timer = setTimeout(() => { pending.delete(requestId); fail(new Error(`${method} timed out`)); }, 20000);
    pending.set(requestId, data => {
      clearTimeout(timer);
      if (data.error) fail(new Error(JSON.stringify(data.error)));
      else done(data.result);
    });
    socket.send(JSON.stringify({ id: requestId, method, params }));
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  const mobile = process.env.PERF_MOBILE === '1';
  await send('Emulation.setDeviceMetricsOverride', { width: mobile ? 390 : 1440, height: mobile ? 844 : 1050, deviceScaleFactor: 1, mobile });
  if (mobile) {
    await send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750, connectionType: 'cellular3g' });
    await send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.__lcp = null;
    new PerformanceObserver(list => { const entry = list.getEntries().at(-1); window.__lcp = {time:entry.startTime,element:entry.element?.tagName}; }).observe({type:'largest-contentful-paint',buffered:true});
  ` });
  await send('Page.navigate', { url: process.env.PERF_URL || 'http://localhost:3100' });
  await new Promise(done => setTimeout(done, Number(process.env.PERF_WAIT_MS) || 12000));
  const result = await send('Runtime.evaluate', { returnByValue: true, expression: `(() => {
    const nav=performance.getEntriesByType('navigation')[0];
    const resources=performance.getEntriesByType('resource');
    const video=document.querySelector('video');
    return {url:location.href,mobile:${mobile},readyState:document.readyState,ttfbMs:nav?.responseStart,domContentLoadedMs:nav?.domContentLoadedEventEnd,loadMs:nav?.loadEventEnd,lcp:window.__lcp,paint:performance.getEntriesByType('paint').map(e=>({name:e.name,time:e.startTime})),transferredBytes:resources.reduce((n,e)=>n+e.transferSize,0),discoveryRequests:resources.filter(e=>e.name.includes('/api/discover/')).length,video:video?{src:video.currentSrc,paused:video.paused,readyState:video.readyState}:null,largestResources:resources.map(e=>({url:new URL(e.name).pathname,bytes:e.transferSize,durationMs:Math.round(e.duration)})).sort((a,b)=>b.bytes-a.bytes).slice(0,8)};
  })()` });
  let manualPlayback;
  if (process.env.PERF_CHECK_VIDEO === '1') {
    const playback = await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, userGesture: true, expression: `(async () => {
      const video=document.querySelector('video');
      if (!video) return {available:false};
      const waitFor=async (condition,label)=>{
        const deadline=performance.now()+10000;
        while(!condition()) {
          if(performance.now()>deadline) throw new Error(label);
          await new Promise(done=>setTimeout(done,100));
        }
      };
      video.scrollIntoView({block:'center',behavior:'instant'});
      await waitFor(()=>!video.paused && video.readyState>=2,'Video did not autoplay when visible');
      await new Promise(done=>setTimeout(done,300));
      window.scrollTo({top:scrollY+video.getBoundingClientRect().bottom+100,behavior:'instant'});
      await waitFor(()=>video.paused,'Video did not pause outside the viewport');
      const pausedAt=video.currentTime;
      await new Promise(done=>setTimeout(done,400));
      if(Math.abs(video.currentTime-pausedAt)>0.1) throw new Error('Video advanced while offscreen');
      video.scrollIntoView({block:'center',behavior:'instant'});
      await waitFor(()=>!video.paused && video.currentTime>pausedAt,'Video did not resume from its paused position');
      await Promise.race([video.play(),new Promise((_,reject)=>setTimeout(()=>reject(new Error('Video playback timed out')),10000))]);
      return {available:true,autoplay:true,offscreenPause:true,resumedFromSamePosition:true,paused:video.paused,readyState:video.readyState,width:video.videoWidth,height:video.videoHeight};
    })()` });
    if (playback.exceptionDetails) throw new Error(JSON.stringify(playback.exceptionDetails));
    manualPlayback = playback.result.value;
  }
  console.log(JSON.stringify({ ...result.result.value, receivedBodyBytesIncludingStreaming: receivedBytes, manualPlayback, errors }, null, 2));
} finally {
  if (socket?.readyState === WebSocket.OPEN) socket.close();
  chrome.kill();
}
