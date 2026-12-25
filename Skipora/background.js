// YouTube tab এ আসল mouse click পাঠায়
const busy = new Set();

chrome.runtime.onMessage.addListener((msg, sender) => {
  const tabId = sender.tab?.id;
  if (msg.type !== 'realClick' || !tabId || busy.has(tabId)) return;
  busy.add(tabId);
  realClick({ tabId }, msg.x, msg.y)
    .catch(e => console.warn('Real click failed:', e.message))
    .finally(() => busy.delete(tabId));
});

async function realClick(target, x, y) {
  await chrome.debugger.attach(target, '1.3');
  try {
    const send = (type, extra) => chrome.debugger.sendCommand(
      target, 'Input.dispatchMouseEvent', { type, x, y, ...extra });
    await send('mouseMoved');
    await send('mousePressed', { button: 'left', clickCount: 1 });
    await send('mouseReleased', { button: 'left', clickCount: 1 });
  } finally {
    await chrome.debugger.detach(target);
  }
}

// Toolbar icon: apnar SVG theke neya shape
const SHAPES = ["M450,548.22v216.55c0,64.47-52.26,116.72-116.72,116.72H293.3c-4.58,0-8.3-3.72-8.3-8.3v-93.4c0-4.58,3.72-8.3,8.3-8.3 h9.38c20.61,0,37.32-16.71,37.32-37.32V578.82c0-20.61-16.71-37.32-37.32-37.32H147.32c-20.61,0-37.32,16.71-37.32,37.32v155.36 c0,20.61,16.71,37.32,37.32,37.32h9.38c4.58,0,8.3,3.72,8.3,8.3v93.4c0,4.58-3.72,8.3-8.3,8.3h-39.97 C52.26,881.5,0,829.24,0,764.78V548.22C0,483.76,52.26,431.5,116.72,431.5h216.55C397.74,431.5,450,483.76,450,548.22z", "M550,764.78V548.22c0-64.47,52.26-116.72,116.72-116.72h39.97c4.58,0,8.3,3.72,8.3,8.3v93.4c0,4.58-3.72,8.3-8.3,8.3h-9.38 c-20.61,0-37.32,16.71-37.32,37.32v155.36c0,20.61,16.71,37.32,37.32,37.32h155.36c20.61,0,37.32-16.71,37.32-37.32V578.82 c0-20.61-16.71-37.32-37.32-37.32h-9.38c-4.58,0-8.3-3.72-8.3-8.3v-93.4c0-4.58,3.72-8.3,8.3-8.3h39.97 c64.47,0,116.72,52.26,116.72,116.72v216.55c0,64.47-52.26,116.72-116.72,116.72H666.72C602.26,881.5,550,829.24,550,764.78z", "M845.24,390.5H741.26c-12.44-36.23-33.07-69.43-60.95-97.31C632.15,245.02,568.11,218.5,500,218.5 s-132.15,26.52-180.31,74.69c-27.88,27.88-48.51,61.08-60.95,97.31H154.76c37.37-156.02,177.76-272,345.24-272 S807.87,234.48,845.24,390.5z"];

function frame(size, green, red) {
  const c = new OffscreenCanvas(size, size).getContext('2d');
  c.scale(size / 1000, size / 1000);
  c.globalAlpha = green; c.fillStyle = '#00A500'; c.fillRect(101, 527, 245, 245);
  c.globalAlpha = red;   c.fillStyle = '#CC0000'; c.fillRect(646, 541, 245, 245);
  c.globalAlpha = 1;     c.fillStyle = '#000';
  SHAPES.forEach(d => c.fill(new Path2D(d)));
  return c.getImageData(0, 0, size, size);
}

const draw = (green, red) => chrome.action.setIcon({
  imageData: { 16: frame(16, green, red), 32: frame(32, green, red) }
});

let run = 0;
async function showState(on, animate) {
  const id = ++run;
  const steps = animate ? 12 : 1;
  for (let i = 1; i <= steps; i++) {
    if (id !== run) return;
    const t = i / steps;
    // puraton colour fade out, notun colour fade in
    await draw(on ? t : 1 - t, on ? 1 - t : t);
    if (animate) await new Promise(r => setTimeout(r, 35));
  }
  if (id === run) await chrome.action.setTitle({ title: 'Skipora: ' + (on ? 'ON' : 'OFF') });
}

const getState = () => chrome.storage.local.get({ enabled: true });

chrome.action.onClicked.addListener(async () => {
  const { enabled } = await getState();
  await chrome.storage.local.set({ enabled: !enabled });
  await showState(!enabled, true);
});

const restore = async () => showState((await getState()).enabled, false);
chrome.runtime.onStartup.addListener(restore);
chrome.runtime.onInstalled.addListener(restore);
