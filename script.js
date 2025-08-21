(function(){
  const intro = document.getElementById('intro');
  const brand = document.getElementById('brand');
  const veil = document.getElementById('invert-veil');

  let handedOff = false;
  let clarqAnimationComplete = false;
  let started = false;

  // --- smooth scroll-driven color inversion (light -> dark) -----------------
  // Start/end grayscale targets (RGB). Start near #e4e4e4 and #111 to pure black/white
  const START_BG_R = 228, START_BG_G = 228, START_BG_B = 228; // Light grey
  const START_INK = 17;
  const END_BG_R = 0, END_BG_G = 0, END_BG_B = 0; 
  const END_INK = 255;

  // Second transition: Black → Your New Color
  const SECOND_START_R = 0, SECOND_START_G = 0, SECOND_START_B = 0;  // Start from black
  const SECOND_END_R = 33, SECOND_END_G = 33, SECOND_END_B = 33;    // Dark charcoal gray
  const SECOND_START_INK = 255, SECOND_END_INK = 255;               // Keep text white


  // GSAP-driven scroll expansion (initialized after start)

  function centerX(rect){ return rect.left + rect.width / 2; }

  // Seamless handoff with pixel-perfect compensation:
  // 1) Measure brand center in viewport coords.
  // 2) Demote intro to normal section and switch brand to absolute.
  // 3) Measure new center and set --handoff-dx so the visual position
  //    (every letter) stays exactly where the animation ended.
  function handOffToSection(){
    if (handedOff) return;
    handedOff = true;

    const before = brand.getBoundingClientRect();
    const beforeCx = centerX(before);

    // Demote overlay to a 100vh in-flow section
    intro.style.position = 'relative';
    intro.style.inset = '';
    intro.style.height = '100vh';
    intro.style.background = 'transparent';
    intro.style.cursor = 'default';
    intro.style.zIndex = '0';
    intro.style.pointerEvents = 'none';
    intro.style.width = '100vw'; // match fixed phase width

    // Switch brand to absolute inside intro (same top/left)
    brand.style.position = 'absolute';
    brand.style.top = '50%';
    brand.style.left = '50%';

    // Next frame: measure and compensate any delta
    requestAnimationFrame(()=>{
      const after = brand.getBoundingClientRect();
      const afterCx = centerX(after);
      const dx = Math.round((beforeCx - afterCx) * 1000) / 1000; // subpixel-precise
      brand.style.setProperty('--handoff-dx', dx + 'px');

      // Keep the scroll hint visible for dynamic expansion during scroll
    });
  }

  function startExperience(){
    if (started) return;
    started = true;
    intro.classList.add('started');

    // Show scroll cue with same timing as "BASED IN TORONTO"
    setTimeout(() => {
      const scrollCue = document.querySelector('#scrollCue');
      if (scrollCue) {
        scrollCue.classList.add('fade-in');
      }
    }, 200); // Same .2s delay as location text

    setTimeout(()=>{ clarqAnimationComplete = true; }, 1100); // Mark animation complete
    setTimeout(handOffToSection, 1100);
  }

  function onScroll(){
    // If user scrolls before clicking, auto-start experience
    if (!started && window.scrollY > 0) startExperience();
    // Handle first scroll for handoff
    if (window.scrollY > 8) handOffToSection();
  }


  // Mobile detection
  function isMobile() {
    // Prefer UA Client Hints when available (Chrome/Edge/Android)
    const uaData = navigator.userAgentData;
    if (uaData && typeof uaData.mobile === 'boolean') {
      return uaData.mobile;
    }

    const ua = navigator.userAgent || '';
    const hasTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || navigator.msMaxTouchPoints > 0;
    const coarsePointer = window.matchMedia ? window.matchMedia('(pointer: coarse)').matches : false;
    const noHover = window.matchMedia ? window.matchMedia('(hover: none)').matches : false;

    // iPadOS can masquerade as macOS; detect via touch capability on MacIntel
    const isIPadOS = hasTouch && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;

    // Classic UA fallbacks
    const isMobileUA = /Android|iPhone|iPod|IEMobile|Opera Mini/i.test(ua);
    const isTabletUA = /iPad|Tablet|PlayBook|Kindle|Silk/i.test(ua);

    // Size heuristic as last resort to avoid desktop false-positives
    const isNarrow = Math.min(window.innerWidth || 0, window.innerHeight || 0) <= 815;

    return isIPadOS
      || isMobileUA
      || isTabletUA
      || ((hasTouch || coarsePointer || noHover) && isNarrow);
  }

  // Throttle utility for performance
  function throttle(func, limit) {
    let inThrottle;
    return function() {
      const args = arguments;
      const context = this;
      if (!inThrottle) {
        func.apply(context, args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    }
  }

  // Mobile viewport height fix - handle address bar showing/hiding
  function initMobileViewportFix() {
    if (!isMobile()) return;
    
    // Set initial viewport height
    const setVh = () => {
      const vh = window.innerHeight * 0.01;
      document.documentElement.style.setProperty('--vh', `${vh}px`);
    };
    
    setVh();
    
    // Update on resize (when address bar shows/hides)
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        setVh();
        // Refresh ScrollTrigger after viewport change
        if (window.ScrollTrigger) {
          window.ScrollTrigger.refresh();
        }
      }, 100);
    }, { passive: true });
  }

  // First color transition - Light Grey → Black
  function initGsapColor(){
    if (!window.gsap || !window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    
    // Mobile-optimized settings
    const mobile = isMobile();
    const scrubValue = mobile ? 0.3 : 0.1; // Slower scrub for mobile
    const refreshRate = mobile ? 60 : 30; // Lower refresh rate for mobile
    
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: document.documentElement,
        start: 'top top',
        end: () => '+=' + (window.innerHeight * 0.08), // 8% of viewport for transition
        scrub: scrubValue,
        invalidateOnRefresh: true,
        refreshPriority: mobile ? -1 : 0, // Lower priority on mobile
        onUpdate: (self) => {
          const t = self.progress;
          const bgR = Math.round(START_BG_R + (END_BG_R - START_BG_R) * t);
          const bgG = Math.round(START_BG_G + (END_BG_G - START_BG_G) * t);
          const bgB = Math.round(START_BG_B + (END_BG_B - START_BG_B) * t);
          const fg = Math.round(START_INK + (END_INK - START_INK) * t);
          
          const bgColor = `rgb(${bgR}, ${bgG}, ${bgB})`;
          const fgColor = `rgb(${fg}, ${fg}, ${fg})`;
          
          document.documentElement.style.setProperty('--bg', bgColor);
          document.documentElement.style.setProperty('--ink', fgColor);
          document.documentElement.style.setProperty('--ink-rgb', `${fg}, ${fg}, ${fg}`);
          document.documentElement.style.backgroundColor = bgColor;
          document.documentElement.style.color = fgColor;
          document.body.style.backgroundColor = bgColor;
          document.body.style.color = fgColor;
        }
      }
    });
    
    tl.to({}, { duration: 1 });
  }

  // Second color transition - add this as a separate function
  function initSecondColorTransition(){
    if (!window.gsap || !window.ScrollTrigger) return;
    
    // Mobile-optimized settings
    const mobile = isMobile();
    const scrubValue = mobile ? 0.3 : 0.1; // Slower scrub for mobile
    
    const tl2 = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: document.documentElement,
        start: () => window.innerHeight * 0.95, 
        end: () => '+=' + (window.innerHeight * 0.3), 
        scrub: scrubValue,
        invalidateOnRefresh: true,
        refreshPriority: mobile ? -1 : 0, // Lower priority on mobile
        onUpdate: (self) => {
          const t = self.progress;
          const bgR = Math.round(SECOND_START_R + (SECOND_END_R - SECOND_START_R) * t);
          const bgG = Math.round(SECOND_START_G + (SECOND_END_G - SECOND_START_G) * t);
          const bgB = Math.round(SECOND_START_B + (SECOND_END_B - SECOND_START_B) * t);
          const fg = Math.round(SECOND_START_INK + (SECOND_END_INK - SECOND_START_INK) * t);
          
          const bgColor = `rgb(${bgR}, ${bgG}, ${bgB})`;
          const fgColor = `rgb(${fg}, ${fg}, ${fg})`;
          
          document.documentElement.style.setProperty('--bg', bgColor);
          document.documentElement.style.setProperty('--ink', fgColor);
          document.documentElement.style.setProperty('--ink-rgb', `${fg}, ${fg}, ${fg}`);
          document.documentElement.style.backgroundColor = bgColor;
          document.documentElement.style.color = fgColor;
          document.body.style.backgroundColor = bgColor;
          document.body.style.color = fgColor;
        }
      }
    });
    
    tl2.to({}, { duration: 1 });
  }

  intro.addEventListener('click', startExperience, {passive:true});
  // Use throttled scroll for better mobile performance
  const throttledScroll = throttle(onScroll, isMobile() ? 16 : 8); // ~60fps on mobile, ~120fps on desktop
  window.addEventListener('scroll', throttledScroll, {passive:true});
  // Start immediately if user lands mid-scroll (browser restores scroll),
  // but do not toggle theme until the user scrolls.
  if (window.scrollY > 0) {
    startExperience();
    onScroll();
  }
  // Initialize mobile viewport fix first
  initMobileViewportFix();

  // Initialize both color systems
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    initGsapColor();
    initSecondColorTransition();
  } else {
    window.addEventListener('load', () => { 
      initGsapColor(); 
      initSecondColorTransition();
    });
  }

  // Initialize veil on load
  if (veil) veil.style.opacity = '0';

  // Initialize CSS custom properties for scroll cue colors
  document.documentElement.style.setProperty('--ink-rgb', '17, 17, 17'); // Initial dark ink color

  // ===== SUPABASE INITIALIZATION =====
  
  // Initialize Supabase client
  const SUPABASE_URL = 'https://zcqqfrsulmtxdmtghbsl.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpjcXFmcnN1bG10eGRtdGdoYnNsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU2OTE3OTIsImV4cCI6MjA3MTI2Nzc5Mn0.zTvyJ5m55sIzypnnBs5pPV-UB-vYrC-xU3VaXXStHYU';
  
  let supabase;
  
  // Initialize Supabase client when available
  function initializeSupabase() {
    try {
      // Check if supabase is available on window object
      if (typeof window.supabase !== 'undefined' && window.supabase.createClient) {
        supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        console.log('Supabase client initialized successfully');
        return true;
      }
    } catch (error) {
      console.error('Error initializing Supabase:', error);
    }
    return false;
  }
  
  // Try to initialize immediately, or wait for window load
  if (!initializeSupabase()) {
    window.addEventListener('load', () => {
      setTimeout(initializeSupabase, 100); // Small delay to ensure all scripts loaded
    });
  }

  // ===== EMAIL SIGNUP FUNCTIONALITY =====
  /**
   * ChatGPT-style Email Signup Flow
   * 
   * Configuration:
   * - PULSE_DURATION: Time for pulsating dot animation (1200-1500ms recommended)
   * - TYPING_SPEED: Time per character for typewriter effect (25-40ms recommended)
   * 
   * Features:
   * - Email validation with inline errors
   * - Pulsating dot → typewriter animation
   * - Accessibility support (ARIA, reduced motion)
   * - Double-submit protection
   * - Supabase integration for waitlist collection
   */

  // Configuration constants
  const PULSE_DURATION = 1400; // ms
  const TYPING_SPEED = 35; // ms per character
  const SUCCESS_MESSAGE = "Thanks for signing up. We look forward to your feedback.";

  let isSubmitting = false;

  /**
   * Email validation utility
   * @param {string} email - Email to validate
   * @returns {boolean} - True if valid
   */
  function validateEmail(email) {
    if (!email || email.trim().length === 0) {
      return false;
    }
    
    // Basic RFC-like regex + length check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email.trim()) && email.trim().length <= 254;
  }

  /**
   * Show pulsating dot animation
   * @param {HTMLElement} container - Container element
   * @returns {Promise} - Resolves after animation duration
   */
  function showPulse(container) {
    return new Promise((resolve) => {
      // Check for reduced motion
      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      
      if (prefersReducedMotion) {
        resolve();
        return;
      }

      const pulseElement = document.createElement('div');
      pulseElement.className = 'pulse-dot';
      pulseElement.setAttribute('aria-hidden', 'true');
      
      container.innerHTML = '';
      container.appendChild(pulseElement);

      setTimeout(() => {
        resolve();
      }, PULSE_DURATION);
    });
  }

  /**
   * Typewriter text animation
   * @param {HTMLElement} element - Element to type into
   * @param {string} text - Text to type
   * @param {number} speed - Speed per character (ms)
   * @returns {Promise} - Resolves when typing complete
   */
  function typeText(element, text, speed) {
    return new Promise((resolve) => {
      // Check for reduced motion
      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      
      if (prefersReducedMotion) {
        element.innerHTML = `<div class="response-message typing-complete">${text}</div>`;
        resolve();
        return;
      }

      const responseDiv = document.createElement('div');
      responseDiv.className = 'response-message';
      element.innerHTML = '';
      element.appendChild(responseDiv);

      let currentIndex = 0;

      function typeCharacter() {
        if (currentIndex < text.length) {
          responseDiv.textContent = text.slice(0, currentIndex + 1);
          currentIndex++;
          setTimeout(typeCharacter, speed);
        } else {
          responseDiv.classList.add('typing-complete');
          resolve();
        }
      }

      typeCharacter();
    });
  }

  /**
   * Show error message
   * @param {string} message - Error message to display
   */
  function showError(message) {
    const errorElement = document.getElementById('emailError');
    if (!errorElement) return;

    errorElement.textContent = message;
    errorElement.classList.add('show');
    errorElement.setAttribute('aria-hidden', 'false');
  }

  /**
   * Hide error message
   */
  function hideError() {
    const errorElement = document.getElementById('emailError');
    if (!errorElement) return;

    errorElement.classList.remove('show');
    errorElement.setAttribute('aria-hidden', 'true');
    errorElement.textContent = '';
  }

  /**
   * Handle form submission
   * @param {Event} event - Form submit event
   */
  async function handleSubmit(event) {
    event.preventDefault();
    
    // Double submit protection
    if (isSubmitting) return;

    const emailInput = document.getElementById('emailInput');
    const responseArea = document.getElementById('responseArea');
    const promptRow = document.querySelector('.prompt-row');
    
    if (!emailInput || !responseArea || !promptRow) return;

    const email = emailInput.value.trim();
    
    // Clear previous messages
    hideError();
    responseArea.innerHTML = '';

    // Validation
    if (!validateEmail(email)) {
      showError('Please enter a valid email address.');
      emailInput.focus();
      return;
    }

    // Set submitting state
    isSubmitting = true;
    promptRow.setAttribute('data-state', 'submitting');
    emailInput.setAttribute('aria-busy', 'true');

    try {
      // Show pulsating dot
      await showPulse(responseArea);
      
      // Submit email to Supabase waitlist table
      if (supabase) {
        console.log('Attempting to submit email to Supabase:', email);
        
        const { data, error } = await supabase
          .from('waitlist')
          .insert({
            email: email,
            referrer: document.referrer || null,
            user_agent: navigator.userAgent || null
          });
        
        console.log('Supabase response:', { data, error });
        
        if (error) {
          // Handle specific error cases
          if (error.code === '23505' || error.message.includes('duplicate') || error.message.includes('unique')) {
            showError('This email is already on our waitlist.');
            return;
          } else {
            console.error('Database error:', error);
            showError('Something went wrong. Please try again.');
            return;
          }
        }
        
        console.log('Email successfully added to waitlist:', email);
      } else {
        console.warn('Supabase client not available - proceeding without saving to database');
        // Still show success message even if Supabase isn't available (for demo purposes)
      }
      
      // Type out success message
      await typeText(responseArea, SUCCESS_MESSAGE, TYPING_SPEED);

      // Clear the input after successful submission
      emailInput.value = '';
      
    } catch (error) {
      console.error('Signup error:', error);
      
      // Handle specific Supabase errors
      if (error.message && error.message.includes('duplicate')) {
        showError('This email is already on our waitlist.');
      } else if (error.message && error.message.includes('Failed to fetch')) {
        showError('Network error. Please check your connection and try again.');
      } else {
        showError('Something went wrong. Please try again.');
      }
    } finally {
      // Reset state
      isSubmitting = false;
      promptRow.setAttribute('data-state', 'idle');
      emailInput.setAttribute('aria-busy', 'false');
      emailInput.focus(); // Return focus to input
    }
  }

  /**
   * Initialize email signup functionality
   */
  function initSignup() {
    const form = document.getElementById('signupForm');
    const emailInput = document.getElementById('emailInput');

    if (!form || !emailInput) {
      console.warn('Email signup elements not found');
      return;
    }

    // Attach form submit handler
    form.addEventListener('submit', handleSubmit);

    // Clear errors on input
    emailInput.addEventListener('input', () => {
      if (emailInput.value.trim().length > 0) {
        hideError();
      }
    });

    // Accessibility: Announce when response area updates
    const responseArea = document.getElementById('responseArea');
    if (responseArea) {
      // Observer for announcing completed messages to screen readers
      const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          if (mutation.type === 'childList' && responseArea.querySelector('.typing-complete')) {
            // Message is complete, screen reader will announce via aria-live
          }
        });
      });
      
      observer.observe(responseArea, { childList: true, subtree: true });
    }
  }

  // Initialize signup functionality
  initSignup();

  // ===== SCROLL CUE FUNCTIONALITY =====
  
  /**
   * Initialize scroll cue with mouse animation that morphs into pill nav
   * @param {Object} config - Configuration options
   * @param {string} config.clarqSelector - Selector for element whose animation indicates "intro running"
   * @param {string} config.cueRoot - Scope root selector
   * @param {boolean} config.expandOnAnyScroll - Whether to expand on any scroll
   */
  function initScrollCue({
    clarqSelector = "#brand",              // Use brand selector since it's the CLARQ element
    cueRoot = "#scrollCueSection",         
    expandOnAnyScroll = true,
  } = {}) {
    console.log('initScrollCue called with:', { clarqSelector, cueRoot, expandOnAnyScroll });
    const root = document.querySelector(cueRoot);
    console.log('root element found:', root);
    if (!root) return;
    
    const cue = root.querySelector("#scrollCue");
    console.log('cue element found:', cue);
    if (!cue) return;
    
    const mouse = cue.querySelector(".mouse");
    const pill = cue.querySelector(".pillNav");
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Initially hidden - will fade in automatically when .intro.started is added via CSS animation
    cue.style.display = "block"; // Show but invisible (opacity:0 in CSS)

    // When Clarq intro finishes, allow expansion on first scroll
    const clarq = document.querySelector(clarqSelector);
    const enableExpand = () => {
      if (enabled) return;
      enabled = true;
      // nothing else; we just wait for first scroll
    };

    let enabled = false, expanded = false;
    console.log('Initial state - enabled:', enabled, 'expanded:', expanded);

    // Prefer explicit custom event; fall back to animationend or timeout
    window.addEventListener("clarq:finished", enableExpand, { once: true });
    
    // Listen for the existing clarqAnimationComplete variable instead of animationend
    // since the existing code already tracks when animation is complete
    const checkClarqComplete = () => {
      console.log('Checking clarqAnimationComplete:', clarqAnimationComplete);
      if (clarqAnimationComplete) {
        console.log('CLARQ animation complete - enabling scroll cue');
        enableExpand();
        return;
      }
      setTimeout(checkClarqComplete, 100); // Check every 100ms
    };
    checkClarqComplete();
    
    // Safety fallback
    setTimeout(() => {
      console.log('Safety fallback - enabling scroll cue after 4 seconds');
      enableExpand();
    }, 4000); 

    // Simple immediate morph function
    const morphToPill = () => {
      if (!enabled || expanded) return;
      expanded = true;
      
      console.log('🎯 MORPHING TO PILL NOW!');
      const mouse = cue.querySelector('.mouse');
      const pillNav = cue.querySelector('.pillNav');
      
      if (mouse && pillNav) {
        // Add class and force animation immediately
        cue.classList.add('is-expanded');
        
        // Force the animation with direct styles for immediate effect
        mouse.style.transform = 'scaleX(11.8) scaleY(1.1)';
        mouse.style.opacity = '0';
        mouse.style.transition = 'transform 0.28s ease, opacity 0.28s ease';
        
        pillNav.style.opacity = '1';
        pillNav.style.transform = 'none';
        pillNav.style.transition = 'opacity 0.28s ease, transform 0.28s ease';
        
        cue.style.pointerEvents = 'auto';
        
        console.log('✅ Animation triggered successfully!');
      }
      
      // Remove scroll listener immediately
      window.removeEventListener("scroll", checkScroll);
    };

    // Simple scroll position check - triggers immediately
    const checkScroll = () => {
      if (!enabled || expanded) return;
      
      const scrollPosition = window.scrollY;
      const triggerPoint = 600; // pixels from top - adjust this as needed
      
      // Trigger IMMEDIATELY when scroll position is reached
      if (scrollPosition >= triggerPoint) {
        console.log(`🚀 TRIGGER HIT! Scroll: ${scrollPosition}px >= ${triggerPoint}px`);
        morphToPill();
      }
    };

    if (expandOnAnyScroll) {
      console.log('✨ Adding immediate scroll trigger at 600px');
      // Use throttled scroll for better performance
      const throttledCheckScroll = throttle(checkScroll, isMobile() ? 16 : 8);
      window.addEventListener("scroll", throttledCheckScroll, { passive: true });
    }

    // Clean API (optional)
    return {
      expand: morphToPill,
      destroy() {
        window.removeEventListener("scroll", checkScroll);
        window.removeEventListener("clarq:finished", enableExpand);
      }
    };
  }

  // Initialize scroll cue
  console.log('About to initialize scroll cue');
  const scrollCueResult = initScrollCue({ clarqSelector: "#brand" });
  console.log('Scroll cue initialized, result:', scrollCueResult);

  // ---- Scroll Cue Fade-Out Controller ----
  (function initScrollCueFadeOut() {
    const cue = document.querySelector('#scrollCue');
    if (!cue) return;

    // CONFIG: tweak as needed
    const cfg = {
      useSentinel: true,                    // use a precise trigger if available
      sentinelSelector: '#chatgpt-section', // default to signup section which exists
      thresholdPx: 200,                     // absolute distance fallback (trigger early)
      thresholdPctOfVh: 0.35,               // relative distance fallback (35% of viewport height)
      docProgress: 0.10,                    // also fade once 10% of document has been scrolled
      lockOnce: true                        // keep hidden after first fade-out by default
    };

    let locked = false;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fadeOut = () => {
      if (locked && cfg.lockOnce) return;
      cue.classList.add('fade-out');
      cue.style.pointerEvents = 'none';
      if (cfg.lockOnce) {
        locked = true;
        teardown();
      }
    };

    const fadeInIfAllowed = () => {
      if (cfg.lockOnce && locked) return;
      cue.classList.remove('fade-out');
    };

    // Scroll threshold fallback (works without sentinel)
    const onScrollCheck = () => {
      const vh = window.innerHeight || 0;
      const doc = document.documentElement;
      const maxScroll = Math.max(0, doc.scrollHeight - vh);
      const progress = maxScroll > 0 ? (window.scrollY / maxScroll) : 0;
      // Trigger as soon as either threshold is met (whichever comes first)
      const pxOrVhThreshold = Math.min(cfg.thresholdPx, cfg.thresholdPctOfVh * vh);
      if (window.scrollY >= pxOrVhThreshold || progress >= cfg.docProgress) fadeOut();
      else fadeInIfAllowed();
    };

    // Optional sentinel observer (precise fade-out at a certain section)
    let observer;
    const setupObserver = () => {
      const el = document.querySelector(cfg.sentinelSelector);
      if (!el) return;
      observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) fadeOut();
          else if (!cfg.lockOnce) fadeInIfAllowed();
        });
      }, { root: null, threshold: prefersReduced ? 0 : 0.05 });
      observer.observe(el);
    };

    // Teardown to prevent duplicate listeners
    const teardown = () => {
      window.removeEventListener('scroll', onScrollCheck);
      if (observer) {
        observer.disconnect();
        observer = null;
      }
    };

    // Init
    const start = () => {
      if (cfg.useSentinel) setupObserver();
      // Use throttled scroll for better performance
      const throttledScrollCheck = throttle(onScrollCheck, isMobile() ? 16 : 8);
      window.addEventListener('scroll', throttledScrollCheck, { passive: true });
      onScrollCheck();
    };

    // Start immediately; the threshold prevents early hiding at top of page
    start();
  })();


})();
