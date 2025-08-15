(function(){
  const intro = document.getElementById('intro');
  const brand = document.getElementById('brand');
  const scrollHint = document.querySelector('.scroll-hint');
  const veil = document.getElementById('invert-veil');

  let handedOff = false;
  let clarqAnimationComplete = false;
  let pillAnimationTriggered = false;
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
  let colorRafScheduled = false;
  function getScrollY(){
    return window.scrollY || window.pageYOffset || document.scrollingElement?.scrollTop || document.documentElement.scrollTop || document.body.scrollTop || 0;
  }

  function scheduleColorUpdate(){
    if (colorRafScheduled) return;
    colorRafScheduled = true;
    requestAnimationFrame(()=>{
      colorRafScheduled = false;
      const denom = Math.max(1, window.innerHeight * 0.08);
      const t = Math.min(1, Math.max(0, getScrollY() / denom));
      const bgR = Math.round(START_BG_R + (END_BG_R - START_BG_R) * t);
      const bgG = Math.round(START_BG_G + (END_BG_G - START_BG_G) * t);
      const bgB = Math.round(START_BG_B + (END_BG_B - START_BG_B) * t);
      const bgColor = `rgb(${bgR}, ${bgG}, ${bgB})`;
      const fg = Math.round(START_INK + (END_INK - START_INK) * t);
      const fgColor = `rgb(${fg}, ${fg}, ${fg})`;
      // Update CSS vars FIRST so wrappers reading vars repaint together
      document.documentElement.style.setProperty('--bg', bgColor);
      document.documentElement.style.setProperty('--ink', fgColor);
      // Then apply to html/body as a fallback
      document.documentElement.style.backgroundColor = bgColor;
      document.documentElement.style.color = fgColor;
      document.body.style.backgroundColor = bgColor;
      document.body.style.color = fgColor;
      // No veil during RGB path
      if (veil) veil.style.display = 'none';
    });
  }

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
    setTimeout(()=>{ if (scrollHint) scrollHint.style.opacity = 0.6; }, 800);
    setTimeout(()=>{ clarqAnimationComplete = true; }, 1100); // Mark animation complete
    setTimeout(handOffToSection, 1100);
  }

  function onScroll(){
    // If user scrolls before clicking, auto-start experience
    if (!started && window.scrollY > 0) startExperience();
    // Handle first scroll for handoff
    if (window.scrollY > 8) handOffToSection();
    
    // Handle pill animation after clarq animation is complete
    if (!pillAnimationTriggered && window.scrollY > 0) {
      pillAnimationTriggered = true;
      if (scrollHint) {
        scrollHint.classList.add('pill');
      }
    }

    // Ensure visible once started
    if (scrollHint && started && parseFloat(scrollHint.style.opacity || 0) < 0.6) {
      scrollHint.style.opacity = 0.6;
    }

    // Schedule smooth color update based on total scroll progress
    scheduleColorUpdate();
  }

  // Initialize GSAP ScrollTrigger expansion once GSAP is loaded
  function initGsapExpansion(){
    if (!window.gsap || !window.ScrollTrigger || !scrollHint) return;
    gsap.registerPlugin(ScrollTrigger);

    const BASE = 24;           // base width matches CSS
    const TARGET_PILL_W = 120; // desired max pill width in px
    const PADDING = 64;        // keep away from edges
    const MAX_SCALE_CAP = TARGET_PILL_W / BASE; // e.g., 120 / 24 = 5
    const maxScale = () => {
      const maxWViewport = Math.max(0, window.innerWidth - PADDING);
      const viewportScale = maxWViewport / BASE;
      // Clamp to a tasteful pill width; do not exceed 120px equivalent
      return Math.max(1, Math.min(MAX_SCALE_CAP, viewportScale));
    };

    // First scroll flips to pill, hiding inner line
    ScrollTrigger.create({
      start: 0,
      end: "+=1",
      onEnter: () => scrollHint.classList.add('pill')
    });

    gsap.to(scrollHint, {
      scaleX: () => maxScale(),
      borderRadius: 20,
      ease: "none",
      scrollTrigger: {
        trigger: document.body,
        start: "top top",
        end: () => "+=" + window.innerHeight,
        scrub: 0.25,
        onRefresh: (self) => {
          self.animation.vars.scaleX = maxScale();
          self.animation.invalidate();
        }
      }
    });
  }

  // Initialize color inversion via GSAP ScrollTrigger so it works with smooth-scroll libs
  function initGsapColor(){
    if (!window.gsap || !window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);

    // Use a symmetric timeline so up/down have identical distances and easing
    const distance = () => window.innerHeight * 0.08; // 8% of viewport both ways (shorter)

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: document.documentElement,
        start: 'top top',
        end: () => '+=' + distance(),
        scrub: 0.1, // slight smoothing, symmetric up/down
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const t = self.progress;
          const bgR = Math.round(START_BG_R + (END_BG_R - START_BG_R) * t);
          const bgG = Math.round(START_BG_G + (END_BG_G - START_BG_G) * t);  
          const bgB = Math.round(START_BG_B + (END_BG_B - START_BG_B) * t);
          const bgColor = `rgb(${bgR}, ${bgG}, ${bgB})`;
          const fg = Math.round(START_INK + (END_INK - START_INK) * t);
          const fgColor = `rgb(${fg}, ${fg}, ${fg})`;
          document.documentElement.style.setProperty('--bg', bgColor);
          document.documentElement.style.setProperty('--ink', fgColor);
          document.documentElement.style.backgroundColor = bgColor;
          document.documentElement.style.color = fgColor;
          document.body.style.backgroundColor = bgColor;
          document.body.style.color = fgColor;
        }
      }
    });
    // drive via dummy value, we only read self.progress for veil
    tl.to({}, { duration: 1 });
  }

  // Second color transition - add this as a separate function
  function initSecondColorTransition(){
    if (!window.gsap || !window.ScrollTrigger) return;
    
    const tl2 = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: document.documentElement,
        start: () => window.innerHeight * 0.75,  // Start at 50% of viewport scroll
        end: () => '+=' + (window.innerHeight * 0.3), // 30% of viewport for transition
        scrub: 0.1,
        invalidateOnRefresh: true,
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
  window.addEventListener('scroll', onScroll, {passive:true});
  // Start immediately if user lands mid-scroll (browser restores scroll),
  // but do not toggle theme until the user scrolls.
  if (window.scrollY > 0) {
    startExperience();
    onScroll();
  }
  // Initialize both color systems
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    initGsapExpansion();
    initGsapColor();
    initSecondColorTransition(); // Add this line
  } else {
    window.addEventListener('load', () => { 
      initGsapExpansion(); 
      initGsapColor(); 
      initSecondColorTransition(); // Add this line
    });
  }

  // Initialize veil on load
  if (veil) veil.style.opacity = '0';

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
   */

  // Configuration constants
  const PULSE_DURATION = 1400; // ms
  const TYPING_SPEED = 35; // ms per character
  const SUCCESS_MESSAGE = "Thanks for signing up. Looking forward to your feedback.";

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
      
      // Type out success message
      await typeText(responseArea, SUCCESS_MESSAGE, TYPING_SPEED);

      // Optional: Clear the input after successful submission
      emailInput.value = '';
      
    } catch (error) {
      console.error('Signup error:', error);
      showError('Something went wrong. Please try again.');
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
})();
