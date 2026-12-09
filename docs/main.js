// Shared: language switching, scroll reveals, modal dialogs, Lightbox, copy command.
// Project pages: quiet compact screenshot viewer. Homepage: volumetric orbital planisphere.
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

  const onLangChange = [];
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
     2. Modal dialogs (<dialog>): Release History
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
     2b. Corner Info Panels (Homepage: Contact left, About right + Central Sun)
     ------------------------------------------------------------------------ */
  const panelEls = [...document.querySelectorAll('[data-panel]')];
  const panelTriggers = [...document.querySelectorAll('[data-toggle-panel]')];
  const panelsByName = new Map(panelEls.map((el) => [el.dataset.panel, el]));
  const openPanels = new Set();
  const onPanelChange = [];
  let closeAllPanels = () => {};

  if (panelsByName.size) {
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

    const syncPanelState = () => {
      const skyEl = document.querySelector('.sky');
      if (skyEl) skyEl.classList.toggle('has-open-panel', openPanels.size > 0);
      for (const fn of onPanelChange) fn();
    };

    const closePanel = (name, restoreFocus = false) => {
      const el = panelsByName.get(name);
      if (!el || !openPanels.has(name)) return;
      openPanels.delete(name);
      el.classList.remove('is-open');
      syncTrigger(name);
      syncPanelState();
      const finalize = () => {
        if (openPanels.has(name)) return;
        el.hidden = true;
      };
      if (still.matches) finalize();
      else hideTimers.set(name, setTimeout(finalize, 260));
      if (restoreFocus) {
        const opener = openers.get(name);
        if (opener && typeof opener.focus === 'function') {
          opener.focus({ preventScroll: true });
        }
      }
    };

    const openPanel = (name, triggerEl) => {
      const el = panelsByName.get(name);
      if (!el) return;
      if (window.innerWidth <= 720) {
        for (const other of [...openPanels]) {
          if (other !== name) closePanel(other, false);
        }
      }
      clearTimeout(hideTimers.get(name));
      if (triggerEl) openers.set(name, triggerEl);
      openPanels.add(name);
      syncTrigger(name);
      syncPanelState();
      el.hidden = false;
      requestAnimationFrame(() => {
        el.classList.add('is-open');
      });
    };

    closeAllPanels = (restoreFocus = false) => {
      if (!openPanels.size) return;
      const activeList = [...openPanels];
      const last = activeList[activeList.length - 1];
      for (const name of activeList) {
        closePanel(name, restoreFocus && name === last);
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
        closeAllPanels(true);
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
     2d. Copy command button in Examples panel
     ------------------------------------------------------------------------ */
  for (const btn of document.querySelectorAll('[data-copy-cmd]')) {
    let resetTimer = 0;
    const copyText = (text) => {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        return navigator.clipboard.writeText(text);
      }
      return new Promise((resolve, reject) => {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.append(ta);
        ta.select();
        try {
          document.execCommand('copy');
          resolve();
        } catch (err) {
          reject(err);
        } finally {
          ta.remove();
        }
      });
    };

    btn.addEventListener('click', () => {
      const cmd = btn.getAttribute('data-copy-cmd');
      if (!cmd) return;
      copyText(cmd).then(() => {
        clearTimeout(resetTimer);
        btn.classList.add('is-copied');
        resetTimer = setTimeout(() => {
          btn.classList.remove('is-copied');
        }, 1800);
      }).catch(() => {});
    });
  }

  /* ------------------------------------------------------------------------
     3. Built-in Lightbox (<dialog>) + Simplified Quiet Screenshot Viewer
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
    const bar = g.querySelector('.shot-bar');
    const strip = g.querySelector('.shot-strip');
    if (strip) strip.hidden = true;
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
    let setCount = () => {};
    let syncDots = () => {};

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
      syncDots();
    };

    const show = (i) => {
      idx = (i + slides.length) % slides.length;
      paint(slides[idx]);
    };

    const openCurrentInLightbox = (triggerEl) => getLightbox().open(slides, idx, triggerEl, (newIdx) => {
      if (newIdx !== idx) show(newIdx);
    });

    link.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (openCurrentInLightbox(link)) e.preventDefault();
    });

    if (bar) {
      const controls = document.createElement('div');
      controls.className = 'shot-rail-tools';

      if (slides.length > 1) {
        const dotsWrap = document.createElement('div');
        dotsWrap.className = 'shot-dots';
        const dotBtns = slides.map((s, i) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'shot-dot';
          const lblEn = s.capTextEn || `Screenshot ${i + 1}`;
          const lblRu = s.capTextRu || `Скриншот ${i + 1}`;
          b.setAttribute('data-label-en', lblEn);
          b.setAttribute('data-label-ru', lblRu);
          b.setAttribute('aria-label', lang() === 'ru' ? lblRu : lblEn);
          b.addEventListener('click', () => show(i));
          dotsWrap.append(b);
          return b;
        });

        syncDots = () => {
          dotBtns.forEach((b, i) => {
            if (i === idx) b.setAttribute('aria-current', 'true');
            else b.removeAttribute('aria-current');
          });
        };

        const count = document.createElement('span');
        count.className = 'shot-count';
        const cEn = document.createElement('span');
        const cRu = document.createElement('span');
        const cNum = document.createElement('span');
        cEn.lang = 'en'; cEn.className = 'en vh';
        cRu.lang = 'ru'; cRu.className = 'ru vh';
        cNum.setAttribute('aria-hidden', 'true');
        count.append(cEn, cRu, cNum);

        setCount = () => {
          cEn.textContent = `Screenshot ${idx + 1} of ${slides.length}`;
          cRu.textContent = `Скриншот ${idx + 1} из ${slides.length}`;
          cNum.textContent = `${idx + 1} / ${slides.length}`;
        };

        const prevBtn = document.createElement('button');
        prevBtn.type = 'button';
        prevBtn.className = 'shot-rail-btn';
        prevBtn.setAttribute('data-label-en', 'Previous screenshot');
        prevBtn.setAttribute('data-label-ru', 'Предыдущий скриншот');
        prevBtn.setAttribute('aria-label', lang() === 'ru' ? 'Предыдущий скриншот' : 'Previous screenshot');
        prevBtn.innerHTML = '<svg class="ic ic--sm" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m15 18-6-6 6-6"/></svg>';

        const nextBtn = document.createElement('button');
        nextBtn.type = 'button';
        nextBtn.className = 'shot-rail-btn';
        nextBtn.setAttribute('data-label-en', 'Next screenshot');
        nextBtn.setAttribute('data-label-ru', 'Следующий скриншот');
        nextBtn.setAttribute('aria-label', lang() === 'ru' ? 'Следующий скриншот' : 'Next screenshot');
        nextBtn.innerHTML = '<svg class="ic ic--sm" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9 18 6-6-6-6"/></svg>';

        prevBtn.addEventListener('click', () => show(idx - 1));
        nextBtn.addEventListener('click', () => show(idx + 1));

        controls.append(dotsWrap, count, prevBtn, nextBtn);

        g.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowLeft') { e.preventDefault(); show(idx - 1); }
          else if (e.key === 'ArrowRight') { e.preventDefault(); show(idx + 1); }
        });

        let touchStartX = 0;
        let touchStartY = 0;
        link.addEventListener('touchstart', (e) => {
          if (e.touches.length !== 1) return;
          touchStartX = e.touches[0].clientX;
          touchStartY = e.touches[0].clientY;
        }, { passive: true });
        link.addEventListener('touchend', (e) => {
          if (!e.changedTouches.length) return;
          const dx = e.changedTouches[0].clientX - touchStartX;
          const dy = e.changedTouches[0].clientY - touchStartY;
          if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            show(dx < 0 ? idx + 1 : idx - 1);
          }
        }, { passive: true });

        setCount();
        syncDots();
      }

      const expandBtn = document.createElement('button');
      expandBtn.type = 'button';
      expandBtn.className = 'shot-rail-btn';
      expandBtn.setAttribute('data-label-en', 'Open full size');
      expandBtn.setAttribute('data-label-ru', 'Открыть крупно');
      expandBtn.setAttribute('aria-label', lang() === 'ru' ? 'Открыть крупно' : 'Open full size');
      expandBtn.innerHTML = '<svg class="ic ic--sm" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
      expandBtn.addEventListener('click', () => openCurrentInLightbox(expandBtn));
      controls.append(expandBtn);
      bar.append(controls);
    }
  }

  /* Small projects page standalone screenshot lightbox */
  for (const fig of document.querySelectorAll('.cluster-shot')) {
    const a = fig.querySelector('a');
    const img = fig.querySelector('img');
    const capEl = fig.querySelector('figcaption');
    if (!a || !img) continue;
    const cardTitle = fig.closest('.cluster-card, .cluster-plate')?.querySelector('h2')?.textContent.trim() || '';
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
     4. Geometric Scroll Reveals (only arms elements strictly below the fold)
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
        { threshold: 0.05, rootMargin: '0px 0px -3% 0px' }
      );
      for (const el of pending) io.observe(el);
      still.addEventListener('change', () => {
        if (!still.matches) return;
        for (const el of pending) el.dataset.reveal = 'in';
      });
    }
  }

  /* ------------------------------------------------------------------------
     5. Shared Scroll Motion: starfield parallax, geometric backdrop & horizon
     ------------------------------------------------------------------------ */
  const horizonStage = document.querySelector('.horizon-stage');
  const sky = document.querySelector('.sky');

  let scrollQueued = false;
  const updateScrollEffects = () => {
    scrollQueued = false;
    if (still.matches) {
      root.style.setProperty('--scroll-y', '0px');
      root.style.setProperty('--scroll-p', '0');
      if (horizonStage) horizonStage.style.setProperty('--horizon-p', '1');
      return;
    }
    const sy = Math.max(scrollY, 0);
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    root.style.setProperty('--scroll-y', `${sy.toFixed(1)}px`);
    root.style.setProperty('--scroll-p', (sy / maxScroll).toFixed(4));

    if (horizonStage) {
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
     5b. Subpage Subtle Pinpoint Starfield Canvas (.bg-parallax)
     ------------------------------------------------------------------------ */
  const bgParallax = document.querySelector('.bg-parallax');
  if (bgParallax) {
    const bgCanvas = document.createElement('canvas');
    bgCanvas.className = 'bg-stars-canvas';
    bgCanvas.setAttribute('aria-hidden', 'true');
    bgParallax.append(bgCanvas);
    bgParallax.classList.add('has-canvas');
    const bctx = bgCanvas.getContext('2d');

    let bSeed = 88421;
    const bPrng = () => {
      bSeed = (bSeed * 1664525 + 1013904223) >>> 0;
      return bSeed / 4294967296;
    };
    const SUB_TINTS = ['240,238,230', '220,228,242', '202,216,238', '246,232,206'];
    const subStars = [];
    for (let i = 0; i < 110; i++) {
      subStars.push({
        nx: bPrng(),
        ny: bPrng(),
        depth: 0.14 + bPrng() * 0.44,
        r: 0.55 + bPrng() * 0.65,
        alpha: 0.20 + bPrng() * 0.30,
        phase: bPrng() * Math.PI * 2,
        speed: 0.00055 + bPrng() * 0.00085,
        tint: SUB_TINTS[Math.floor(bPrng() * SUB_TINTS.length)],
        bright: false,
      });
    }
    for (let i = 0; i < 18; i++) {
      subStars.push({
        nx: bPrng(),
        ny: bPrng(),
        depth: 0.42 + bPrng() * 0.40,
        r: 1.05 + bPrng() * 0.55,
        alpha: 0.38 + bPrng() * 0.24,
        phase: bPrng() * Math.PI * 2,
        speed: 0.0007 + bPrng() * 0.0009,
        tint: SUB_TINTS[Math.floor(bPrng() * SUB_TINTS.length)],
        bright: true,
      });
    }

    let bw = 0, bh = 0, bRaf = 0;
    const resizeBgStars = () => {
      const rect = bgParallax.getBoundingClientRect();
      bw = rect.width;
      bh = rect.height;
      if (!bw || !bh) return;
      const d = Math.min(window.devicePixelRatio || 1, 2);
      bgCanvas.width = Math.round(bw * d);
      bgCanvas.height = Math.round(bh * d);
      bctx.setTransform(d, 0, 0, d, 0, 0);
    };

    const drawSubStars = (now) => {
      bRaf = 0;
      if (!bctx || !bw || !bh) return;
      bctx.clearRect(0, 0, bw, bh);
      const sy = still.matches ? 0 : Math.max(scrollY, 0);
      for (let i = 0; i < subStars.length; i++) {
        const s = subStars[i];
        const x = s.nx * bw;
        let y = (s.ny * bh - sy * s.depth * 0.14) % bh;
        if (y < 0) y += bh;
        const tw = still.matches ? 1 : (0.80 + 0.20 * Math.sin(now * s.speed + s.phase));
        const a = s.alpha * tw;
        if (s.bright) {
          const gr = s.r * 2.5;
          const g = bctx.createRadialGradient(x, y, 0, x, y, gr);
          g.addColorStop(0, `rgba(${s.tint}, ${(a * 0.34).toFixed(3)})`);
          g.addColorStop(1, `rgba(${s.tint}, 0)`);
          bctx.fillStyle = g;
          bctx.beginPath();
          bctx.arc(x, y, gr, 0, Math.PI * 2);
          bctx.fill();
        }
        bctx.fillStyle = `rgba(${s.tint}, ${a.toFixed(3)})`;
        bctx.beginPath();
        bctx.arc(x, y, s.r, 0, Math.PI * 2);
        bctx.fill();
      }
      if (!still.matches && !document.hidden) {
        bRaf = requestAnimationFrame(drawSubStars);
      }
    };

    const kickSubStars = () => {
      if (!bRaf) bRaf = requestAnimationFrame(drawSubStars);
    };

    resizeBgStars();
    kickSubStars();
    window.addEventListener('resize', () => { resizeBgStars(); kickSubStars(); }, { passive: true });
    window.addEventListener('scroll', () => { if (still.matches) return; kickSubStars(); }, { passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) kickSubStars(); });
    still.addEventListener('change', () => {
      updateScrollEffects();
      kickSubStars();
    });
  }

  /* ------------------------------------------------------------------------
     6. Astrolabe Geometric Orbital Atlas + List Mode (Homepage)
        - Distinct rotating 3D geometric abstractions per project (shaded facets + edges)
        - Enlarged, raised luminous central Sun with counter-rotating astrolabe rings
        - Orbit / List view switcher preserving Contact and About corner panels
     ------------------------------------------------------------------------ */
  if (!sky) {
    still.addEventListener('change', updateScrollEffects);
    return;
  }

  const skyDeep = sky.querySelector('.sky-deep');
  const stars = [...sky.querySelectorAll('.star')];
  const sunNode = sky.querySelector('[data-sun-node]');
  const sunHitEl = sunNode ? sunNode.querySelector('.sun-hit') : null;
  const sunTagEl = sunNode ? sunNode.querySelector('.sun-tag') : null;
  const resetBtn = sky.querySelector('[data-globe-reset]');
  const readoutEl = sky.querySelector('[data-atlas-readout]');
  const readoutDot = sky.querySelector('[data-readout-dot]');
  const readoutText = sky.querySelector('[data-readout-text]');
  const listEl = sky.querySelector('[data-atlas-list]');
  const viewBtns = [...document.querySelectorAll('[data-atlas-view]')];

  let atlasView = 'orbit';

  // Build normalized 3D polyhedron meshes (vertices + outward-wound faces)
  const norm3 = (v) => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const orientFaces = (verts, faces) =>
    faces.map((f) => {
      const a = verts[f[0]], b = verts[f[1]], c = verts[f[2]];
      const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [
        ab[1] * ac[2] - ab[2] * ac[1],
        ab[2] * ac[0] - ab[0] * ac[2],
        ab[0] * ac[1] - ab[1] * ac[0],
      ];
      let cx0 = 0, cy0 = 0, cz0 = 0;
      for (const idx of f) {
        cx0 += verts[idx][0];
        cy0 += verts[idx][1];
        cz0 += verts[idx][2];
      }
      return (n[0] * cx0 + n[1] * cy0 + n[2] * cz0) < 0 ? [...f].reverse() : f;
    });

  const buildMesh = (shape) => {
    if (shape === 'octahedron') {
      const verts = [
        [0, 1.06, 0], [0, -1.06, 0],
        [0.98, 0, 0], [-0.98, 0, 0],
        [0, 0, 0.98], [0, 0, -0.98],
      ];
      const faces = [
        [0, 2, 4], [0, 4, 3], [0, 3, 5], [0, 5, 2],
        [1, 4, 2], [1, 3, 4], [1, 5, 3], [1, 2, 5],
      ];
      return { verts, faces: orientFaces(verts, faces) };
    }
    if (shape === 'hexprism') {
      const verts = [];
      const r = 0.86, h = 0.62;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        verts.push([Math.cos(a) * r, h, Math.sin(a) * r]);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        verts.push([Math.cos(a) * r, -h, Math.sin(a) * r]);
      }
      verts.push([0, 1.02, 0]);
      verts.push([0, -1.02, 0]);
      const faces = [];
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6;
        faces.push([i, j, j + 6, i + 6]);
        faces.push([12, i, j]);
        faces.push([13, j + 6, i + 6]);
      }
      return { verts, faces: orientFaces(verts, faces) };
    }
    if (shape === 'icosahedron') {
      const t = (1 + Math.sqrt(5)) / 2;
      const verts = [
        [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
        [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
        [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
      ].map(norm3);
      const faces = [
        [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
        [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
        [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
        [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
      ];
      return { verts, faces: orientFaces(verts, faces) };
    }
    if (shape === 'bipyramid') {
      const verts = [[0, 1.12, 0], [0, -1.12, 0]];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        verts.push([Math.cos(a) * 0.94, 0, Math.sin(a) * 0.94]);
      }
      const faces = [];
      for (let i = 0; i < 5; i++) {
        const j = (i + 1) % 5;
        faces.push([0, i + 2, j + 2]);
        faces.push([1, j + 2, i + 2]);
      }
      return { verts, faces: orientFaces(verts, faces) };
    }
    // cuboctahedron (Small projects)
    const verts = [
      [1, 1, 0], [1, -1, 0], [-1, 1, 0], [-1, -1, 0],
      [1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1],
      [0, 1, 1], [0, 1, -1], [0, -1, 1], [0, -1, -1],
    ].map(norm3);
    const faces = [
      [0, 8, 2, 9], [1, 11, 3, 10], [0, 4, 1, 5],
      [2, 7, 3, 6], [4, 8, 6, 10], [5, 11, 7, 9],
      [0, 4, 8], [0, 9, 5], [1, 10, 4], [1, 5, 11],
      [2, 8, 6], [2, 7, 9], [3, 6, 10], [3, 11, 7],
    ];
    return { verts, faces: orientFaces(verts, faces) };
  };

  const PLANET_SPECS = {
    'execspec': {
      orbitR: 0.42,
      angle: -2.28,
      speed: 0.00018,
      spin: 0.00046,
      tumble: 0.00028,
      tiltX: 0.12,
      tiltZ: -0.08,
      axisTilt: -0.22,
      radius: 28,
      shape: 'octahedron',
      equatorRing: true,
      rgb: [127, 181, 240],
      atmo: '127, 181, 240',
    },
    'insales-scraper': {
      orbitR: 0.59,
      angle: -0.54,
      speed: 0.00014,
      spin: 0.00040,
      tumble: 0.00024,
      tiltX: -0.10,
      tiltZ: 0.10,
      axisTilt: 0.24,
      radius: 27,
      shape: 'hexprism',
      equatorRing: true,
      rgb: [229, 193, 88],
      atmo: '229, 193, 88',
    },
    'numbra': {
      orbitR: 0.75,
      angle: 0.68,
      speed: 0.00011,
      spin: 0.00034,
      tumble: 0.00030,
      tiltX: 0.13,
      tiltZ: 0.09,
      axisTilt: -0.16,
      radius: 25,
      shape: 'icosahedron',
      rgb: [228, 178, 108],
      atmo: '228, 178, 108',
    },
    'vibe-reader': {
      orbitR: 0.90,
      angle: 2.04,
      speed: 0.00009,
      spin: 0.00038,
      tumble: 0.00022,
      tiltX: -0.12,
      tiltZ: -0.08,
      axisTilt: 0.26,
      radius: 30,
      shape: 'bipyramid',
      haloArcs: true,
      rgb: [228, 131, 91],
      atmo: '228, 131, 91',
    },
    'small-projects': {
      orbitR: 1.04,
      angle: 3.22,
      speed: 0.00007,
      spin: 0.00042,
      tumble: 0.00026,
      tiltX: 0.08,
      tiltZ: -0.11,
      axisTilt: -0.32,
      radius: 27,
      shape: 'cuboctahedron',
      rgb: [224, 222, 214],
      atmo: '224, 222, 214',
      ring: true,
      moons: [
        { dist: 1.76, phase: 0.4, speed: 0.0017, r: 3.4, color: '#9cc2ea' },
        { dist: 2.06, phase: 2.1, speed: 0.0012, r: 3.0, color: '#8ab4e2' },
        { dist: 2.34, phase: 3.9, speed: 0.0009, r: 3.1, color: '#a8c6e8' },
        { dist: 2.60, phase: 5.2, speed: 0.0007, r: 3.3, color: '#c4b4ec' },
      ],
    },
  };

  const projectMeshes = new Map();
  for (const [id, spec] of Object.entries(PLANET_SPECS)) {
    projectMeshes.set(id, buildMesh(spec.shape));
  }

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
      halfW: 62,
      tagH: 26,
      lastHitSize: 0,
      lastZ: -1,
      smoothX: null,
      smoothY: null,
    };
  });
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  const readAccents = () => {
    for (const n of nodes) {
      n.accent = getComputedStyle(n.el).getPropertyValue('--c').trim() || '#f0eee6';
    }
  };
  readAccents();

  const ORBIT_SEG = 90;
  const orbitLoops = nodes.map((n) => {
    const pts = [];
    for (let i = 0; i <= ORBIT_SEG; i++) {
      const a = (i / ORBIT_SEG) * Math.PI * 2;
      pts.push(orbitPoint(n.spec, a));
    }
    return { id: n.id, node: n, pts };
  });

  // Graduated outer ecliptic reference ring
  const ECLIPTIC_R = 1.18;
  const eclipticPts = [];
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    eclipticPts.push({ x: Math.cos(a) * ECLIPTIC_R, y: 0, z: Math.sin(a) * ECLIPTIC_R });
  }
  const eclipticTicks = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const major = i % 12 === 0;
    const mid = i % 4 === 0;
    const inner = ECLIPTIC_R - (major ? 0.052 : mid ? 0.030 : 0.015);
    eclipticTicks.push({
      major,
      a: { x: Math.cos(a) * inner, y: 0, z: Math.sin(a) * inner },
      b: { x: Math.cos(a) * ECLIPTIC_R, y: 0, z: Math.sin(a) * ECLIPTIC_R },
    });
  }

  // Subtle multi-scale astronomical starfield
  let seed = 42197;
  const prng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const BG_TINTS = ['240,238,230', '224,230,242', '205,218,238', '246,232,208'];
  const bgStars = [];
  for (let i = 0; i < 125; i++) {
    bgStars.push({
      nx: prng(),
      ny: prng(),
      depth: 0.14 + prng() * 0.42,
      r: 0.45 + prng() * 0.65,
      alpha: 0.16 + prng() * 0.30,
      tint: BG_TINTS[Math.floor(prng() * BG_TINTS.length)],
      bright: false,
    });
  }
  for (let i = 0; i < 28; i++) {
    bgStars.push({
      nx: prng(),
      ny: prng(),
      depth: 0.45 + prng() * 0.42,
      r: 1.0 + prng() * 0.55,
      alpha: 0.42 + prng() * 0.30,
      tint: BG_TINTS[Math.floor(prng() * BG_TINTS.length)],
      bright: true,
    });
  }

  const getDefaultAngles = () => (
    window.innerWidth < 640
      ? { yaw: 0.18, pitch: 1.04 }
      : { yaw: 0.12, pitch: 0.80 }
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
  let sunHovered = false;
  let sunPulse = 0;
  let hasMovedCamera = false;

  const updateReadout = () => {
    if (!readoutEl || !readoutText) return;
    const l = lang();
    if (sunHovered && sunNode) {
      const desc = sunNode.getAttribute(`data-desc-${l}`) || sunNode.getAttribute('data-desc-en') || '';
      readoutEl.classList.add('is-active');
      if (readoutDot) readoutDot.style.background = '#f0d696';
      readoutText.textContent = desc;
    } else if (activeProject && nodeById.has(activeProject)) {
      const n = nodeById.get(activeProject);
      const desc = n.el.getAttribute(`data-desc-${l}`) || n.el.getAttribute('data-desc-en') || '';
      readoutEl.classList.add('is-active');
      if (readoutDot) readoutDot.style.background = n.accent;
      readoutText.textContent = desc;
    } else {
      readoutEl.classList.remove('is-active');
      if (readoutDot) readoutDot.style.background = '';
      readoutText.innerHTML =
        '<span class="en" lang="en">Drag to orbit · pick a project</span>' +
        '<span class="ru" lang="ru">Тяните, чтобы вращать · выберите проект</span>';
    }
  };

  const syncResetVisibility = () => {
    if (!resetBtn) return;
    const def = getDefaultAngles();
    const dy = Math.abs((((yaw - def.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)) - Math.PI);
    const dp = Math.abs(pitch - def.pitch);
    resetBtn.hidden = !(hasMovedCamera && (dy > 0.08 || dp > 0.08));
  };

  const setActiveProject = (id) => {
    activeProject = id || null;
    for (const n of nodes) {
      n.el.classList.toggle('kin', n.id === activeProject);
    }
    updateReadout();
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
      syncResetVisibility();
      renderFrame(0);
    } else {
      targetYaw = yaw + diff;
      targetPitch = clampedPitch;
      velYaw = 0;
      velPitch = 0;
      requestDraw();
    }
  };

  if (sunNode) {
    sunNode.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'touch' && !dragging) {
        sunHovered = true;
        updateReadout();
        requestDraw();
      }
    });
    sunNode.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'touch') {
        sunHovered = false;
        updateReadout();
        requestDraw();
      }
    });
    sunNode.addEventListener('focus', () => {
      sunHovered = true;
      updateReadout();
      requestDraw();
    });
    sunNode.addEventListener('blur', () => {
      sunHovered = false;
      updateReadout();
      requestDraw();
    });
    sunNode.addEventListener('click', (e) => {
      if (suppressClick) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      sunPulse = 1;
      requestDraw();
    });
  }
  onPanelChange.push(() => {
    if (openPanels.has('about')) sunPulse = 1;
    requestDraw();
  });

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
      hasMovedCamera = false;
      easeToAngles(def.yaw, def.pitch);
      syncResetVisibility();
    });
  }

  // Pointer drag-to-orbit with 6px click-vs-drag threshold
  let pointerDown = false;
  let dragging = false;
  let activePointerId = null;
  let startX = 0, startY = 0, lastX = 0, lastY = 0;
  let suppressClick = false;

  sky.addEventListener('pointerdown', (e) => {
    if (atlasView === 'list') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.target.closest('.atlas-dock-bar, .corner-panel, .atlas-list')) return;
    if (window.innerWidth <= 720 && openPanels.size && !e.target.closest('.star, .sun-node')) {
      closeAllPanels(false);
    }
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
      hasMovedCamera = true;
      sky.classList.add('is-dragging');
      setActiveProject(null);
      sunHovered = false;
      try { sky.setPointerCapture(e.pointerId); } catch (_) {}
    }
    lastX = e.clientX;
    lastY = e.clientY;
    const sens = 1 / Math.max(240, systemR * 1.1);
    const dYaw = dx * sens;
    const dPitch = dy * sens;
    yaw += dYaw;
    pitch = Math.max(MIN_PITCH, Math.min(MAX_PITCH, pitch + dPitch));
    velYaw = dYaw * 0.85;
    velPitch = dPitch * 0.85;
    syncResetVisibility();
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
    if (atlasView === 'list') return;
    if (e.target.closest('.star, .sun-node, .atlas-dock-bar, .corner-panel, .atlas-list')) return;
    const def = getDefaultAngles();
    hasMovedCamera = false;
    easeToAngles(def.yaw, def.pitch);
    syncResetVisibility();
  });

  // HiDPI Canvas setup
  let canvas = null;
  let ctx = null;
  let cw = 0, ch = 0, dpr = 1;
  let cx = 0, cy = 0, systemR = 360;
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

  const measureTags = () => {
    for (const n of nodes) {
      const tag = n.tagEl;
      n.halfW = (tag ? tag.offsetWidth : 100) * 0.5;
      n.tagH = tag ? tag.offsetHeight : 26;
    }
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
    cy = cw < 640 ? ch * 0.39 : ch * 0.42;
    // Commanding elevated solar system scale across desktop and mobile
    const maxR = cw < 640
      ? Math.min(cw * 0.39, ch * 0.33)
      : Math.min(cw * 0.43, ch * 0.45, 455);
    systemR = Math.max(142, maxR);
    const coreR = Math.max(30, systemR * 0.135);
    if (sunNode) {
      sunNode.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
    }
    if (sunHitEl) {
      const sunHitSize = Math.max(88, Math.round(coreR * 2.65));
      sunHitEl.style.width = `${sunHitSize}px`;
      sunHitEl.style.height = `${sunHitSize}px`;
    }
    if (sunTagEl) {
      const tagOff = Math.round(coreR * 1.18 + 10);
      sunNode.style.setProperty('--sun-tag-y', `${tagOff}px`);
    }
    measureTags();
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

  const drawSun = (coreR) => {
    const aboutOpen = openPanels.has('about');
    const active = sunHovered || aboutOpen;

    // Warm expansive solar corona
    const haloR = coreR * (active ? 3.4 : 2.85);
    const corona = ctx.createRadialGradient(cx, cy, coreR * 0.35, cx, cy, haloR);
    corona.addColorStop(0, active ? 'rgba(255, 236, 182, 0.46)' : 'rgba(248, 224, 168, 0.32)');
    corona.addColorStop(0.32, active ? 'rgba(232, 176, 94, 0.18)' : 'rgba(220, 166, 86, 0.12)');
    corona.addColorStop(0.68, 'rgba(218, 164, 86, 0.035)');
    corona.addColorStop(1, 'rgba(218, 164, 86, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Expanding geometric pulse ring on click/open
    if (sunPulse > 0.01) {
      const pR = coreR * (1.2 + (1 - sunPulse) * 3.4);
      ctx.save();
      ctx.strokeStyle = `rgba(246, 222, 164, ${(sunPulse * 0.55).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(cx, cy, pR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Layered counter-rotating astrolabe rings & meridian ticks around the Sun
    ctx.save();
    ctx.translate(cx, cy);
    const rot1 = orbitTime * 0.00018;
    const rot2 = -orbitTime * 0.00025;
    const ringR = coreR * (active ? 1.44 : 1.32);

    // Outer hairline compass ring
    ctx.strokeStyle = active ? 'rgba(248, 228, 180, 0.28)' : 'rgba(240, 238, 230, 0.11)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, ringR * 1.12, 0, Math.PI * 2);
    ctx.stroke();

    // Segmented astrolabe arcs
    ctx.save();
    ctx.rotate(rot1);
    ctx.strokeStyle = active ? 'rgba(248, 228, 180, 0.68)' : 'rgba(244, 226, 180, 0.30)';
    ctx.lineWidth = active ? 1.35 : 1.0;
    for (let k = 0; k < 4; k++) {
      const a0 = k * (Math.PI / 2) + 0.20;
      const a1 = a0 + Math.PI / 2 - 0.40;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, a0, a1);
      ctx.stroke();
    }
    ctx.restore();

    // Counter-rotating cardinal + diagonal azimuth ticks
    ctx.save();
    ctx.rotate(rot2);
    const tickIn = ringR * 0.88;
    const tickOut = ringR * 1.19;
    for (let k = 0; k < 8; k++) {
      const ang = k * (Math.PI / 4);
      const major = k % 2 === 0;
      ctx.strokeStyle = active
        ? (major ? 'rgba(250, 230, 182, 0.52)' : 'rgba(246, 222, 168, 0.24)')
        : (major ? 'rgba(240, 238, 230, 0.22)' : 'rgba(240, 238, 230, 0.10)');
      ctx.lineWidth = major ? 1.0 : 0.7;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * tickIn, Math.sin(ang) * tickIn);
      ctx.lineTo(Math.cos(ang) * (major ? tickOut : ringR * 1.08), Math.sin(ang) * (major ? tickOut : ringR * 1.08));
      ctx.stroke();
    }
    ctx.restore();

    // Luminous abstract solar core
    const sunR = coreR * (active ? 0.80 : 0.74);
    const coreGrad = ctx.createRadialGradient(-sunR * 0.22, -sunR * 0.22, sunR * 0.06, 0, 0, sunR);
    coreGrad.addColorStop(0, '#fffdf5');
    coreGrad.addColorStop(0.36, '#fae0a2');
    coreGrad.addColorStop(0.76, '#dc9f4c');
    coreGrad.addColorStop(1, '#9f5d24');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, sunR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle geometric astrolabe meridian cage etched across the luminous core
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, sunR, 0, Math.PI * 2);
    ctx.clip();
    ctx.rotate(rot1 * 0.9);
    ctx.strokeStyle = 'rgba(255, 250, 236, 0.24)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.ellipse(0, 0, sunR * 0.48, sunR * 0.98, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, sunR * 0.98, sunR * 0.42, 0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Crisp rim highlight
    ctx.strokeStyle = active ? 'rgba(255, 244, 212, 0.82)' : 'rgba(250, 232, 186, 0.45)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, sunR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  };

  const drawPlanet = (n, x, y, r, isLit) => {
    const { spec } = n;
    const mesh = projectMeshes.get(n.id);
    const [cr, cg, cb] = spec.rgb;
    const sunDx = cx - x;
    const sunDy = cy - y;
    const sunDist = Math.hypot(sunDx, sunDy) || 1;
    const lx = (sunDx / sunDist) * 0.78;
    const ly = (sunDy / sunDist) * 0.78;
    const lz = 0.62;

    // Back half of tilted double astrolabe ring (Small projects)
    if (spec.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spec.axisTilt || -0.32);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.88, r * 0.48, 0, Math.PI, Math.PI * 2);
      ctx.strokeStyle = isLit ? 'rgba(240, 238, 230, 0.56)' : 'rgba(216, 218, 224, 0.26)';
      ctx.lineWidth = Math.max(1.5, r * 0.08);
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.48, r * 0.37, 0, Math.PI, Math.PI * 2);
      ctx.strokeStyle = isLit ? 'rgba(226, 228, 234, 0.34)' : 'rgba(192, 198, 210, 0.16)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();
    }

    // Soft ambient aura behind the 3D geometric abstraction
    const auraR = r * (isLit ? 2.05 : 1.65);
    const aura = ctx.createRadialGradient(x, y, r * 0.12, x, y, auraR);
    aura.addColorStop(0, `rgba(${spec.atmo}, ${isLit ? 0.34 : 0.18})`);
    aura.addColorStop(0.55, `rgba(${spec.atmo}, ${isLit ? 0.10 : 0.045})`);
    aura.addColorStop(1, `rgba(${spec.atmo}, 0)`);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(x, y, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Equatorial hairline reticle ring for octahedron / hexprism
    if (spec.equatorRing) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((spec.axisTilt || 0) + orbitTime * 0.00018);
      ctx.strokeStyle = `rgba(${spec.atmo}, ${isLit ? 0.62 : 0.26})`;
      ctx.lineWidth = isLit ? 1.15 : 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.38, r * 0.42, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Dual atmospheric halo arcs (vibe-reader)
    if (spec.haloArcs) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-orbitTime * 0.00032);
      ctx.strokeStyle = `rgba(${spec.atmo}, ${isLit ? 0.56 : 0.24})`;
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.30, -0.7, 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.30, Math.PI - 0.7, Math.PI + 0.7);
      ctx.stroke();
      ctx.restore();
    }

    // Bold rotating geometric 4-arc target bracket on hover/focus
    if (isLit) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(orbitTime * 0.00075);
      const bR = r + 9;
      ctx.strokeStyle = `rgba(${spec.atmo}, 0.84)`;
      ctx.lineWidth = 1.25;
      for (let k = 0; k < 4; k++) {
        const a0 = k * (Math.PI / 2) + 0.30;
        const a1 = a0 + Math.PI / 2 - 0.60;
        ctx.beginPath();
        ctx.arc(0, 0, bR, a0, a1);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Rotate and shade 3D geometric polyhedron
    if (mesh) {
      const aY = orbitTime * spec.spin + spec.angle;
      const aX = 0.46 + Math.sin(orbitTime * spec.tumble + spec.angle) * 0.26;
      const aZ = spec.axisTilt || 0;
      const cy0 = Math.cos(aY), sy0 = Math.sin(aY);
      const cx0 = Math.cos(aX), sx0 = Math.sin(aX);
      const cz0 = Math.cos(aZ), sz0 = Math.sin(aZ);

      const tVerts = mesh.verts.map((v) => {
        // Y rotation
        const x1 = v[0] * cy0 + v[2] * sy0;
        const y1 = v[1];
        const z1 = -v[0] * sy0 + v[2] * cy0;
        // X rotation
        const y2 = y1 * cx0 - z1 * sx0;
        const z2 = y1 * sx0 + z1 * cx0;
        // Z axial tilt
        const x3 = x1 * cz0 - y2 * sz0;
        const y3 = x1 * sz0 + y2 * cz0;
        return [x3, y3, z2];
      });

      const drawFaces = [];
      for (let f = 0; f < mesh.faces.length; f++) {
        const idxs = mesh.faces[f];
        const p0 = tVerts[idxs[0]];
        const p1 = tVerts[idxs[1]];
        const p2 = tVerts[idxs[2]];
        const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
        const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;
        const nl = Math.hypot(nx, ny, nz) || 1;
        const nnx = nx / nl, nny = ny / nl, nnz = nz / nl;
        let avgZ = 0;
        for (let k = 0; k < idxs.length; k++) avgZ += tVerts[idxs[k]][2];
        avgZ /= idxs.length;
        const shade = Math.max(0, nnx * lx + nny * ly + nnz * lz);
        drawFaces.push({ idxs, avgZ, front: nnz > -0.05, shade });
      }
      drawFaces.sort((a, b) => a.avgZ - b.avgZ);

      // Subtle glowing inner core visible through translucent facets
      const coreG = ctx.createRadialGradient(x, y, 0, x, y, r * 0.62);
      coreG.addColorStop(0, `rgba(${spec.atmo}, ${isLit ? 0.55 : 0.34})`);
      coreG.addColorStop(1, `rgba(${spec.atmo}, 0)`);
      ctx.fillStyle = coreG;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineJoin = 'round';
      for (let i = 0; i < drawFaces.length; i++) {
        const face = drawFaces[i];
        const idxs = face.idxs;
        ctx.beginPath();
        for (let k = 0; k < idxs.length; k++) {
          const v = tVerts[idxs[k]];
          const px = x + v[0] * r;
          const py = y - v[1] * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();

        if (!face.front) {
          ctx.strokeStyle = `rgba(${spec.atmo}, ${isLit ? 0.22 : 0.11})`;
          ctx.lineWidth = 0.7;
          ctx.stroke();
          continue;
        }

        const kLight = 0.16 + face.shade * 0.72 + (isLit ? 0.12 : 0);
        const fr = Math.min(255, Math.round(10 + cr * kLight));
        const fg = Math.min(255, Math.round(14 + cg * kLight));
        const fb = Math.min(255, Math.round(22 + cb * kLight));
        const alpha = (0.48 + face.shade * 0.36).toFixed(3);
        ctx.fillStyle = `rgba(${fr}, ${fg}, ${fb}, ${alpha})`;
        ctx.fill();

        const edgeAlpha = (isLit ? (0.48 + face.shade * 0.48) : (0.28 + face.shade * 0.42)).toFixed(3);
        ctx.strokeStyle = `rgba(${Math.min(255, cr + 34)}, ${Math.min(255, cg + 34)}, ${Math.min(255, cb + 34)}, ${edgeAlpha})`;
        ctx.lineWidth = isLit ? 1.15 : 0.9;
        ctx.stroke();
      }
    }

    // Front half of equatorial hairline reticle ring
    if (spec.equatorRing) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((spec.axisTilt || 0) + orbitTime * 0.00018);
      ctx.strokeStyle = `rgba(${spec.atmo}, ${isLit ? 0.85 : 0.45})`;
      ctx.lineWidth = isLit ? 1.25 : 0.95;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.38, r * 0.42, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    // Front half of tilted double astrolabe ring (Small projects)
    if (spec.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spec.axisTilt || -0.32);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.88, r * 0.48, 0, 0, Math.PI);
      ctx.strokeStyle = isLit ? 'rgba(244, 242, 234, 0.82)' : 'rgba(222, 224, 230, 0.48)';
      ctx.lineWidth = Math.max(1.6, r * 0.085);
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.48, r * 0.37, 0, 0, Math.PI);
      ctx.strokeStyle = isLit ? 'rgba(232, 234, 240, 0.50)' : 'rgba(198, 202, 212, 0.28)';
      ctx.lineWidth = 0.95;
      ctx.stroke();
      ctx.restore();
    }

    // Companion geometric diamond satellites (Small projects)
    if (spec.moons) {
      for (const m of spec.moons) {
        const ma = m.phase + orbitTime * m.speed;
        const mx = x + Math.cos(ma) * r * m.dist;
        const my = y + Math.sin(ma) * r * m.dist * 0.38;
        const mr = Math.max(2.4, m.r * (r / spec.radius));
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(ma * 1.4);
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.moveTo(0, -mr);
        ctx.lineTo(mr * 0.78, 0);
        ctx.lineTo(0, mr);
        ctx.lineTo(-mr * 0.78, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(248, 246, 240, 0.65)';
        ctx.lineWidth = 0.65;
        ctx.stroke();
        ctx.restore();
      }
    }
  };

  const renderFrame = (dt) => {
    if (!ctx || !cw || !ch) return;
    const step = dt ? Math.min(dt, 64) / 16.7 : 0;

    if (!still.matches && step > 0) {
      orbitTime += step * 16.7;
      if (sunPulse > 0) sunPulse = Math.max(0, sunPulse - 0.032 * step);
      if (!activeProject && !dragging) {
        for (const n of nodes) {
          n.angle += n.spec.speed * step;
        }
      }
    } else if (sunPulse > 0) {
      sunPulse = 0;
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
          syncResetVisibility();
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
    const camDist = systemR * 3.8;

    ctx.clearRect(0, 0, cw, ch);

    // 1. Crisp astronomical pinpoint starfield
    const bgOffX = -yaw * 18;
    const bgOffY = -pitch * 18;
    for (let i = 0; i < bgStars.length; i++) {
      const s = bgStars[i];
      let bx = (s.nx * cw + bgOffX * s.depth) % cw;
      let by = (s.ny * ch + bgOffY * s.depth) % ch;
      if (bx < 0) bx += cw;
      if (by < 0) by += ch;

      if (s.bright) {
        const glowR = s.r * 2.2;
        const g = ctx.createRadialGradient(bx, by, 0, bx, by, glowR);
        g.addColorStop(0, `rgba(${s.tint}, ${(s.alpha * 0.36).toFixed(3)})`);
        g.addColorStop(1, `rgba(${s.tint}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, glowR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = `rgba(${s.tint}, ${s.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(bx, by, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // In List mode, keep only the calm pinpoint starfield behind the cards
    if (atlasView === 'list') return;

    // 2. Graduated 3D outer ecliptic reference ring
    ctx.save();
    ctx.strokeStyle = 'rgba(240, 238, 230, 0.075)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (let i = 0; i < eclipticPts.length; i++) {
      const pt = project(eclipticPts[i], cosY, sinY, cosP, sinP, camDist);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();

    for (let i = 0; i < eclipticTicks.length; i++) {
      const t = eclipticTicks[i];
      const pa = project(t.a, cosY, sinY, cosP, sinP, camDist);
      const pb = project(t.b, cosY, sinY, cosP, sinP, camDist);
      const depthK = Math.max(0.25, Math.min(1, (pb.z + 1.2) / 2.4));
      ctx.strokeStyle = t.major
        ? `rgba(240, 238, 230, ${(0.18 + depthK * 0.16).toFixed(3)})`
        : `rgba(240, 238, 230, ${(0.055 + depthK * 0.08).toFixed(3)})`;
      ctx.lineWidth = t.major ? 1.1 : 0.75;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    ctx.restore();

    // 3. 3D planetary orbits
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
            ctx.strokeStyle = `rgba(${loop.node.spec.atmo}, ${(0.28 + depthK * 0.54).toFixed(3)})`;
            ctx.lineWidth = 1.25;
          } else {
            ctx.strokeStyle = `rgba(240, 238, 230, ${(0.055 + depthK * 0.115).toFixed(3)})`;
            ctx.lineWidth = 0.8;
          }
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(pt.x, pt.y);
          ctx.stroke();
        }
        prev = pt;
      }
    }

    // 4. Project nodes and depth-sort WITH the central Sun (z = 0)
    const mobileScale = cw < 640 ? 0.72 : 1;
    const coreR = Math.max(30, systemR * 0.135);
    const projected = nodes.map((n) => {
      const u = orbitPoint(n.spec, n.angle);
      const pt = project(u, cosY, sinY, cosP, sinP, camDist);
      const tDepth = Math.max(0, Math.min(1, (pt.z + 1.15) / 2.3));
      const isLit = activeProject === n.id;
      const rScale = (0.78 + tDepth * 0.34) * mobileScale * (isLit ? 1.10 : 1);
      const pr = n.spec.radius * rScale;
      n.sx = pt.x;
      n.sy = pt.y;
      n.z = pt.z;
      n.pr = pr;
      return { n, pt, tDepth, isLit, pr };
    });

    projected.sort((a, b) => a.pt.z - b.pt.z);

    // Collision-free compact tag positions (avoiding each other AND the enlarged central Sun/About tag)
    const padX = cw < 640 ? 12 : 18;
    const sunBox = { x: cx, y: cy + coreR * 0.55, hw: coreR * 1.18 + 14, hh: coreR * 0.95 + 18 };
    const boxes = projected.map(({ n, pt, pr }) => {
      const hw = (n.halfW || 56) + 5;
      const hh = ((n.tagH || 26) * 0.5) + 4;
      const baseY = pt.y + pr + 11 + (n.tagH || 26) * 0.5;
      const clampedX = Math.max(padX + hw, Math.min(cw - padX - hw, pt.x));
      return { n, pt, pr, hw, hh, x: clampedX, y: baseY, baseY };
    });

    for (let iter = 0; iter < 7; iter++) {
      for (let i = 0; i < boxes.length; i++) {
        // Repel from central Sun + About tag
        const b = boxes[i];
        const sdx = b.x - sunBox.x;
        const sdy = b.y - sunBox.y;
        const sox = (b.hw + sunBox.hw) - Math.abs(sdx);
        const soy = (b.hh + sunBox.hh) - Math.abs(sdy);
        if (sox > 0 && soy > 0) {
          if (b.pt.y < cy) {
            // Node is above the sun: flip tag cleanly above its own geometric shape
            b.y = Math.min(b.y, b.pt.y - b.pr - 10 - b.hh);
          } else {
            b.y += soy * 0.72;
          }
        }
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const c = boxes[j];
          const dx = c.x - a.x;
          const dy = c.y - a.y;
          const ox = (a.hw + c.hw) - Math.abs(dx);
          const oy = (a.hh + c.hh) - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            const dirY = dy === 0 ? (a.pt.y <= c.pt.y ? 1 : -1) : (dy > 0 ? 1 : -1);
            const push = oy * 0.54;
            a.y -= dirY * push;
            c.y += dirY * push;
          }
        }
      }
      for (const b of boxes) {
        // Keep every tag clear of its own geometric shape
        const overlapSelf = Math.abs(b.y - b.pt.y) < (b.pr + b.hh + 4);
        if (overlapSelf) {
          b.y = b.y < b.pt.y ? (b.pt.y - b.pr - 10 - b.hh) : (b.pt.y + b.pr + 10 + b.hh);
        }
        const minY = 74 + b.hh;
        const maxY = ch - 82 - b.hh;
        b.y = Math.max(minY, Math.min(maxY, b.y));
      }
    }

    let sunDrawn = false;
    for (let i = 0; i < projected.length; i++) {
      const { n, pt, tDepth, isLit, pr } = projected[i];
      if (!sunDrawn && pt.z >= 0) {
        drawSun(coreR);
        sunDrawn = true;
      }
      const box = boxes[i];

      const targetX = box.x - pt.x;
      const targetY = pr + 11 + (box.y - box.baseY);
      if (n.smoothX === null || still.matches) {
        n.smoothX = targetX;
        n.smoothY = targetY;
      } else {
        n.smoothX += (targetX - n.smoothX) * 0.24;
        n.smoothY += (targetY - n.smoothY) * 0.24;
      }

      // Fine hairline leader tick connecting node edge to compact tag (above or below)
      const tagTopY = pt.y + n.smoothY;
      const tagBottomY = tagTopY + (n.tagH || 26);
      const tagCenterX = pt.x + n.smoothX;
      if (tagTopY > pt.y + pr + 4) {
        ctx.save();
        ctx.strokeStyle = isLit
          ? `rgba(${n.spec.atmo}, 0.65)`
          : 'rgba(240, 238, 230, 0.16)';
        ctx.lineWidth = isLit ? 1 : 0.75;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y + pr + 2);
        ctx.lineTo(tagCenterX, tagTopY - 1);
        ctx.stroke();
        ctx.restore();
      } else if (tagBottomY < pt.y - pr - 4) {
        ctx.save();
        ctx.strokeStyle = isLit
          ? `rgba(${n.spec.atmo}, 0.65)`
          : 'rgba(240, 238, 230, 0.16)';
        ctx.lineWidth = isLit ? 1 : 0.75;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - pr - 2);
        ctx.lineTo(tagCenterX, tagBottomY + 1);
        ctx.stroke();
        ctx.restore();
      }

      drawPlanet(n, pt.x, pt.y, pr, isLit);

      const opacity = isLit ? 1 : (0.68 + tDepth * 0.32);
      const hitSize = Math.max(46, Math.round(pr * 2.4));
      if (n.hitEl && hitSize !== n.lastHitSize) {
        n.lastHitSize = hitSize;
        n.hitEl.style.width = `${hitSize}px`;
        n.hitEl.style.height = `${hitSize}px`;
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
    if (!sunDrawn) drawSun(coreR);
  };

  const needsLoop = () =>
    atlasView === 'orbit' && skyVisible && !document.hidden && (
      dragging ||
      targetYaw !== null ||
      sunPulse > 0.01 ||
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
    updateReadout();
    requestAnimationFrame(() => {
      measureTags();
      renderFrame(0);
    });
  });

  const setAtlasView = (nextView, persist = true) => {
    atlasView = nextView === 'list' ? 'list' : 'orbit';
    const isList = atlasView === 'list';
    sky.classList.toggle('is-list', isList);
    if (listEl) listEl.hidden = !isList;
    for (const btn of viewBtns) {
      btn.setAttribute('aria-pressed', btn.dataset.atlasView === atlasView ? 'true' : 'false');
    }
    if (persist) {
      try { sessionStorage.setItem('atlas-view', atlasView); } catch (_) {}
    }
    if (isList) {
      setActiveProject(null);
      sunHovered = false;
      renderFrame(0);
    } else {
      resizeCanvas();
      renderFrame(0);
      if (needsLoop()) requestDraw();
    }
  };

  for (const btn of viewBtns) {
    btn.addEventListener('click', () => {
      setAtlasView(btn.dataset.atlasView, true);
    });
  }

  let savedView = 'orbit';
  const viewParam = /[?&]view=(list|orbit)\b/.exec(location.search);
  if (viewParam) {
    savedView = viewParam[1];
  } else {
    try {
      if (sessionStorage.getItem('atlas-view') === 'list') savedView = 'list';
    } catch (_) {}
  }

  ensureCanvas();
  resizeCanvas();
  syncResetVisibility();
  setAtlasView(savedView, false);
})();
