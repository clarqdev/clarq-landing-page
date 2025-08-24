// colorScroll.js - iOS-Safe Color Scroll + Manual Fallback + On-Device Debug

/* ---------- Core utilities ---------- */
const rootStyle = document.documentElement.style;
const setVars = (vars) => { 
  // Batch DOM updates for better performance
  const entries = Object.entries(vars);
  if (entries.length > 0) {
    for (const [k,v] of entries) {
      rootStyle.setProperty(k, v);
    }
  }
};
const clamp = (x, a=0, b=1) => Math.min(b, Math.max(a, x));
const lerp  = (a, b, t) => Math.round(a + (b - a) * t);

const getScroller = () => document.scrollingElement || document.documentElement;

/* Prefer visual viewport for stable vh on iOS toolbars */
const vh = () => (window.visualViewport?.height ?? window.innerHeight) / 100;

/* Ensure required DOM - ultimate smoothness */
const ensureProxy = () => {
  let el = document.getElementById('color-proxy');
  if (!el) {
    el = document.createElement('div');
    el.id = 'color-proxy';
    // Ultimate smoothness height
    el.style.height = '150vh';
    el.style.position = 'absolute';
    el.style.top = '0';
    el.style.left = '0';
    el.style.width = '1px';
    el.style.pointerEvents = 'none';
    el.style.visibility = 'hidden';
    document.body.appendChild(el);
  }
  return el;
};

/* Release intro overlay so scroll reaches page */
const releaseIntroOverlay = () => {
  const intro = document.querySelector('.intro');
  if (intro && !intro.classList.contains('done')) {
    intro.classList.add('done'); // CSS must set pointer-events:none; touch-action:auto
  }
};

/* Check if intro animation is complete */
const isIntroComplete = () => {
  const intro = document.querySelector('.intro');
  return intro && intro.classList.contains('started');
};

/* ---------- Phase math (in px, derived from vh at runtime) ---------- */
const computePhases = () => {
  const V = vh(); // 1vh in px
  return {
    p1Start: 0,
    p1Len:   6 * V, // Reduced from 8vh to 6vh for faster transition
    p2Start: 80 * V, // Reduced from 95vh to 80vh for earlier second phase
    p2Len:   20 * V  // Reduced from 30vh to 20vh for faster second transition
  };
};

/* ---------- Color evaluators ---------- */
const evalPhase1 = (t) => {
  const bg = `rgb(${lerp(228,0,t)}, ${lerp(228,0,t)}, ${lerp(228,0,t)})`;
  const ink = `rgb(${lerp(17,255,t)}, ${lerp(17,255,t)}, ${lerp(17,255,t)})`;
  return { bg, ink, inkRgb: `${lerp(17,255,t)}, ${lerp(17,255,t)}, ${lerp(17,255,t)}` };
};
const evalPhase2 = (t) => {
  const bg = `rgb(${lerp(0,33,t)}, ${lerp(0,33,t)}, ${lerp(0,33,t)})`;
  return { bg };
};

/* ---------- On-screen debug HUD (for iPhone) ---------- */
const mountHUD = () => {
  // Disable HUD for maximum performance - enable only for debugging
  const DEBUG_MODE = false; // Set to true to enable HUD
  
  if (!DEBUG_MODE) {
    return () => {}; // No-op function
  }
  
  let hud = document.getElementById('dbg');
  if (!hud) {
    hud = document.createElement('div');
    hud.id = 'dbg';
    hud.style.cssText = 'position:fixed;bottom:8px;left:8px;font:12px ui-monospace,monospace;background:rgba(0,0,0,.6);color:#fff;padding:6px 8px;border-radius:8px;z-index:9999;transform:translateZ(0);';
    hud.textContent = 'init…';
    document.body.appendChild(hud);
  }
  
  let lastUpdate = 0;
  const UPDATE_THROTTLE = 200; // Update HUD at most 5fps for performance
  
  return (data) => { 
    const now = performance.now();
    if (now - lastUpdate >= UPDATE_THROTTLE) {
      hud.textContent = data;
      lastUpdate = now;
    }
  };
};

/* ---------- Ultimate smoothness driver - mathematical perfection ---------- */
const startManualDriver = () => {
  const scroller = getScroller();
  let lastY = -1;
  let lastColorIndex = -1;
  
  // Ultimate smoothness configuration
  const vh = window.innerHeight;
  
  // Cached references for instant performance
  const style = document.documentElement.style;
  
  // Mathematical smoothing functions
  const smoothstep = (t) => t * t * (3 - 2 * t);
  const smootherstep = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const smootheststep = (t) => t * t * t * t * (t * (t * (t * -20 + 70) - 84) + 35);
  
  // Ultra-high precision color lookup table (10,000 colors)
  const colorLookup = [];
  
  // Generate 10,001 ultra-precise colors
  for (let i = 0; i <= 10000; i++) {
    const t = i / 10000; // Ultra-fine granularity
    
    // Calculate scroll position in viewport heights
    const scrollVh = t * 100; // 0 to 100vh equivalent
    
    let bg, fg;
    
    if (scrollVh <= 15) {
      // Phase 1: grey to black (0-15vh) with triple smoothing
      const phaseT = scrollVh / 15;
      const smoothT = smootheststep(phaseT);
      bg = Math.round(228 + (0 - 228) * smoothT);
      fg = Math.round(17 + (255 - 17) * smoothT);
    } else if (scrollVh >= 55 && scrollVh <= 75) {
      // Phase 2: black to charcoal (55vh-75vh) with triple smoothing  
      const phaseT = (scrollVh - 55) / 20;
      const smoothT = smootheststep(phaseT);
      bg = Math.round(0 + (33 - 0) * smoothT);
      fg = 255;
    } else if (scrollVh > 15 && scrollVh < 55) {
      // Between phases: solid black
      bg = 0;
      fg = 255;
    } else if (scrollVh > 75) {
      // After phase 2: solid charcoal
      bg = 33;
      fg = 255;
    } else {
      // Before phase 1: initial grey
      bg = 228;
      fg = 17;
    }
    
    colorLookup.push({
      bg: `rgb(${bg},${bg},${bg})`,
      fg: `rgb(${fg},${fg},${fg})`,
      rgb: `${fg},${fg},${fg}`
    });
  }

  const tick = () => {
    const y = scroller.scrollTop;
    
    // Update on every single pixel change
    if (y !== lastY) {
      // Calculate ultra-precise color index
      const maxScrollHeight = Math.max(1, document.body.scrollHeight - vh);
      const scrollRatio = Math.min(1, Math.max(0, y / maxScrollHeight));
      const preciseIndex = Math.round(scrollRatio * 10000);
      const colorIndex = Math.min(10000, Math.max(0, preciseIndex));
      
      // Only update DOM if color actually changed
      if (colorIndex !== lastColorIndex) {
        const currentColors = colorLookup[colorIndex];
        
        // Instant color update with batched DOM writes for perfect synchronization
        style.setProperty('--bg', currentColors.bg);
        style.setProperty('--ink', currentColors.fg);
        style.setProperty('--ink-rgb', currentColors.rgb);
        
        lastColorIndex = colorIndex;
      }
      
      lastY = y;
    }
    
    // Ultra-high frame rate scheduling
    requestAnimationFrame(tick);
  };

  // Initialize with precise first color
  style.setProperty('--bg', colorLookup[0].bg);
  style.setProperty('--ink', colorLookup[0].fg);
  style.setProperty('--ink-rgb', colorLookup[0].rgb);
  
  tick();
};

/* ---------- Lightweight ScrollTrigger driver ---------- */
const startScrollTriggerDriver = () => {
  const log = mountHUD();
  
  // Check if GSAP and ScrollTrigger are available
  if (!window.gsap || !window.ScrollTrigger) {
    console.warn('GSAP/ScrollTrigger not available, using manual driver');
    startManualDriver();
    return;
  }
  
  const ScrollTrigger = window.ScrollTrigger;
  const style = document.documentElement.style;
  const vh = window.innerHeight;

  // Ultra-simple triggers - minimal config for mobile performance
  ScrollTrigger.create({
    trigger: document.body,
    start: 'top top',
    end: () => '+=' + (vh * 0.06),
    scrub: 0.1, // Less aggressive scrub for mobile
    onUpdate: (self) => {
      const t = self.progress;
      const val = Math.round(228 * (1 - t));
      const fg = Math.round(17 + 238 * t);
      style.setProperty('--bg', `rgb(${val},${val},${val})`);
      style.setProperty('--ink', `rgb(${fg},${fg},${fg})`);
      style.setProperty('--ink-rgb', `${fg},${fg},${fg}`);
    }
  });

  ScrollTrigger.create({
    trigger: document.body,
    start: () => vh * 0.80,
    end: () => '+=' + (vh * 0.20),
    scrub: 0.1,
    onUpdate: (self) => {
      const t = self.progress;
      const val = Math.round(33 * t);
      style.setProperty('--bg', `rgb(${val},${val},${val})`);
    }
  });

  // Simple fallback after 2 seconds if ScrollTrigger doesn't work
  setTimeout(() => {
    if (document.documentElement.style.getPropertyValue('--bg') === '') {
      console.warn('ScrollTrigger not working, switching to manual');
      startManualDriver();
    }
  }, 2000);
};

/* ---------- Mobile-optimized boot ---------- */
export function initColorScroll() {
  console.log('📱 Mobile-optimized color scroll starting...');
  
  // Mobile-specific optimizations
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    // Mobile device detected - use ultra-optimized settings
    console.log('📱 Mobile device detected - applying optimizations');
    
    // Disable any potential scroll blockers
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    
    // Ensure touch scrolling is enabled
    document.body.style.webkitOverflowScrolling = 'touch';
    document.documentElement.style.webkitOverflowScrolling = 'touch';
  }
  
  // Always use manual driver for maximum mobile performance
  startManualDriver();
}

// Auto-initialize if this script is loaded directly
if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initColorScroll);
  } else {
    initColorScroll();
  }
}
