// Shared: language switching, scroll reveals, modal dialogs, Lightbox.
// Project pages: instant screenshot galleries. Homepage: volumetric Night Star Atlas.
(() => {
  'use strict';

  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const lang = () => (root.lang === 'ru' ? 'ru' : 'en');
  const attr = (el, name, l) =>
    el.getAttribute(`data-${name ? name + '-' : ''}${l}`) ||
    el.getAttribute(`data-${name ? name + '-' : ''}en`);

  /* ------------------------------------------------------------------------
     1. Language switching (?lang=ru is source of truth; <head> applies first)
     ------------------------------------------------------------------------ */
  const localizeLinks = (l) => {
    for (const a of document.querySelectorAll('a[href]')) {
      const href = a.getAttribute('href');
      if (!href || !/^[a-z][\w.-]*\.html(?:[?#]|$)/.test(href)) continue;
      const cut = href.search(/[?#]/);
      const path = cut < 0 ? href : href.slice(0, cut);
      const tail = cut < 0 ? '' : href.slice(cut);
      const hash = tail.includes('#') ? `#${tail.split('#')[1]}` : '';
      a.setAttribute('href', l === 'ru' ? `${path}?lang=ru${hash}` : `${path}${hash}`);
    }
  };

  let onLangChange = [];
  const applyLang = (l) => {
    for (const el of document.querySelectorAll('[data-alt-ru]')) el.alt = attr(el, 'alt', l);
    for (const el of document.querySelectorAll('[data-label-ru]')) el.setAttribute('aria-label', attr(el, 'label', l));
    for (const el of document.querySelectorAll('[data-title-ru]')) el.title = attr(el, 'title', l);
    for (const el of document.querySelectorAll('[data-en]')) el.textContent = attr(el, '', l);
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.content = attr(meta, '', l);
    for (const el of document.querySelectorAll('.lang a')) {
      if (el.dataset.lang === l) el.setAttribute('aria-current', 'true');
      else el.removeAttribute('aria-current');
    }
    localizeLinks(l);
    for (const fn of onLangChange) fn(l);
  };

  applyLang(lang());
  for (const a of document.querySelectorAll('.lang a')) {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      root.lang = a.dataset.lang;
      applyLang(lang());
      const url = new URL(location.href);
      if (root.lang === 'ru') url.searchParams.set('lang', 'ru');
      else url.searchParams.delete('lang');
      try { history.replaceState(null, '', url); } catch (_) { /* file URLs may refuse */ }
    });
  }

  /* ------------------------------------------------------------------------
     2. Modal dialogs (<dialog>): Release History, About, Contact
     ------------------------------------------------------------------------ */
  const bindDialog = (dialog) => {
    if (!dialog || dialog.dataset.bound) return;
    dialog.dataset.bound = '1';
    const closeBtn = dialog.querySelector('[data-close-dialog]');
    if (closeBtn) closeBtn.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
      if (dialog._opener && typeof dialog._opener.focus === 'function') {
        dialog._opener.focus({ preventScroll: true });
      }
    });
  };

  const historyBtn = document.querySelector('[data-open-history]');
  const historyDialog = document.getElementById('history-dialog');
  if (historyBtn && historyDialog && typeof historyDialog.showModal === 'function') {
    bindDialog(historyDialog);
    historyBtn.addEventListener('click', () => {
      historyDialog._opener = historyBtn;
      historyDialog.showModal();
    });
  }

  /* ------------------------------------------------------------------------
     2b. Floating Side Mini-Panels (Homepage: Contact left, About right; both openable simultaneously)
     ------------------------------------------------------------------------ */
  const panelEls = [...document.querySelectorAll('[data-panel]')];
  const panelTriggers = [...document.querySelectorAll('[data-toggle-panel]')];
  const panelsByName = new Map(panelEls.map((el) => [el.dataset.panel, el]));

  if (panelsByName.size) {
    const openPanels = new Set();
    const hideTimers = new Map();
    const openers = new Map();

    const syncTrigger = (name) => {
      const active = openPanels.has(name);
      for (const btn of panelTriggers) {
        if (btn.dataset.togglePanel !== name) continue;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-expanded', active ? 'true' : 'false');
      }
    };

    const openPanel = (name, triggerEl, instant = false) => {
      const el = panelsByName.get(name);
      if (!el) return;
      clearTimeout(hideTimers.get(name));
      if (triggerEl) openers.set(name, triggerEl);
      openPanels.add(name);
      syncTrigger(name);
      el.hidden = false;
      if (instant) {
        el.classList.add('is-open');
      } else {
        requestAnimationFrame(() => {
          el.classList.add('is-open');
        });
      }
    };

    // Open both side panels by default on desktop viewports
    if (window.innerWidth > 720) {
      openPanel('contact', null, true);
      openPanel('about', null, true);
    }

    const closePanel = (name, restoreFocus = false) => {
      const el = panelsByName.get(name);
      if (!el || !openPanels.has(name)) return;
      openPanels.delete(name);
      el.classList.remove('is-open');
      syncTrigger(name);
      const finalize = () => {
        if (openPanels.has(name)) return;
        el.hidden = true;
      };
      if (still.matches) finalize();
      else hideTimers.set(name, setTimeout(finalize, 240));
      if (restoreFocus) {
        const opener = openers.get(name);
        if (opener && typeof opener.focus === 'function') {
          opener.focus({ preventScroll: true });
        }
      }
    };

    for (const trigger of panelTriggers) {
      trigger.addEventListener('click', (e) => {
        e.preventDefault();
        const target = trigger.dataset.togglePanel;
        if (!target || !panelsByName.has(target)) return;
        if (openPanels.has(target)) closePanel(target, false);
        else openPanel(target, trigger);
      });
    }

    for (const closeBtn of document.querySelectorAll('[data-panel-close]')) {
      closeBtn.addEventListener('click', () => {
        const target = closeBtn.dataset.panelClose;
        if (target) closePanel(target, true);
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && openPanels.size) {
        e.preventDefault();
        const activeList = [...openPanels];
        const last = activeList[activeList.length - 1];
        for (const name of activeList) {
          closePanel(name, name === last);
        }
      }
    });
  }

  /* ------------------------------------------------------------------------
     2c. Subpage Header Project Switcher (<details class="proj-switcher">)
     ------------------------------------------------------------------------ */
  const switcher = document.querySelector('.proj-switcher');
  if (switcher) {
    document.addEventListener('click', (e) => {
      if (switcher.open && !switcher.contains(e.target)) {
        switcher.open = false;
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && switcher.open) {
        switcher.open = false;
        const summary = switcher.querySelector('summary');
        if (summary) summary.focus({ preventScroll: true });
      }
    });
  }

  /* ------------------------------------------------------------------------
     3. Built-in Lightbox (<dialog>) + Instant Screenshot Galleries
     ------------------------------------------------------------------------ */
  const createLightbox = () => {
    const dlg = document.createElement('dialog');
    dlg.className = 'obs-dialog lightbox';
    dlg.setAttribute('aria-modal', 'true');
    dlg.innerHTML = `
      <div class="dialog-head">
        <p class="dialog-title" data-lb-title></p>
        <button class="dialog-close" type="button" data-lb-close aria-label="Close preview" data-label-en="Close preview" data-label-ru="Закрыть просмотр">
          <svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <div class="lightbox-stage">
        <img class="lightbox-img" src="" alt="" data-lb-img>
      </div>
      <div class="lightbox-foot">
        <p class="lightbox-cap" data-lb-cap></p>
        <div class="lightbox-tools">
          <div class="lightbox-nav" data-lb-nav>
            <button class="shot-arrow" type="button" data-lb-prev aria-label="Previous screenshot" data-label-en="Previous screenshot" data-label-ru="Предыдущий скриншот">
              <svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m15 18-6-6 6-6"/></svg>
            </button>
            <span class="shot-count" data-lb-count></span>
            <button class="shot-arrow" type="button" data-lb-next aria-label="Next screenshot" data-label-en="Next screenshot" data-label-ru="Следующий скриншот">
              <svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9 18 6-6-6-6"/></svg>
            </button>
          </div>
        </div>
      </div>
    `;
    document.body.append(dlg);
    const img = dlg.querySelector('[data-lb-img]');
    const title = dlg.querySelector('[data-lb-title]');
    const cap = dlg.querySelector('[data-lb-cap]');
    const nav = dlg.querySelector('[data-lb-nav]');
    const count = dlg.querySelector('[data-lb-count]');
    const prev = dlg.querySelector('[data-lb-prev]');
    const next = dlg.querySelector('[data-lb-next]');
    const closeBtn = dlg.querySelector('[data-lb-close]');
    let slides = [];
    let current = 0;
    let opener = null;
    let onSync = null;

    const render = () => {
      const s = slides[current];
      if (!s) return;
      const l = lang();
      img.src = s.src;
      img.alt = l === 'ru' ? (s.altRu || s.altEn) : s.altEn;
      title.textContent = s.project || '';
      cap.textContent = l === 'ru' ? (s.capTextRu || s.capTextEn) : s.capTextEn;
      nav.hidden = slides.length <= 1;
      count.textContent = `${current + 1} / ${slides.length}`;
      if (onSync) onSync(current);
    };

    const step = (delta) => {
      if (slides.length <= 1) return;
      current = (current + delta + slides.length) % slides.length;
      render();
    };

    prev.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    closeBtn.addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    });
    dlg.addEventListener('close', () => {
      if (opener) opener.focus({ preventScroll: true });
    });
    onLangChange.push(() => {
      if (dlg.open) render();
      for (const el of dlg.querySelectorAll('[data-label-ru]')) {
        el.setAttribute('aria-label', attr(el, 'label', lang()));
      }
    });

    return {
      open(list, index, triggerEl, syncCb) {
        if (typeof dlg.showModal !== 'function') return false;
        slides = list;
        current = index;
        opener = triggerEl || null;
        onSync = syncCb || null;
        render();
        dlg.showModal();
        return true;
      },
    };
  };

  let lightbox = null;
  const getLightbox = () => (lightbox || (lightbox = createLightbox()));

  const extractText = (el, cls) => {
    if (!el) return '';
    const sub = el.querySelector(`.${cls}`);
    return sub ? sub.textContent.trim() : el.textContent.trim();
  };

  for (const g of document.querySelectorAll('[data-gallery]')) {
    const main = g.querySelector('.shot-img');
    const cap = g.querySelector('.shot-cap');
    const link = g.querySelector('.shot-frame');
    const restBox = g.querySelector('.shot-rest');
    if (!main || !cap || !link) continue;

    const projectTitle = document.querySelector('.proj-id h1')?.textContent.trim() || '';
    const snap = (img, capEl) => ({
      project: projectTitle,
      src: img.getAttribute('src'),
      w: img.getAttribute('width'),
      h: img.getAttribute('height'),
      altEn: img.getAttribute('data-alt-en') || img.getAttribute('alt') || '',
      altRu: img.getAttribute('data-alt-ru') || '',
      capEn: capEl.querySelector('.en') ? capEl.querySelector('.en').outerHTML : '',
      capRu: capEl.querySelector('.ru') ? capEl.querySelector('.ru').outerHTML : '',
      capTextEn: extractText(capEl, 'en'),
      capTextRu: extractText(capEl, 'ru'),
    });

    const rest = restBox ? [...restBox.querySelectorAll('.shot-alt')] : [];
    const slides = [snap(main, cap), ...rest.map((f) => snap(f.querySelector('img'), f.querySelector('figcaption')))];
    let idx = 0;
    const frag = document.createElement('template');

    let syncThumbs = () => {};
    let setCount = () => {};

    const paint = (s) => {
      main.src = s.src;
      if (s.w) main.width = s.w;
      if (s.h) main.height = s.h;
      main.setAttribute('data-alt-en', s.altEn);
      main.setAttribute('data-alt-ru', s.altRu);
      main.alt = lang() === 'ru' ? (s.altRu || s.altEn) : s.altEn;
      link.setAttribute('href', s.src);
      cap.replaceChildren();
      for (const html of [s.capEn, s.capRu]) {
        if (!html) continue;
        frag.innerHTML = html;
        cap.append(frag.content.cloneNode(true));
      }
      setCount();
    };

    const show = (i) => {
      idx = (i + slides.length) % slides.length;
      paint(slides[idx]);
    };

    link.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (getLightbox().open(slides, idx, link, (newIdx) => {
        if (newIdx !== idx) {
          show(newIdx);
          syncThumbs(false);
        }
      })) {
        e.preventDefault();
      }
    });

    if (slides.length > 1) {
      const strip = g.querySelector('.shot-strip');
      const thumbsBox = g.querySelector('.shot-thumbs');
      const prev = g.querySelector('[data-shot-prev]');
      const next = g.querySelector('[data-shot-next]');

      const cEn = document.createElement('span');
      const cRu = document.createElement('span');
      const cNum = document.createElement('span');
      cEn.lang = 'en'; cEn.className = 'en vh';
      cRu.lang = 'ru'; cRu.className = 'ru vh';
      cNum.setAttribute('aria-hidden', 'true');
      if (strip) {
        const count = document.createElement('p');
        count.className = 'shot-count';
        count.append(cEn, cRu, cNum);
        strip.append(count);
      }

      setCount = () => {
        cEn.textContent = `Screenshot ${idx + 1} of ${slides.length}`;
        cRu.textContent = `Скриншот ${idx + 1} из ${slides.length}`;
        cNum.textContent = `${idx + 1} / ${slides.length}`;
      };

      const thumbs = slides.map((s, i) => {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'shot-thumb';
        const altRu = s.altRu || s.altEn;
        b.setAttribute('data-label-en', s.altEn);
        b.setAttribute('data-label-ru', altRu);
        b.setAttribute('aria-label', lang() === 'ru' ? altRu : s.altEn);
        const t = document.createElement('img');
        t.src = s.src;
        if (s.w) t.width = s.w;
        if (s.h) t.height = s.h;
        t.alt = '';
        t.tabIndex = -1;
        t.setAttribute('aria-hidden', 'true');
        b.append(t);
        b.addEventListener('click', () => { show(i); syncThumbs(true); });
        li.append(b);
        thumbsBox.append(li);
        return b;
      });

      syncThumbs = (nudge) => {
        thumbs.forEach((b, i) => {
          if (i === idx) b.setAttribute('aria-current', 'true');
          else b.removeAttribute('aria-current');
        });
        if (nudge && thumbs[idx]) {
          thumbs[idx].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
        }
      };

      prev.addEventListener('click', () => { show(idx - 1); syncThumbs(true); });
      next.addEventListener('click', () => { show(idx + 1); syncThumbs(true); });
      setCount();
      syncThumbs(false);
    }
  }

  /* Small projects page standalone screenshot lightbox */
  for (const fig of document.querySelectorAll('.cluster-shot')) {
    const a = fig.querySelector('a');
    const img = fig.querySelector('img');
    const capEl = fig.querySelector('figcaption');
    if (!a || !img) continue;
    const cardTitle = fig.closest('.cluster-card')?.querySelector('h2')?.textContent.trim() || '';
    const slide = [{
      project: cardTitle,
      src: img.getAttribute('src'),
      altEn: img.getAttribute('data-alt-en') || img.getAttribute('alt') || '',
      altRu: img.getAttribute('data-alt-ru') || '',
      capTextEn: extractText(capEl, 'en'),
      capTextRu: extractText(capEl, 'ru'),
    }];
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (getLightbox().open(slide, 0, a)) e.preventDefault();
    });
  }

  /* ------------------------------------------------------------------------
     4. Scroll reveal animations (only arms elements strictly below the fold)
     ------------------------------------------------------------------------ */
  const revealTargets = [...document.querySelectorAll('[data-reveal]')];
  if (revealTargets.length && !still.matches && 'IntersectionObserver' in window) {
    const pending = [];
    for (const el of revealTargets) {
      const rect = el.getBoundingClientRect();
      if (rect.top >= innerHeight * 0.96) {
        el.dataset.reveal = 'pending';
        pending.push(el);
      }
    }
    if (pending.length) {
      const io = new IntersectionObserver(
        (entries) => {
          for (const en of entries) {
            if (!en.isIntersecting) continue;
            en.target.dataset.reveal = 'in';
            io.unobserve(en.target);
          }
        },
        { threshold: 0.06, rootMargin: '0px 0px -3% 0px' }
      );
      for (const el of pending) io.observe(el);
      still.addEventListener('change', () => {
        if (!still.matches) return;
        for (const el of pending) el.dataset.reveal = 'in';
      });
    }
  }

  /* ------------------------------------------------------------------------
     5. Shared Scroll Motion: subtle starfield parallax + cosmic horizon rise
     ------------------------------------------------------------------------ */
  const horizonStage = document.querySelector('.horizon-stage');
  const sky = document.querySelector('.sky');

  let scrollQueued = false;
  const updateScrollEffects = () => {
    scrollQueued = false;
    if (still.matches) {
      root.style.setProperty('--scroll-y', '0px');
      if (horizonStage) horizonStage.style.setProperty('--horizon-p', '1');
      return;
    }
    const sy = Math.max(scrollY, 0);
    root.style.setProperty('--scroll-y', `${sy.toFixed(1)}px`);

    if (horizonStage) {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const distFromBottom = Math.max(0, maxScroll - sy);
      const p = Math.max(0, Math.min(1, 1 - distFromBottom / 320));
      horizonStage.style.setProperty('--horizon-p', p.toFixed(3));
    }
  };
  window.addEventListener('scroll', () => {
    if (!scrollQueued) {
      scrollQueued = true;
      requestAnimationFrame(updateScrollEffects);
    }
  }, { passive: true });
  updateScrollEffects();

  /* ------------------------------------------------------------------------
     6. Cosmic Planetary System Atlas
        - Deep-space multi-scale starfield with larger luminous hero stars
        - Central star glow + 5 inclined 3D orbital rings
        - 1 shaded 3D planet = 1 project (Small projects: ringed planet + 4 moons)
        - Drag-to-orbit with inertia + gentle orbital motion + Reset view
     ------------------------------------------------------------------------ */
  if (!sky) {
    still.addEventListener('change', updateScrollEffects);
    return;
  }

  const skyDeep = sky.querySelector('.sky-deep');
  const stars = [...sky.querySelectorAll('.star')];
  const resetBtn = sky.querySelector('[data-globe-reset]');
  const dragHint = sky.querySelector('[data-globe-hint]');

  const PLANET_SPECS = {
    'execspec': {
      orbitR: 0.44,
      angle: -2.35,
      speed: 0.00022,
      tiltX: 0.14,
      tiltZ: -0.09,
      radius: 22,
      light: '#cfe6ff',
      mid: '#5a9be6',
      dark: '#112544',
      atmo: '147, 197, 253',
      band: 'rgba(218, 238, 255, 0.16)',
    },
    'insales-scraper': {
      orbitR: 0.64,
      angle: -0.68,
      speed: 0.00018,
      tiltX: -0.11,
      tiltZ: 0.13,
      radius: 21,
      light: '#fff0b8',
      mid: '#d9a938',
      dark: '#3c290c',
      atmo: '243, 207, 94',
      band: 'rgba(255, 236, 170, 0.16)',
    },
    'numbra': {
      orbitR: 0.80,
      angle: 0.56,
      speed: 0.00015,
      tiltX: 0.16,
      tiltZ: 0.11,
      radius: 19,
      light: '#ffe4a8',
      mid: '#c88b3a',
      dark: '#331f0d',
      atmo: '245, 196, 108',
      band: 'rgba(255, 224, 160, 0.14)',
    },
    'vibe-reader': {
      orbitR: 0.94,
      angle: 1.92,
      speed: 0.00012,
      tiltX: -0.15,
      tiltZ: -0.10,
      radius: 25,
      light: '#ffc4aa',
      mid: '#d46744',
      dark: '#381512',
      atmo: '240, 138, 99',
      band: 'rgba(255, 196, 168, 0.17)',
    },
    'small-projects': {
      orbitR: 1.08,
      angle: 3.08,
      speed: 0.00009,
      tiltX: 0.09,
      tiltZ: -0.14,
      radius: 22,
      light: '#f4f8ff',
      mid: '#9fb4d1',
      dark: '#1b283d',
      atmo: '220, 232, 248',
      band: 'rgba(238, 244, 255, 0.14)',
      ring: true,
      moons: [
        { dist: 1.72, phase: 0.4, speed: 0.0019, r: 3.1, color: '#93c5fd' },
        { dist: 2.02, phase: 2.1, speed: 0.0014, r: 2.7, color: '#93c5fd' },
        { dist: 2.28, phase: 3.9, speed: 0.0011, r: 2.8, color: '#93c5fd' },
        { dist: 2.55, phase: 5.2, speed: 0.0009, r: 3.0, color: '#cdbfff' },
      ],
    },
  };

  const orbitPoint = (spec, a) => {
    const x0 = Math.cos(a) * spec.orbitR;
    const z0 = Math.sin(a) * spec.orbitR;
    const y1 = -z0 * Math.sin(spec.tiltX);
    const z1 = z0 * Math.cos(spec.tiltX);
    const x2 = x0 * Math.cos(spec.tiltZ) - y1 * Math.sin(spec.tiltZ);
    const y2 = x0 * Math.sin(spec.tiltZ) + y1 * Math.cos(spec.tiltZ);
    return { x: x2, y: y2, z: z1 };
  };

  const nodes = stars.map((el) => {
    const id = el.dataset.project;
    const spec = PLANET_SPECS[id] || PLANET_SPECS['execspec'];
    const hitEl = el.querySelector('.planet-hit');
    const tagEl = el.querySelector('.planet-tag');
    return {
      id,
      el,
      hitEl,
      tagEl,
      spec,
      angle: spec.angle,
      accent: '',
      sx: 0,
      sy: 0,
      z: 0,
      pr: spec.radius,
      halfW: 84,
      tagH: 48,
      lastHitSize: 0,
      lastZ: -1,
      smoothX: null,
      smoothY: null,
    };
  });
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  const readAccents = () => {
    for (const n of nodes) {
      n.accent = getComputedStyle(n.el).getPropertyValue('--c').trim() || '#eef2f8';
    }
  };
  readAccents();

  // Precompute 3D orbit loops
  const ORBIT_SEG = 72;
  const orbitLoops = nodes.map((n) => {
    const pts = [];
    for (let i = 0; i <= ORBIT_SEG; i++) {
      const a = (i / ORBIT_SEG) * Math.PI * 2;
      pts.push(orbitPoint(n.spec, a));
    }
    return { id: n.id, node: n, pts };
  });

  // Rich multi-scale deep-space starfield with larger luminous stars
  let seed = 42197;
  const prng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const BG_TINTS = ['238,242,248', '214,228,248', '182,214,252', '250,234,204', '214,202,250'];
  const bgStars = [];
  // Distant fine dust (78 stars)
  for (let i = 0; i < 78; i++) {
    bgStars.push({
      nx: prng(),
      ny: prng(),
      depth: 0.18 + prng() * 0.42,
      r: 0.55 + prng() * 0.75,
      alpha: 0.22 + prng() * 0.34,
      tint: BG_TINTS[Math.floor(prng() * BG_TINTS.length)],
      tier: 0,
    });
  }
  // Medium bright stars with soft glow (26 stars)
  for (let i = 0; i < 26; i++) {
    bgStars.push({
      nx: prng(),
      ny: prng(),
      depth: 0.45 + prng() * 0.45,
      r: 1.4 + prng() * 1.0,
      alpha: 0.48 + prng() * 0.34,
      tint: BG_TINTS[Math.floor(prng() * BG_TINTS.length)],
      tier: 1,
    });
  }
  // Prominent hero stars with crisp 4-point diffraction glints (11 stars)
  for (let i = 0; i < 11; i++) {
    bgStars.push({
      nx: prng(),
      ny: prng(),
      depth: 0.72 + prng() * 0.38,
      r: 2.3 + prng() * 1.35,
      alpha: 0.72 + prng() * 0.26,
      tint: BG_TINTS[Math.floor(prng() * BG_TINTS.length)],
      tier: 2,
    });
  }

  // Camera & rotation state (elevated cosmic perspective; steeper top-down on portrait mobile)
  const getDefaultAngles = () => (
    window.innerWidth < 640
      ? { yaw: 0.16, pitch: 1.12 }
      : { yaw: 0.10, pitch: 0.86 }
  );
  const MAX_PITCH = 1.32;
  const MIN_PITCH = -1.05;

  let { yaw, pitch } = getDefaultAngles();
  let velYaw = 0;
  let velPitch = 0;
  let targetYaw = null;
  let targetPitch = null;
  let orbitTime = 0;

  let activeProject = null;
  let hasDraggedOnce = false;

  const setActiveProject = (id) => {
    activeProject = id || null;
    for (const n of nodes) {
      n.el.classList.toggle('kin', n.id === activeProject);
    }
    requestDraw();
  };

  const easeToAngles = (nextYaw, nextPitch) => {
    const clampedPitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, nextPitch));
    const diff = ((nextYaw - yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    if (still.matches) {
      yaw += diff;
      pitch = clampedPitch;
      targetYaw = null;
      targetPitch = null;
      velYaw = 0;
      velPitch = 0;
      renderFrame(0);
    } else {
      targetYaw = yaw + diff;
      targetPitch = clampedPitch;
      velYaw = 0;
      velPitch = 0;
      requestDraw();
    }
  };

  for (const n of nodes) {
    n.el.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'touch' && !dragging) setActiveProject(n.id);
    });
    n.el.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'touch') setActiveProject(null);
    });
    n.el.addEventListener('focus', () => {
      setActiveProject(n.id);
      if (n.z < 0.05) {
        const u = orbitPoint(n.spec, n.angle);
        easeToAngles(-Math.atan2(u.x, u.z), getDefaultAngles().pitch);
      }
    });
    n.el.addEventListener('blur', () => setActiveProject(null));
    n.el.addEventListener('click', (e) => {
      if (suppressClick) {
        e.preventDefault();
        e.stopPropagation();
      }
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      const def = getDefaultAngles();
      easeToAngles(def.yaw, def.pitch);
    });
  }

  // Pointer drag-to-orbit with 6px click-vs-drag threshold
  let pointerDown = false;
  let dragging = false;
  let activePointerId = null;
  let startX = 0, startY = 0, lastX = 0, lastY = 0;
  let suppressClick = false;

  sky.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.target.closest('.atlas-hud, .mini-panel')) return;
    pointerDown = true;
    dragging = false;
    activePointerId = e.pointerId;
    startX = lastX = e.clientX;
    startY = lastY = e.clientY;
    velYaw = 0;
    velPitch = 0;
    targetYaw = null;
    targetPitch = null;
  });

  sky.addEventListener('pointermove', (e) => {
    if (!pointerDown || e.pointerId !== activePointerId) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (!dragging) {
      if (Math.hypot(e.clientX - startX, e.clientY - startY) < 6) return;
      dragging = true;
      sky.classList.add('is-dragging');
      setActiveProject(null);
      try { sky.setPointerCapture(e.pointerId); } catch (_) {}
      if (!hasDraggedOnce) {
        hasDraggedOnce = true;
        if (dragHint) dragHint.classList.add('is-hidden');
      }
    }
    lastX = e.clientX;
    lastY = e.clientY;
    const sens = 1 / Math.max(220, systemR * 1.1);
    const dYaw = dx * sens;
    const dPitch = dy * sens;
    yaw += dYaw;
    pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, pitch + dPitch));
    velYaw = dYaw * 0.85;
    velPitch = dPitch * 0.85;
    requestDraw();
  });

  const endDrag = (e) => {
    if (!pointerDown || (e && e.pointerId !== activePointerId)) return;
    const wasDragging = dragging;
    pointerDown = false;
    dragging = false;
    activePointerId = null;
    sky.classList.remove('is-dragging');
    if (wasDragging) {
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 60);
      if (still.matches) { velYaw = 0; velPitch = 0; }
      requestDraw();
    }
  };

  sky.addEventListener('pointerup', endDrag);
  sky.addEventListener('pointercancel', endDrag);
  sky.addEventListener('dblclick', (e) => {
    if (e.target.closest('.star, .atlas-hud, .mini-panel')) return;
    const def = getDefaultAngles();
    easeToAngles(def.yaw, def.pitch);
  });

  // HiDPI Canvas setup
  let canvas = null;
  let ctx = null;
  let cw = 0, ch = 0, dpr = 1;
  let cx = 0, cy = 0, systemR = 260;
  let raf = 0, lastTs = 0, skyVisible = true;

  const ensureCanvas = () => {
    if (canvas || !skyDeep) return;
    canvas = document.createElement('canvas');
    canvas.className = 'sky-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    skyDeep.append(canvas);
    ctx = canvas.getContext('2d');
    skyDeep.classList.add('has-canvas');
  };

  const resizeCanvas = () => {
    if (!canvas || !skyDeep) return;
    const rect = skyDeep.getBoundingClientRect();
    cw = rect.width;
    ch = rect.height;
    if (!cw || !ch) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = cw * 0.5;
    cy = ch * 0.46;
    const maxR = cw < 640
      ? Math.min(cw * 0.42, ch * 0.31)
      : Math.min(cw * 0.28, ch * 0.36, 285);
    systemR = Math.max(122, maxR);
    for (const n of nodes) {
      const tag = n.el.querySelector('.planet-tag');
      n.halfW = (tag ? tag.offsetWidth : n.el.offsetWidth) * 0.5;
      n.tagH = tag ? tag.offsetHeight : 44;
    }
  };

  const project = (u, cosY, sinY, cosP, sinP, camDist) => {
    const x1 = u.x * cosY + u.z * sinY;
    const z1 = -u.x * sinY + u.z * cosY;
    const y2 = u.y * cosP - z1 * sinP;
    const z2 = u.y * sinP + z1 * cosP;
    const p = camDist / (camDist - z2 * systemR);
    return {
      x: cx + x1 * systemR * p,
      y: cy - y2 * systemR * p,
      z: z2,
      p,
    };
  };

  const drawPlanet = (n, x, y, r, isLit) => {
    const { spec } = n;
    const sunDx = cx - x;
    const sunDy = cy - y;
    const sunDist = Math.hypot(sunDx, sunDy) || 1;
    const lx = (sunDx / sunDist) * r * 0.42;
    const ly = (sunDy / sunDist) * r * 0.42;

    // Back half of planetary ring (Small projects)
    if (spec.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.34);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.95, r * 0.52, 0, Math.PI, Math.PI * 2);
      ctx.strokeStyle = isLit ? 'rgba(238, 244, 255, 0.52)' : 'rgba(210, 224, 246, 0.28)';
      ctx.lineWidth = Math.max(2, r * 0.14);
      ctx.stroke();
      ctx.restore();
    }

    // Soft atmospheric outer glow
    const haloR = r * (isLit ? 2.45 : 1.95);
    const halo = ctx.createRadialGradient(x, y, r * 0.65, x, y, haloR);
    halo.addColorStop(0, `rgba(${spec.atmo}, ${isLit ? 0.34 : 0.18})`);
    halo.addColorStop(0.55, `rgba(${spec.atmo}, ${isLit ? 0.11 : 0.05})`);
    halo.addColorStop(1, `rgba(${spec.atmo}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Shaded 3D planet sphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    const sphere = ctx.createRadialGradient(
      x + lx, y + ly, r * 0.08,
      x - lx * 0.35, y - ly * 0.35, r * 1.25
    );
    sphere.addColorStop(0, spec.light);
    sphere.addColorStop(0.42, spec.mid);
    sphere.addColorStop(1, spec.dark);
    ctx.fillStyle = sphere;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Subtle atmospheric cloud bands
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.26);
    ctx.fillStyle = spec.band;
    ctx.fillRect(-r * 1.2, -r * 0.44, r * 2.4, r * 0.22);
    ctx.fillRect(-r * 1.2, r * 0.12, r * 2.4, r * 0.16);
    ctx.restore();

    // Subtle dark terminator crescent on the far side
    const shade = ctx.createRadialGradient(
      x + lx * 1.15, y + ly * 1.15, r * 0.48,
      x, y, r * 1.12
    );
    shade.addColorStop(0, 'rgba(4, 9, 20, 0)');
    shade.addColorStop(0.75, 'rgba(4, 9, 20, 0.22)');
    shade.addColorStop(1, 'rgba(3, 7, 16, 0.68)');
    ctx.fillStyle = shade;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    ctx.restore();

    // Crisp atmospheric rim highlight
    ctx.strokeStyle = `rgba(${spec.atmo}, ${isLit ? 0.85 : 0.44})`;
    ctx.lineWidth = isLit ? 1.5 : 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    // Front half of planetary ring + 4 companion moons (Small projects)
    if (spec.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.34);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.95, r * 0.52, 0, 0, Math.PI);
      ctx.strokeStyle = isLit ? 'rgba(238, 244, 255, 0.70)' : 'rgba(214, 228, 248, 0.44)';
      ctx.lineWidth = Math.max(2.2, r * 0.15);
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.62, r * 0.42, 0, 0, Math.PI);
      ctx.strokeStyle = 'rgba(238, 244, 255, 0.20)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    if (spec.moons) {
      for (const m of spec.moons) {
        const ma = m.phase + orbitTime * m.speed;
        const mx = x + Math.cos(ma) * r * m.dist;
        const my = y + Math.sin(ma) * r * m.dist * 0.42;
        const mr = Math.max(1.8, m.r * (r / spec.radius));
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  const renderFrame = (dt) => {
    if (!ctx || !cw || !ch) return;
    const step = dt ? Math.min(dt, 64) / 16.7 : 0;

    if (!still.matches && step > 0) {
      orbitTime += step * 16.7;
      if (!activeProject && !dragging) {
        for (const n of nodes) {
          n.angle += n.spec.speed * step;
        }
      }
    }

    if (!dragging && step > 0) {
      if (targetYaw !== null && targetPitch !== null) {
        const dy = targetYaw - yaw;
        const dp = targetPitch - pitch;
        if (Math.abs(dy) < 0.0015 && Math.abs(dp) < 0.0015) {
          yaw = targetYaw;
          pitch = targetPitch;
          targetYaw = null;
          targetPitch = null;
        } else {
          const k = 1 - Math.pow(0.84, step);
          yaw += dy * k;
          pitch += dp * k;
        }
      } else if (Math.abs(velYaw) > 0.00005 || Math.abs(velPitch) > 0.00005) {
        yaw += velYaw * step;
        pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, pitch + velPitch * step));
        const damp = Math.pow(0.92, step);
        velYaw *= damp;
        velPitch *= damp;
      } else {
        velYaw = 0;
        velPitch = 0;
      }
    }

    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
    const camDist = systemR * 3.6;

    ctx.clearRect(0, 0, cw, ch);

    // 1. Deep-space starfield with larger, brighter stars and soft glints
    const bgOffX = -yaw * 22;
    const bgOffY = -pitch * 22;
    for (let i = 0; i < bgStars.length; i++) {
      const s = bgStars[i];
      let bx = (s.nx * cw + bgOffX * s.depth) % cw;
      let by = (s.ny * ch + bgOffY * s.depth) % ch;
      if (bx < 0) bx += cw;
      if (by < 0) by += ch;

      if (s.tier >= 1) {
        const glowR = s.r * (s.tier === 2 ? 4.4 : 2.9);
        const g = ctx.createRadialGradient(bx, by, 0, bx, by, glowR);
        g.addColorStop(0, `rgba(${s.tint}, ${(s.alpha * 0.52).toFixed(3)})`);
        g.addColorStop(0.45, `rgba(${s.tint}, ${(s.alpha * 0.14).toFixed(3)})`);
        g.addColorStop(1, `rgba(${s.tint}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, glowR, 0, Math.PI * 2);
        ctx.fill();
      }

      if (s.tier === 2) {
        const spike = s.r * 3.2;
        ctx.strokeStyle = `rgba(${s.tint}, ${(s.alpha * 0.42).toFixed(3)})`;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(bx - spike, by);
        ctx.lineTo(bx + spike, by);
        ctx.moveTo(bx, by - spike);
        ctx.lineTo(bx, by + spike);
        ctx.stroke();
      }

      ctx.fillStyle = `rgba(${s.tint}, ${s.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(bx, by, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Luminous central star / galactic core
    const coreR = Math.max(24, systemR * 0.13);
    const coreHalo = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 3.2);
    coreHalo.addColorStop(0, 'rgba(244, 248, 255, 0.36)');
    coreHalo.addColorStop(0.18, 'rgba(176, 210, 255, 0.16)');
    coreHalo.addColorStop(0.55, 'rgba(92, 136, 210, 0.05)');
    coreHalo.addColorStop(1, 'rgba(92, 136, 210, 0)');
    ctx.fillStyle = coreHalo;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR * 3.2, 0, Math.PI * 2);
    ctx.fill();

    const sunCore = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 0.44);
    sunCore.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    sunCore.addColorStop(0.45, 'rgba(214, 232, 255, 0.55)');
    sunCore.addColorStop(1, 'rgba(147, 197, 253, 0)');
    ctx.fillStyle = sunCore;
    ctx.beginPath();
    ctx.arc(cx, cy, coreR * 0.44, 0, Math.PI * 2);
    ctx.fill();

    // 3. 3D planetary orbits (depth-cued, illuminated on hover/focus)
    ctx.lineCap = 'round';
    for (let o = 0; o < orbitLoops.length; o++) {
      const loop = orbitLoops[o];
      const lit = activeProject === loop.id;
      let prev = null;
      for (let i = 0; i < loop.pts.length; i++) {
        const pt = project(loop.pts[i], cosY, sinY, cosP, sinP, camDist);
        if (prev) {
          const mz = (prev.z + pt.z) * 0.5;
          const depthK = Math.max(0.18, Math.min(1, (mz + 1.1) / 2.2));
          if (lit) {
            ctx.strokeStyle = `rgba(${loop.node.spec.atmo}, ${(0.22 + depthK * 0.52).toFixed(3)})`;
            ctx.lineWidth = 1.35;
          } else {
            ctx.strokeStyle = `rgba(198, 218, 248, ${(0.05 + depthK * 0.13).toFixed(3)})`;
            ctx.lineWidth = 0.85;
          }
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(pt.x, pt.y);
          ctx.stroke();
        }
        prev = pt;
      }
    }

    // 4. Project planets, depth-sort back-to-front, render 3D spheres & position DOM labels
    const mobileScale = cw < 640 ? 0.78 : 1;
    const projected = nodes.map((n) => {
      const u = orbitPoint(n.spec, n.angle);
      const pt = project(u, cosY, sinY, cosP, sinP, camDist);
      const tDepth = Math.max(0, Math.min(1, (pt.z + 1.15) / 2.3));
      const isLit = activeProject === n.id;
      const rScale = (0.76 + tDepth * 0.36) * mobileScale * (isLit ? 1.12 : 1);
      const pr = n.spec.radius * rScale;
      n.sx = pt.x;
      n.sy = pt.y;
      n.z = pt.z;
      n.pr = pr;
      return { n, pt, tDepth, isLit, pr };
    });

    projected.sort((a, b) => a.pt.z - b.pt.z);

    // 2D label collision-avoidance pass so planet tags never overlap each other
    const leftSafe = cw > 1120 && panelsByName.get('contact')?.classList.contains('is-open') ? 356 : 10;
    const rightSafe = cw > 1120 && panelsByName.get('about')?.classList.contains('is-open') ? cw - 414 : cw - 10;
    const boxes = projected.map(({ n, pt, pr }) => {
      const hw = (n.halfW || 96) + 6;
      const hh = ((n.tagH || 48) * 0.5) + 5;
      const baseY = pt.y + pr + 11 + (n.tagH || 48) * 0.5;
      const clampedX = Math.max(leftSafe + hw, Math.min(rightSafe - hw, pt.x));
      return { n, pt, pr, hw, hh, x: clampedX, y: baseY, baseY };
    });

    for (let iter = 0; iter < 6; iter++) {
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const ox = (a.hw + b.hw) - Math.abs(dx);
          const oy = (a.hh + b.hh) - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            const dirY = dy === 0 ? (a.pt.y <= b.pt.y ? 1 : -1) : (dy > 0 ? 1 : -1);
            const push = oy * 0.54;
            a.y -= dirY * push;
            b.y += dirY * push;
          }
        }
      }
      for (const b of boxes) {
        const minY = 92 + b.hh;
        const maxY = ch - 68 - b.hh;
        b.y = Math.max(minY, Math.min(maxY, b.y));
      }
    }

    for (let i = 0; i < projected.length; i++) {
      const { n, pt, tDepth, isLit, pr } = projected[i];
      const box = boxes[i];
      drawPlanet(n, pt.x, pt.y, pr, isLit);

      const opacity = isLit ? 1 : (0.62 + tDepth * 0.38);
      const hitSize = Math.max(44, Math.round(pr * 2.25));
      if (n.hitEl && hitSize !== n.lastHitSize) {
        n.lastHitSize = hitSize;
        n.hitEl.style.width = `${hitSize}px`;
        n.hitEl.style.height = `${hitSize}px`;
      }

      const targetX = box.x - pt.x;
      const targetY = pr + 11 + (box.y - box.baseY);
      if (n.smoothX === null || still.matches) {
        n.smoothX = targetX;
        n.smoothY = targetY;
      } else {
        n.smoothX += (targetX - n.smoothX) * 0.22;
        n.smoothY += (targetY - n.smoothY) * 0.22;
      }

      n.el.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0)`;
      if (n.tagEl) {
        n.tagEl.style.transform = `translate3d(calc(-50% + ${n.smoothX.toFixed(1)}px), ${n.smoothY.toFixed(1)}px, 0)`;
      }
      n.el.style.opacity = opacity.toFixed(2);
      const nextZ = isLit ? 120 : Math.round(30 + tDepth * 50);
      if (nextZ !== n.lastZ) {
        n.lastZ = nextZ;
        n.el.style.zIndex = String(nextZ);
      }
      n.el.classList.toggle('is-back', pt.z < -0.25 && !isLit);
    }
  };

  const needsLoop = () =>
    skyVisible && !document.hidden && (
      dragging ||
      targetYaw !== null ||
      Math.abs(velYaw) > 0.00005 ||
      Math.abs(velPitch) > 0.00005 ||
      !still.matches
    );

  const tick = (now) => {
    raf = 0;
    const dt = lastTs ? now - lastTs : 16.7;
    lastTs = now;
    renderFrame(dt);
    if (needsLoop()) {
      raf = requestAnimationFrame(tick);
    } else {
      lastTs = 0;
    }
  };

  const requestDraw = () => {
    if (!canvas) return;
    if (!raf) {
      lastTs = 0;
      raf = requestAnimationFrame(tick);
    }
  };

  new IntersectionObserver((entries) => {
    skyVisible = entries[0].isIntersecting;
    if (skyVisible) requestDraw();
  }).observe(sky);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && skyVisible) requestDraw();
  });

  new ResizeObserver(() => {
    requestAnimationFrame(() => {
      resizeCanvas();
      renderFrame(0);
    });
  }).observe(sky);

  still.addEventListener('change', () => {
    updateScrollEffects();
    if (still.matches) {
      velYaw = 0;
      velPitch = 0;
      renderFrame(0);
    } else {
      requestDraw();
    }
  });

  onLangChange.push(() => {
    requestAnimationFrame(() => {
      for (const n of nodes) {
        const tag = n.el.querySelector('.planet-tag');
        n.halfW = (tag ? tag.offsetWidth : n.el.offsetWidth) * 0.5;
      }
      renderFrame(0);
    });
  });

  ensureCanvas();
  resizeCanvas();
  renderFrame(0);
  if (needsLoop()) requestDraw();
})();
