(() => {
  let enabled = true;
  let saved = null; // ad শুরুর আগের video অবস্থা
  const clicked = new WeakMap();

  // পরিচিত skip button
  const SKIP = [
    '.ytp-ad-skip-button', '.ytp-ad-skip-button-modern', '.ytp-skip-ad-button',
    '.videoAdUiSkipButton', '.vast-skip-button', '.jw-skip.jw-skippable',
    '[aria-label^="Skip Ad" i]'
  ].join(',');

  // পরিচিত ad close button
  const CLOSE = [
    '.ytp-ad-overlay-close-button', '.ytp-ad-overlay-close-container button',
    '#dismiss-button[aria-label*="Close" i]', '[aria-label="Close ad" i]',
    '[aria-label="Close advertisement" i]', '.ad-close', '.ad-close-button',
    '.close-ad', '.ads-close'
  ].join(',');

  const SKIP_TEXT = /^(skip ads?|skip advertisement|বিজ্ঞাপন এড়িয়ে যান)\s*[>»›▶|]*$/i;
  const CLOSE_TEXT = /^(close( ad)?|×|✕|✖|x)$/i;
  // "header", "loading" এর মতো শব্দ যেন না মেলে
  const AD_NAME = /(^|[-_\s])(ad|ads|advert|advertisement|adsbygoogle)([-_\s]|$)/i;

  const visible = el => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  };

  const inAd = el => {
    for (let i = 0; el && el !== document.body && i < 5; i++, el = el.parentElement) {
      if (AD_NAME.test(`${el.id} ${el.getAttribute('class') || ''}`)) return true;
    }
    return false;
  };

  const click = el => {
    if (!visible(el) || el.disabled) return;
    if (Date.now() - (clicked.get(el) || 0) < 1500) return;
    // অন্য page এ নিয়ে যায় এমন link এ click করবে না
    const a = el.closest('a[href]');
    if (a && !/^(#|javascript:)/i.test(a.getAttribute('href'))) return;
    clicked.set(el, Date.now());
    if (window === top && location.hostname.endsWith('youtube.com') && el.matches(SKIP)) {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      // button টা screen এ দেখা গেলে তবেই আসল click
      if (el.contains(document.elementFromPoint(x, y))) {
        chrome.runtime.sendMessage({ type: 'realClick', x, y });
        return;
      }
    }
    el.click();
  };

  // YouTube: script এর click অনেক সময় কাজ করে না, তাই ad mute করে 16x চালানো হয়
  function youtube() {
    if (!location.hostname.endsWith('youtube.com')) return;
    const video = document.querySelector('.html5-video-player video');
    if (!video) return;
    if (enabled && video.closest('.html5-video-player').classList.contains('ad-showing')) {
      if (!saved) saved = { video, muted: video.muted, rate: video.playbackRate };
      video.muted = true;
      video.playbackRate = 16;
      // ad এর শেষে চলে যাও
      if (Number.isFinite(video.duration) && video.duration > 1 && video.currentTime < video.duration - 0.5) {
        video.currentTime = video.duration - 0.1;
      }
    } else if (saved) {
      saved.video.muted = saved.muted;
      saved.video.playbackRate = saved.rate;
      saved = null;
    }
  }

  function run() {
    youtube();
    if (!enabled) return;
    document.querySelectorAll(SKIP).forEach(click);
    document.querySelectorAll(CLOSE).forEach(click);
    document.querySelectorAll('button, [role="button"], [class*="skip" i], [class*="close" i]').forEach(el => {
      const text = (el.textContent || '').trim();
      const label = text || el.getAttribute('aria-label') || '';
      if (SKIP_TEXT.test(text)) click(el);
      else if (CLOSE_TEXT.test(label) && inAd(el)) click(el);
    });
  }

  chrome.storage.local.get({ enabled: true }, d => {
    enabled = d.enabled;
    setInterval(run, 500);
  });
  chrome.storage.onChanged.addListener(c => {
    if (c.enabled) { enabled = c.enabled.newValue; youtube(); }
  });
})();
