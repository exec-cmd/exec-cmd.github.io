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
     6. Volumetric Orbital Planisphere Atlas (Homepage)
        - Procedural seamless fBm planet textures + slow axial rotation
        - Physical directional sunlight, deep shadow hemisphere & sunlit limb scatter
        - Interactive volumetric central Sun acting as an About trigger
        - Rotating geometric target brackets & larger galaxy footprint
     ------------------------------------------------------------------------ */
  if (!sky) {
    still.addEventListener('change', updateScrollEffects);
    return;
  }

  const skyDeep = sky.querySelector('.sky-deep');
  const stars = [...sky.querySelectorAll('.star')];
  const sunNode = sky.querySelector('[data-sun-node]');
  const resetBtn = sky.querySelector('[data-globe-reset]');
  const readoutEl = sky.querySelector('[data-atlas-readout]');
  const readoutDot = sky.querySelector('[data-readout-dot]');
  const readoutText = sky.querySelector('[data-readout-text]');

  // Deterministic tileable 2D value noise for serious, physical planet surfaces
  const hash2 = (x, y, s) => {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const tileNoise = (u, v, px, py, s) => {
    const fx = u * px;
    const fy = v * py;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const x0 = ((ix % px) + px) % px;
    const x1 = (x0 + 1) % px;
    const y0 = Math.max(0, Math.min(py - 1, iy));
    const y1 = Math.max(0, Math.min(py - 1, iy + 1));
    const a = hash2(x0, y0, s);
    const b = hash2(x1, y0, s);
    const c = hash2(x0, y1, s);
    const d = hash2(x1, y1, s);
    return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
  };
  const fbm = (u, v, px, py, s, oct = 4) => {
    let sum = 0, amp = 0.52, norm = 0, mul = 1;
    for (let i = 0; i < oct; i++) {
      sum += tileNoise(u, v, px * mul, py * mul, s + i * 71) * amp;
      norm += amp;
      amp *= 0.5;
      mul *= 2;
    }
    return sum / norm;
  };
  const mixRGB = (a, b, t) => [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];

  const buildPlanetTexture = (spec) => {
    const w = 160, h = 80;
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    const img = octx.createImageData(w, h);
    const data = img.data;
    const [c0, c1, c2, c3] = spec.pal;

    for (let y = 0; y < h; y++) {
      const v = y / (h - 1);
      const lat = Math.abs(v - 0.5) * 2; // 0 at equator, 1 at poles
      for (let x = 0; x < w; x++) {
        const u = x / w;
        let val = 0;
        if (spec.style === 'banded') {
          const warp = (fbm(u, v, 6, 4, spec.seed, 3) - 0.5) * 0.16;
          const bands = 0.5 + 0.5 * Math.sin((v + warp) * Math.PI * spec.bandFreq);
          const detail = fbm(u, v, 12, 8, spec.seed + 19, 3);
          val = bands * 0.62 + detail * 0.38;
          val = val * (1 - lat * 0.18) + lat * 0.14;
        } else if (spec.style === 'rocky') {
          const base = fbm(u, v, 6, 4, spec.seed, 4);
          const ridge = 1 - Math.abs(fbm(u, v, 10, 6, spec.seed + 37, 3) * 2 - 1);
          const crater = tileNoise(u, v, 18, 10, spec.seed + 91);
          val = base * 0.62 + ridge * 0.28 + (crater < 0.22 ? -0.14 : 0.05);
        } else {
          // continental / canyon terrestrial
          const cont = fbm(u, v, 5, 3, spec.seed, 4);
          const dust = fbm(u + 0.15, v, 12, 6, spec.seed + 53, 3);
          const polar = lat > 0.78 ? (lat - 0.78) * 1.4 : 0;
          val = cont * 0.70 + dust * 0.30 + polar * 0.35;
        }
        val = Math.max(0, Math.min(1, val));

        let rgb;
        if (val < 0.38) rgb = mixRGB(c0, c1, val / 0.38);
        else if (val < 0.72) rgb = mixRGB(c1, c2, (val - 0.38) / 0.34);
        else rgb = mixRGB(c2, c3, (val - 0.72) / 0.28);

        const idx = (y * w + x) * 4;
        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    return off;
  };

  const buildSunTexture = () => {
    const s = 96;
    const off = document.createElement('canvas');
    off.width = s;
    off.height = s;
    const octx = off.getContext('2d');
    const img = octx.createImageData(s, s);
    const data = img.data;
    const cHot = [255, 250, 232];
    const cMid = [242, 206, 124];
    const cEdge = [178, 108, 44];
    for (let y = 0; y < s; y++) {
      const ny = (y / (s - 1)) * 2 - 1;
      for (let x = 0; x < s; x++) {
        const nx = (x / (s - 1)) * 2 - 1;
        const d = Math.hypot(nx, ny);
        const idx = (y * s + x) * 4;
        if (d > 1) { data[idx + 3] = 0; continue; }
        const gran = fbm(x / s, y / s, 10, 10, 777, 3);
        const limb = Math.sqrt(Math.max(0, 1 - d * d));
        const t = Math.max(0, Math.min(1, limb * 0.78 + gran * 0.34));
        const rgb = t > 0.56
          ? mixRGB(cMid, cHot, (t - 0.56) / 0.44)
          : mixRGB(cEdge, cMid, t / 0.56);
        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    return off;
  };

  const PLANET_SPECS = {
    'execspec': {
      orbitR: 0.40,
      angle: -2.28,
      speed: 0.00018,
      spin: 0.0042,
      tiltX: 0.12,
      tiltZ: -0.08,
      axisTilt: -0.22,
      radius: 21,
      style: 'banded',
      bandFreq: 6.5,
      seed: 109,
      pal: [[16, 30, 52], [44, 80, 124], [108, 152, 202], [202, 224, 246]],
      atmo: '127, 181, 240',
    },
    'insales-scraper': {
      orbitR: 0.58,
      angle: -0.54,
      speed: 0.00014,
      spin: 0.0034,
      tiltX: -0.10,
      tiltZ: 0.10,
      axisTilt: 0.18,
      radius: 20,
      style: 'canyon',
      seed: 241,
      pal: [[46, 33, 16], [116, 86, 40], [186, 148, 76], [234, 212, 156]],
      atmo: '229, 193, 88',
    },
    'numbra': {
      orbitR: 0.74,
      angle: 0.68,
      speed: 0.00011,
      spin: 0.0028,
      tiltX: 0.13,
      tiltZ: 0.09,
      axisTilt: -0.14,
      radius: 17.5,
      style: 'rocky',
      seed: 389,
      pal: [[34, 25, 18], [92, 65, 39], [156, 114, 68], [218, 182, 134]],
      atmo: '228, 178, 108',
    },
    'vibe-reader': {
      orbitR: 0.89,
      angle: 2.04,
      speed: 0.00009,
      spin: 0.0031,
      tiltX: -0.12,
      tiltZ: -0.08,
      axisTilt: 0.24,
      radius: 24,
      style: 'canyon',
      seed: 521,
      pal: [[42, 18, 15], [114, 52, 36], [180, 94, 66], [230, 166, 136]],
      atmo: '228, 131, 91',
    },
    'small-projects': {
      orbitR: 1.03,
      angle: 3.22,
      speed: 0.00007,
      spin: 0.0038,
      tiltX: 0.08,
      tiltZ: -0.11,
      axisTilt: -0.32,
      radius: 21,
      style: 'banded',
      bandFreq: 8.0,
      seed: 677,
      pal: [[28, 33, 44], [84, 92, 108], [154, 160, 170], [224, 222, 212]],
      atmo: '224, 222, 214',
      ring: true,
      moons: [
        { dist: 1.82, phase: 0.4, speed: 0.0017, r: 2.8, color: '#9cc2ea' },
        { dist: 2.12, phase: 2.1, speed: 0.0012, r: 2.4, color: '#8ab4e2' },
        { dist: 2.38, phase: 3.9, speed: 0.0009, r: 2.5, color: '#a8c6e8' },
        { dist: 2.64, phase: 5.2, speed: 0.0007, r: 2.7, color: '#c4b4ec' },
      ],
    },
  };

  const sunTexture = buildSunTexture();
  const planetTextures = new Map();
  for (const [id, spec] of Object.entries(PLANET_SPECS)) {
    planetTextures.set(id, buildPlanetTexture(spec));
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
        '<span class="en" lang="en">Drag to orbit · pick a planet</span>' +
        '<span class="ru" lang="ru">Тяните, чтобы вращать · выберите планету</span>';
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
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.target.closest('.atlas-dock-bar, .corner-panel')) return;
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
    if (e.target.closest('.star, .sun-node, .atlas-dock-bar, .corner-panel')) return;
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
    cy = cw < 640 ? ch * 0.45 : ch * 0.48;
    // Larger, commanding galaxy scale across desktop and mobile
    const maxR = cw < 640
      ? Math.min(cw * 0.37, ch * 0.33)
      : Math.min(cw * 0.42, ch * 0.46, 445);
    systemR = Math.max(138, maxR);
    if (sunNode) {
      sunNode.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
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

    // Warm understated solar corona
    const haloR = coreR * (active ? 3.5 : 2.9);
    const corona = ctx.createRadialGradient(cx, cy, coreR * 0.45, cx, cy, haloR);
    corona.addColorStop(0, active ? 'rgba(255, 232, 172, 0.42)' : 'rgba(248, 224, 168, 0.28)');
    corona.addColorStop(0.32, active ? 'rgba(226, 170, 88, 0.16)' : 'rgba(218, 164, 86, 0.10)');
    corona.addColorStop(1, 'rgba(218, 164, 86, 0)');
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Expanding geometric pulse ring on click/open
    if (sunPulse > 0.01) {
      const pR = coreR * (1.2 + (1 - sunPulse) * 3.8);
      ctx.save();
      ctx.strokeStyle = `rgba(246, 222, 164, ${(sunPulse * 0.55).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, pR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Counter-rotating geometric astrolabe reticle rings around the Sun
    ctx.save();
    ctx.translate(cx, cy);
    const rot1 = orbitTime * 0.00018;
    const rot2 = -orbitTime * 0.00026;
    const ringR = coreR * (active ? 1.56 : 1.38);

    ctx.save();
    ctx.rotate(rot1);
    ctx.strokeStyle = active ? 'rgba(248, 228, 180, 0.58)' : 'rgba(240, 238, 230, 0.20)';
    ctx.lineWidth = active ? 1.15 : 0.85;
    for (let k = 0; k < 4; k++) {
      const a0 = k * (Math.PI / 2) + 0.22;
      const a1 = a0 + Math.PI / 2 - 0.44;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, a0, a1);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.rotate(rot2);
    ctx.strokeStyle = active ? 'rgba(248, 228, 180, 0.36)' : 'rgba(240, 238, 230, 0.12)';
    ctx.lineWidth = 0.8;
    const tickIn = ringR * 0.86;
    const tickOut = ringR * 1.18;
    for (let k = 0; k < 4; k++) {
      const ang = k * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * tickIn, Math.sin(ang) * tickIn);
      ctx.lineTo(Math.cos(ang) * tickOut, Math.sin(ang) * tickOut);
      ctx.stroke();
    }
    ctx.restore();

    // Volumetric textured photosphere
    const sunR = coreR * (active ? 0.72 : 0.65);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, sunR, 0, Math.PI * 2);
    ctx.clip();
    ctx.rotate(orbitTime * 0.00008);
    ctx.drawImage(sunTexture, -sunR, -sunR, sunR * 2, sunR * 2);
    ctx.restore();

    ctx.restore();
  };

  const drawPlanet = (n, x, y, r, isLit) => {
    const { spec } = n;
    const sunDx = cx - x;
    const sunDy = cy - y;
    const sunDist = Math.hypot(sunDx, sunDy) || 1;
    const sunNx = sunDx / sunDist;
    const sunNy = sunDy / sunDist;

    // Back half of multi-band planetary ring (Small projects)
    if (spec.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spec.axisTilt || -0.32);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.08, r * 0.52, 0, Math.PI, Math.PI * 2);
      ctx.strokeStyle = isLit ? 'rgba(232, 230, 222, 0.48)' : 'rgba(206, 208, 214, 0.22)';
      ctx.lineWidth = Math.max(2.2, r * 0.16);
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.66, r * 0.41, 0, Math.PI, Math.PI * 2);
      ctx.strokeStyle = isLit ? 'rgba(220, 222, 228, 0.30)' : 'rgba(186, 192, 204, 0.15)';
      ctx.lineWidth = Math.max(1.2, r * 0.09);
      ctx.stroke();
      ctx.restore();
    }

    // Bold rotating geometric 4-arc target bracket on hover/focus
    if (isLit) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(orbitTime * 0.00075);
      const bR = r + 7.5;
      ctx.strokeStyle = `rgba(${spec.atmo}, 0.80)`;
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

    // Volumetric textured 3D planet sphere
    const tex = planetTextures.get(n.id);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    // Base shadow fill
    ctx.fillStyle = '#070a10';
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Draw seamless scrolling procedural surface texture rotated to planet axial tilt
    if (tex) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spec.axisTilt || 0);
      const drawW = r * 4;
      const drawH = r * 2;
      const shift = ((orbitTime * (spec.spin || 0.003)) % drawW);
      ctx.drawImage(tex, -r - shift, -r, drawW, drawH);
      ctx.drawImage(tex, -r - shift + drawW, -r, drawW, drawH);
      ctx.restore();
    }

    // Ring shadow cast across sphere (Small projects)
    if (spec.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spec.axisTilt || -0.32);
      ctx.strokeStyle = 'rgba(4, 6, 11, 0.42)';
      ctx.lineWidth = Math.max(2, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, r * 0.10, r * 1.4, r * 0.34, 0, 0.1, Math.PI - 0.1);
      ctx.stroke();
      ctx.restore();
    }

    // Physical 3D directional illumination + deep dark hemisphere terminator
    const litX = x + sunNx * r * 0.56;
    const litY = y + sunNy * r * 0.56;
    const shadowGrad = ctx.createRadialGradient(litX, litY, r * 0.12, x - sunNx * r * 0.18, y - sunNy * r * 0.18, r * 1.28);
    shadowGrad.addColorStop(0, 'rgba(255, 250, 238, 0.16)');
    shadowGrad.addColorStop(0.36, 'rgba(10, 14, 22, 0.06)');
    shadowGrad.addColorStop(0.68, 'rgba(6, 9, 15, 0.56)');
    shadowGrad.addColorStop(0.92, 'rgba(4, 6, 11, 0.88)');
    shadowGrad.addColorStop(1, 'rgba(3, 5, 9, 0.95)');
    ctx.fillStyle = shadowGrad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    // Subtle sunlit Fresnel atmospheric limb scatter (strictly on the sunward arc)
    const rimGrad = ctx.createRadialGradient(
      x - sunNx * r * 0.16, y - sunNy * r * 0.16, r * 0.78,
      x, y, r * 1.02
    );
    rimGrad.addColorStop(0, `rgba(${spec.atmo}, 0)`);
    rimGrad.addColorStop(0.75, `rgba(${spec.atmo}, 0.08)`);
    rimGrad.addColorStop(1, `rgba(${spec.atmo}, ${isLit ? 0.58 : 0.34})`);
    ctx.fillStyle = rimGrad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    ctx.restore();

    // Subtle dark silhouette edge for crisp separation against orbits
    ctx.strokeStyle = `rgba(${spec.atmo}, ${isLit ? 0.45 : 0.16})`;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    // Front half of multi-band planetary ring (Small projects)
    if (spec.ring) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spec.axisTilt || -0.32);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.08, r * 0.52, 0, 0, Math.PI);
      ctx.strokeStyle = isLit ? 'rgba(240, 238, 230, 0.72)' : 'rgba(218, 220, 226, 0.44)';
      ctx.lineWidth = Math.max(2.4, r * 0.17);
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.66, r * 0.41, 0, 0, Math.PI);
      ctx.strokeStyle = isLit ? 'rgba(232, 234, 240, 0.45)' : 'rgba(198, 202, 212, 0.25)';
      ctx.lineWidth = Math.max(1.3, r * 0.09);
      ctx.stroke();
      ctx.restore();
    }

    // Companion moons with tiny directional highlights
    if (spec.moons) {
      for (const m of spec.moons) {
        const ma = m.phase + orbitTime * m.speed;
        const mx = x + Math.cos(ma) * r * m.dist;
        const my = y + Math.sin(ma) * r * m.dist * 0.38;
        const mr = Math.max(1.8, m.r * (r / spec.radius));
        const mg = ctx.createRadialGradient(mx + sunNx * mr * 0.4, my + sunNy * mr * 0.4, 0.2, mx, my, mr);
        mg.addColorStop(0, '#f4f2ea');
        mg.addColorStop(0.55, m.color);
        mg.addColorStop(1, '#101520');
        ctx.fillStyle = mg;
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

    // 4. Project planets and depth-sort WITH the central Sun (z = 0) so planets properly pass behind/in front of the Sun!
    const mobileScale = cw < 640 ? 0.74 : 1;
    const coreR = Math.max(18, systemR * 0.082);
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

    // Collision-free compact tag positions (avoiding each other AND the central Sun/About tag)
    const padX = cw < 640 ? 12 : 18;
    const sunBox = { x: cx, y: cy + (cw < 640 ? 14 : 20), hw: cw < 640 ? 38 : 44, hh: cw < 640 ? 28 : 34 };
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
          const dirY = sdy === 0 ? (b.pt.y < cy ? -1 : 1) : (sdy > 0 ? 1 : -1);
          b.y += dirY * soy * 0.72;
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

      // Fine hairline leader tick connecting planet edge to compact tag
      const tagTopY = pt.y + n.smoothY;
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
    skyVisible && !document.hidden && (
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

  ensureCanvas();
  resizeCanvas();
  syncResetVisibility();
  renderFrame(0);
  if (needsLoop()) requestDraw();
})();
