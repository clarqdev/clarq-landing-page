(function(){
  document.body.style.overflow = 'auto';
  document.documentElement.style.overflow = 'auto';

  function isMobile() {
    const uaData = navigator.userAgentData;
    if (uaData && typeof uaData.mobile === 'boolean') {
      return uaData.mobile;
    }

    const ua = navigator.userAgent || '';
    const hasTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || navigator.msMaxTouchPoints > 0;
    const coarsePointer = window.matchMedia ? window.matchMedia('(pointer: coarse)').matches : false;
    const noHover = window.matchMedia ? window.matchMedia('(hover: none)').matches : false;

    const isIPadOS = hasTouch && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;

    const isMobileUA = /Android|iPhone|iPod|IEMobile|Opera Mini/i.test(ua);
    const isTabletUA = /iPad|Tablet|PlayBook|Kindle|Silk/i.test(ua);

    const isNarrow = Math.min(window.innerWidth || 0, window.innerHeight || 0) <= 815;

    return isIPadOS
      || isMobileUA
      || isTabletUA
      || ((hasTouch || coarsePointer || noHover) && isNarrow);
  }

  function initMobileViewportFix() {
    if (!isMobile()) return;
    
    const setVh = () => {
      const vh = window.innerHeight * 0.01;
      document.documentElement.style.setProperty('--vh', `${vh}px`);
    };
    
    setVh();
    
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        setVh();
      }, 100);
    }, { passive: true });
  }

  // Initialize mobile viewport fix
  initMobileViewportFix();

  // Initialize CSS custom properties for colors
  document.documentElement.style.setProperty('--ink-rgb', '255, 255, 255'); // Initial white ink color

  // ===== EMAIL CONFIRMATION CONFIGURATION =====
  
  // Server configuration - works for both localhost and production
  const SERVER_URL = window.location.origin;
  const EMAIL_ENDPOINT = '/api/send-confirmation-email';

  // ===== EMAIL SIGNUP FUNCTIONALITY =====
  /**
   * ChatGPT-style Email Signup Flow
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
  const SUCCESS_MESSAGE = "Welcome to the waitlist! We look forward to your feedback.";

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
    
    if (isSubmitting) return;

    const emailInput = document.getElementById('emailInput');
    const responseArea = document.getElementById('responseArea');
    const promptRow = document.querySelector('.prompt-row');
    
    if (!emailInput || !responseArea || !promptRow) return;

    const email = emailInput.value.trim();
    
    hideError();
    responseArea.innerHTML = '';

    if (!validateEmail(email)) {
      showError('Please enter a valid email address.');
      emailInput.focus();
      return;
    }

    isSubmitting = true;
    promptRow.setAttribute('data-state', 'submitting');
    emailInput.setAttribute('aria-busy', 'true');

    try {
      await showPulse(responseArea);
            
      const response = await fetch(`${SERVER_URL}${EMAIL_ENDPOINT}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: email })
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        
        if (result.error && result.error.includes('already')) {
          showError('This email is already on our waitlist.');
        } else {
          showError('Something went wrong. Please try again.');
        }
        return;
      }
            
      await typeText(responseArea, SUCCESS_MESSAGE, TYPING_SPEED);

      emailInput.value = '';
      
    } catch (error) {
      
      if (error.message && error.message.includes('Failed to fetch')) {
        showError('Network error. Please check your connection and try again.');
      } else if (error.message && error.message.includes('duplicate')) {
        showError('This email is already on our waitlist.');
      } else {
        showError('Something went wrong. Please try again.');
      }
    } finally {
      isSubmitting = false;
      promptRow.setAttribute('data-state', 'idle');
      emailInput.setAttribute('aria-busy', 'false');
      emailInput.focus(); 
    }
  }

  function initSignup() {
    const form = document.getElementById('signupForm');
    const emailInput = document.getElementById('emailInput');

    if (!form || !emailInput) {
      console.warn('Email signup elements not found');
      return;
    }

    form.addEventListener('submit', handleSubmit);

    emailInput.addEventListener('input', () => {
      if (emailInput.value.trim().length > 0) {
        hideError();
      }
    });

    const responseArea = document.getElementById('responseArea');
    if (responseArea) {
      const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          if (mutation.type === 'childList' && responseArea.querySelector('.typing-complete')) {
          }
        });
      });
      
      observer.observe(responseArea, { childList: true, subtree: true });
    }
  }

  initSignup();

})();
