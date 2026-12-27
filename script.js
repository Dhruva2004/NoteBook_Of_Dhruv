(() => {
  'use strict';

  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  /* ----------------------------------
     Three-state theme system
  ---------------------------------- */
  const themeOrder = ['dark', 'light', 'cyber'];
  const themeButtons = $$('[data-theme-choice]');
  const themeMeta = $('meta[name="theme-color"]');
  const themeColors = { dark: '#161310', light: '#f3ecdd', cyber: '#050806' };
  let themeAnimationTimer;

  function syncThemeButtons(theme) {
    themeButtons.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.themeChoice === theme));
    });
  }

  function setTheme(theme, animate = true) {
    if (!themeOrder.includes(theme)) return;
    clearTimeout(themeAnimationTimer);
    if (animate && !reducedMotion) root.classList.add('theme-anim');
    root.dataset.theme = theme;
    syncThemeButtons(theme);
    if (themeMeta) themeMeta.setAttribute('content', themeColors[theme]);
    try { localStorage.setItem('notebook-theme', theme); } catch (_) {}
    if (animate && !reducedMotion) {
      themeAnimationTimer = setTimeout(() => root.classList.remove('theme-anim'), 650);
    }
  }

  syncThemeButtons(root.dataset.theme || 'dark');
  themeButtons.forEach((button) => {
    button.addEventListener('click', () => setTheme(button.dataset.themeChoice));
  });

  document.addEventListener('keydown', (event) => {
    const tag = document.activeElement?.tagName?.toLowerCase();
    const isTyping = tag === 'input' || tag === 'textarea' || document.activeElement?.isContentEditable;
    if (event.key.toLowerCase() === 't' && !event.metaKey && !event.ctrlKey && !event.altKey && !isTyping) {
      event.preventDefault();
      const current = themeOrder.indexOf(root.dataset.theme);
      setTheme(themeOrder[(current + 1) % themeOrder.length]);
    }
  });

  /* ----------------------------------
     Header, mobile navigation, progress
  ---------------------------------- */
  const header = $('.site-header');
  const menuButton = $('.menu-button');
  const mobileNav = $('#mobileNav');
  const readingBar = $('#readingBar');
  const hero = $('.hero');
  const heroGrid = $('.hero-grid');
  const heroGlow = $('.hero-glow');
  let scrollTicking = false;

  function updateScrollUI() {
    const scrollTop = window.scrollY || root.scrollTop;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
    if (readingBar) readingBar.style.width = `${progress}%`;
    if (header) header.classList.toggle('scrolled', scrollTop > 16);
    if (heroGrid && !reducedMotion) heroGrid.style.setProperty('--grid-y', `${Math.min(scrollTop * 0.08, 50)}px`);
    scrollTicking = false;
  }

  window.addEventListener('scroll', () => {
    if (!scrollTicking) {
      requestAnimationFrame(updateScrollUI);
      scrollTicking = true;
    }
  }, { passive: true });
  updateScrollUI();

  function closeMenu() {
    if (!mobileNav || !menuButton) return;
    mobileNav.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Open navigation');
    $('use', menuButton)?.setAttribute('href', '#i-menu');
  }

  if (menuButton && mobileNav) {
    menuButton.addEventListener('click', () => {
      const open = mobileNav.classList.toggle('open');
      menuButton.setAttribute('aria-expanded', String(open));
      menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
      $('use', menuButton)?.setAttribute('href', open ? '#i-close' : '#i-menu');
    });
    $$('a', mobileNav).forEach((link) => link.addEventListener('click', closeMenu));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeMenu();
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 900) closeMenu();
    });
  }

  /* ----------------------------------
     Pointer-following hero layers
  ---------------------------------- */
  if (hero && !reducedMotion) {
    let pointerFrame = null;
    let pointerX = 0;
    let pointerY = 0;
    hero.addEventListener('pointermove', (event) => {
      const rect = hero.getBoundingClientRect();
      pointerX = event.clientX - rect.left;
      pointerY = event.clientY - rect.top;
      if (pointerFrame) return;
      pointerFrame = requestAnimationFrame(() => {
        hero.style.setProperty('--mouse-x', `${pointerX}px`);
        hero.style.setProperty('--mouse-y', `${pointerY}px`);
        if (heroGrid) {
          heroGrid.style.setProperty('--grid-x', `${(pointerX / rect.width - 0.5) * -14}px`);
        }
        pointerFrame = null;
      });
    }, { passive: true });
    hero.addEventListener('pointerleave', () => {
      hero.style.setProperty('--mouse-x', '70%');
      hero.style.setProperty('--mouse-y', '35%');
      if (heroGrid) heroGrid.style.setProperty('--grid-x', '0px');
    });
  }

  /* ----------------------------------
     Scroll reveal + active nav section
  ---------------------------------- */
  const revealItems = $$('.reveal');
  if ('IntersectionObserver' in window && !reducedMotion) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -45px 0px' });
    revealItems.forEach((item) => revealObserver.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add('is-visible'));
  }

  const navLinks = $$('.desktop-nav a');
  if ('IntersectionObserver' in window) {
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((link) => {
          link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`);
        });
      });
    }, { rootMargin: '-35% 0px -55% 0px', threshold: 0 });
    $$('main section[id]').forEach((section) => sectionObserver.observe(section));
  }

  /* ----------------------------------
     Typewriter greeting
  ---------------------------------- */
  const typewriter = $('#typewriter');
  const phrases = [
    'hello, traveler.',
    '0x636f6465 && 0x637265617465',
    'console.log("keep building");',
    'while (curious) { learn(); }',
    'ship(it) → repeat'
  ];

  if (typewriter) {
    if (reducedMotion) {
      typewriter.textContent = phrases[0];
    } else {
      let phraseIndex = 0;
      let characterIndex = 0;
      let deleting = false;
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const punctuationPause = (character) => /[.,;:!?]/.test(character) ? 230 : 0;

      async function typeLoop() {
        while (true) {
          const phrase = phrases[phraseIndex];
          if (!deleting) {
            characterIndex++;
            typewriter.textContent = phrase.slice(0, characterIndex);
            const pause = 38 + Math.random() * 62 + punctuationPause(phrase[characterIndex - 1]);
            await wait(pause);
            if (characterIndex >= phrase.length) {
              typewriter.setAttribute('aria-label', phrase);
              await wait(1650 + Math.random() * 500);
              deleting = true;
            }
          } else {
            characterIndex--;
            typewriter.textContent = phrase.slice(0, characterIndex);
            await wait(20 + Math.random() * 24);
            if (characterIndex <= 0) {
              deleting = false;
              phraseIndex = (phraseIndex + 1) % phrases.length;
              await wait(260);
            }
          }
        }
      }
      typeLoop();
    }
  }

  /* ----------------------------------
     Copy buttons + fallback + toast
  ---------------------------------- */
  const toast = $('#toast');
  let toastTimer;
  function showToast(message) {
    if (!toast) return;
    $('span', toast).textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2100);
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) { /* use fallback */ }
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch (_) {}
    textarea.remove();
    return copied;
  }

  $$('.copy-button').forEach((button) => {
    let resetTimer;
    const original = button.innerHTML;
    button.addEventListener('click', async () => {
      const copied = await copyText(button.dataset.copy || '');
      clearTimeout(resetTimer);
      button.classList.add('flash');
      button.innerHTML = `<svg><use href="#${copied ? 'i-check' : 'i-copy'}"/></svg><span>${copied ? 'copied' : 'try again'}</span>`;
      showToast(copied ? 'Copied to clipboard' : 'Copy was blocked by the browser');
      resetTimer = setTimeout(() => {
        button.classList.remove('flash');
        button.innerHTML = original;
      }, 1800);
    });
  });

  /* ----------------------------------
     Project filtering
  ---------------------------------- */
  const filterButtons = $$('.project-filters button');
  const projectCards = $$('.project-card');
  filterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const filter = button.dataset.filter;
      filterButtons.forEach((item) => {
        const active = item === button;
        item.classList.toggle('active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      projectCards.forEach((card) => {
        const show = filter === 'all' || card.dataset.category === filter;
        card.classList.toggle('hide', !show);
        if (show) card.classList.add('is-visible');
      });
    });
  });

  /* ----------------------------------
     Contact form — posts to /api/contact (Cloudflare Pages Function)
     The function only runs on Cloudflare Pages, not on a plain local
     file server such as the preview on port 8000.
  ---------------------------------- */
  const contactForm = $('#contactForm');
  if (contactForm) {
    const CONTACT_ENDPOINT = '/api/contact';
    const fields = {
      name: { input: $('#name_contact'), error: $('#name-error') },
      email: { input: $('#email'), error: $('#email-error') },
      message: { input: $('#message'), error: $('#message-error') }
    };
    const status = $('#formStatus');
    const submitBtn = $('.submit-btn', contactForm);
    const submitLabel = $('.submit-label', submitBtn);
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    let isSending = false;

    function validateField(key) {
      const field = fields[key];
      const value = field.input.value.trim();
      let valid = true;
      if (key === 'name') valid = value.length >= 2;
      if (key === 'email') valid = emailPattern.test(value);
      if (key === 'message') valid = value.length >= 5;
      field.input.closest('.form-group').classList.toggle('invalid', !valid);
      field.input.setAttribute('aria-invalid', String(!valid));
      return valid;
    }

    function setStatus(message, kind = '') {
      if (!status) return;
      status.textContent = message;
      status.classList.toggle('show', Boolean(message));
      status.classList.toggle('success', kind === 'success');
      status.classList.toggle('error', kind === 'error');
    }

    function setSending(sending) {
      isSending = sending;
      if (submitBtn) {
        submitBtn.disabled = sending;
        submitBtn.classList.toggle('is-sending', sending);
        submitBtn.setAttribute('aria-busy', String(sending));
      }
      if (submitLabel) submitLabel.textContent = sending ? 'Sending…' : 'Send message';
      Object.values(fields).forEach(({ input }) => { input.disabled = sending; });
      const subjectInput = $('#subject');
      if (subjectInput) subjectInput.disabled = sending;
    }

    Object.keys(fields).forEach((key) => {
      fields[key].input.addEventListener('blur', () => validateField(key));
      fields[key].input.addEventListener('input', () => {
        if (fields[key].input.getAttribute('aria-invalid') === 'true') validateField(key);
        if (!isSending) setStatus('');
      });
    });

    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (isSending) return;

      const results = Object.keys(fields).map(validateField);
      const firstInvalid = Object.keys(fields).find((key, index) => !results[index]);
      if (firstInvalid) {
        fields[firstInvalid].input.focus();
        setStatus('A couple of details need your attention before this can send.', 'error');
        return;
      }

      const name = fields.name.input.value.trim();
      const email = fields.email.input.value.trim();
      const subject = $('#subject').value.trim() || 'Portfolio enquiry';
      const message = fields.message.input.value.trim();

      setSending(true);
      setStatus('Sending your message…');

      try {
        // Build the payload explicitly so disabled fields are not skipped.
        // urlencoded keeps the same request working on both Vercel and Cloudflare Pages.
        const payload = new URLSearchParams();
        payload.append('name', name);
        payload.append('email', email);
        payload.append('subject', subject);
        payload.append('message', message);
        payload.append('website', '');

        const response = await fetch(CONTACT_ENDPOINT, {
          method: 'POST',
          headers: { Accept: 'application/json' },
          body: payload
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.success) {
          throw new Error(data.message || 'The contact script rejected the submission');
        }

        setStatus('Message sent! Thanks for reaching out — I’ll get back to you soon.', 'success');
        showToast('Message sent — check your inbox soon');
        contactForm.reset();
        Object.values(fields).forEach(({ input }) => {
          input.closest('.form-group').classList.remove('invalid');
          input.removeAttribute('aria-invalid');
        });
      } catch (error) {
        const fallbackBody = `Hi Dhruv,\n\n${message}\n\n— ${name}\n${email}`;
        const fallbackMailto = `mailto:dzdhruv14@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(fallbackBody)}`;
        setStatus('Couldn’t send automatically. Please email me directly at dzdhruv14@gmail.com — your message is saved in the form.', 'error');
        showToast('Auto-send failed — email me directly');
        // Keep the visitor's text intact so they can copy it into their email app.
        console.warn('FormSubmit send failed:', error);
        // Offer a one-click fallback without forcing it open.
        if (status) {
          const link = document.createElement('a');
          link.href = fallbackMailto;
          link.textContent = ' Open in email app instead';
          link.style.fontWeight = '700';
          status.appendChild(link);
        }
      } finally {
        setSending(false);
      }
    });
  }

  /* ----------------------------------
     Live GitHub counters
  ---------------------------------- */
  const counters = {
    stars: { element: $('#starCount'), value: 99224, target: 99224, started: false },
    forks: { element: $('#forkCount'), value: 6312, target: 6312, started: false },
    issues: { element: $('#issueCount'), value: 129, target: 129, started: false }
  };
  const pulse = $('.github-pulse');
  const numberFormatter = new Intl.NumberFormat('en-US');

  function displayCounter(counter) {
    if (counter.element) counter.element.textContent = numberFormatter.format(counter.value);
  }

  function animateCounter(counter, target, duration = 1500) {
    if (!counter.element) return;
    const startValue = counter.value;
    const difference = target - startValue;
    if (reducedMotion || difference === 0) {
      counter.value = target;
      displayCounter(counter);
      return;
    }
    const startTime = performance.now();
    function frame(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      counter.value = Math.round(startValue + difference * eased);
      displayCounter(counter);
      if (progress < 1) requestAnimationFrame(frame);
      else counter.value = target;
    }
    requestAnimationFrame(frame);
  }

  function startCounters() {
    Object.values(counters).forEach((counter) => {
      if (counter.started) return;
      counter.started = true;
      counter.value = 0;
      displayCounter(counter);
      animateCounter(counter, counter.target, 1550 + Math.random() * 350);
    });
  }

  if (pulse) {
    Object.values(counters).forEach(displayCounter);
    if ('IntersectionObserver' in window) {
      const pulseObserver = new IntersectionObserver((entries, observer) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          startCounters();
          observer.disconnect();
        }
      }, { threshold: 0.35 });
      pulseObserver.observe(pulse);
    } else {
      startCounters();
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    fetch('https://api.github.com/repos/tailwindlabs/tailwindcss', {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal
    })
      .then((response) => {
        if (!response.ok) throw new Error(`GitHub API returned ${response.status}`);
        return response.json();
      })
      .then((data) => {
        const incoming = {
          stars: Number(data.stargazers_count),
          forks: Number(data.forks_count),
          issues: Number(data.open_issues_count)
        };
        Object.entries(incoming).forEach(([key, value]) => {
          if (!Number.isFinite(value)) return;
          const counter = counters[key];
          counter.target = value;
          if (counter.started) animateCounter(counter, value, 900);
          else counter.value = value;
          displayCounter(counter);
        });
      })
      .catch(() => {
        /* The static fallback remains visible when offline or rate-limited. */
      })
      .finally(() => clearTimeout(timeout));

    setInterval(() => {
      if (document.hidden || Math.random() > 0.35) return;
      const counter = counters.stars;
      counter.target += 1;
      animateCounter(counter, counter.target, 650);
      if (counter.element) {
        counter.element.classList.add('tick');
        setTimeout(() => counter.element.classList.remove('tick'), 900);
      }
    }, 9000);
  }
})();
