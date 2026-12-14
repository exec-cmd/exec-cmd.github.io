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
     2e. Slide-out Client Reviews Drawer + EN "Show original" toggles
     ------------------------------------------------------------------------ */
  const reviewsDrawer = document.querySelector('[data-reviews-drawer]');
  const reviewsBackdrop = document.querySelector('[data-reviews-backdrop]');
  if (reviewsDrawer && reviewsBackdrop) {
    const openers = [...document.querySelectorAll('[data-reviews-open]')];
    const closeBtn = reviewsDrawer.querySelector('[data-reviews-close]');
    let lastTrigger = null;
    let hideTimer = 0;

    const openDrawer = (trigger) => {
      clearTimeout(hideTimer);
      lastTrigger = trigger || null;
      reviewsBackdrop.hidden = false;
      reviewsDrawer.hidden = false;
      document.body.style.overflow = 'hidden';
      requestAnimationFrame(() => {
        reviewsBackdrop.classList.add('is-open');
        reviewsDrawer.classList.add('is-open');
      });
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    };

    const closeDrawer = (restoreFocus) => {
      if (reviewsDrawer.hidden) return;
      reviewsBackdrop.classList.remove('is-open');
      reviewsDrawer.classList.remove('is-open');
      document.body.style.overflow = '';
      const finish = () => {
        reviewsBackdrop.hidden = true;
        reviewsDrawer.hidden = true;
      };
      if (still.matches) finish();
      else hideTimer = setTimeout(finish, 300);
      if (restoreFocus && lastTrigger) lastTrigger.focus({ preventScroll: true });
    };

    for (const btn of openers) {
      btn.addEventListener('click', () => openDrawer(btn));
    }
    if (closeBtn) closeBtn.addEventListener('click', () => closeDrawer(true));
    reviewsBackdrop.addEventListener('click', () => closeDrawer(true));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !reviewsDrawer.hidden) {
        e.preventDefault();
        closeDrawer(true);
      }
    });

    for (const card of reviewsDrawer.querySelectorAll('[data-review-card]')) {
      const toggle = card.querySelector('[data-review-toggle]');
      const badge = card.querySelector('.review-translated-badge');
      if (!toggle) continue;
      toggle.addEventListener('click', () => {
        const showOrig = card.classList.toggle('is-original');
        toggle.setAttribute('aria-expanded', showOrig ? 'true' : 'false');
        toggle.textContent = showOrig ? 'Show translation' : 'Show original';
        if (badge) badge.textContent = showOrig ? 'Original (Russian)' : 'Translated';
      });
    }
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
      const revealNow = (el) => {
        if (el.dataset.reveal === 'in') return;
        el.dataset.reveal = 'in';
        io.unobserve(el);
      };
      const io = new IntersectionObserver(
        (entries) => {
          for (const en of entries) {
            if (!en.isIntersecting) continue;
            revealNow(en.target);
          }
        },
        { threshold: 0.01, rootMargin: '0px 0px 40px 0px' }
      );
      for (const el of pending) io.observe(el);
      const checkPendingOnScroll = () => {
        const limit = innerHeight * 0.98;
        for (const el of pending) {
          if (el.dataset.reveal !== 'in' && el.getBoundingClientRect().top <= limit) {
            revealNow(el);
          }
        }
      };
      window.addEventListener('scroll', checkPendingOnScroll, { passive: true });
      still.addEventListener('change', () => {
        if (!still.matches) return;
        for (const el of pending) revealNow(el);
      });
    }
  }

  /* ------------------------------------------------------------------------
     5. Shared Scroll Motion: starfield parallax, section scale/expand, volumetric cloud curtain & horizon
     ------------------------------------------------------------------------ */
  const horizonStage = document.querySelector('.horizon-stage');
  const cloudGate = document.querySelector('[data-cloud-gate]');
  const atlasSection = document.getElementById('atlas');
  const scrollSections = [...document.querySelectorAll('[data-scroll-section]')].map((el) => ({
    el,
    stage: el.querySelector('[data-scroll-stage]'),
  })).filter((item) => item.stage);
  const sky = document.querySelector('.sky');

  const smoothstep = (t) => t * t * (3 - 2 * t);

  let scrollQueued = false;
  const updateScrollEffects = () => {
    scrollQueued = false;
    if (still.matches) {
      root.style.setProperty('--scroll-y', '0px');
      root.style.setProperty('--scroll-p', '0');
      if (horizonStage) horizonStage.style.setProperty('--horizon-p', '1');
      if (cloudGate) {
        cloudGate.style.setProperty('--cloud-p', '1');
        cloudGate.classList.add('is-cleared');
      }
      for (const { stage } of scrollSections) {
        stage.style.setProperty('--sec-scale', '1');
        stage.style.setProperty('--sec-opacity', '1');
        stage.style.setProperty('--sec-y', '0px');
      }
      return;
    }
    const sy = Math.max(scrollY, 0);
    const vh = Math.max(1, innerHeight);
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
    root.style.setProperty('--scroll-y', `${sy.toFixed(1)}px`);
    root.style.setProperty('--scroll-p', (sy / maxScroll).toFixed(4));

    if (horizonStage) {
      const distFromBottom = Math.max(0, maxScroll - sy);
      const p = Math.max(0, Math.min(1, 1 - distFromBottom / 320));
      horizonStage.style.setProperty('--horizon-p', p.toFixed(3));
    }

    // Radical smooth scale-down of outgoing section and dramatic expand-in of incoming section
    const activeBandTop = Math.max(104, vh * 0.14);
    for (const { el, stage } of scrollSections) {
      const rect = el.getBoundingClientRect();
      let scale = 1;
      let opacity = 1;
      let y = 0;
      let origin = '50% 50%';

      if (rect.top > activeBandTop) {
        const enter = Math.max(0, Math.min(1, (rect.top - activeBandTop) / (vh * 0.88)));
        const e = smoothstep(enter);
        scale = 1 - e * 0.14;
        opacity = 1 - e * 0.45;
        y = e * 40;
        origin = '50% 10%';
      } else if (rect.bottom < vh * 0.90 && rect.top < -20) {
        const leave = Math.max(0, Math.min(1, (vh * 0.90 - rect.bottom) / (vh * 0.86)));
        const e = smoothstep(leave);
        scale = 1 - e * 0.14;
        opacity = 1 - e * 0.45;
        y = -e * 32;
        origin = '50% 90%';
      }

      stage.style.setProperty('--sec-scale', scale.toFixed(4));
      stage.style.setProperty('--sec-opacity', opacity.toFixed(3));
      stage.style.setProperty('--sec-y', `${y.toFixed(1)}px`);
      stage.style.setProperty('--sec-origin', origin);
    }

    // Volumetric cloud curtain: four masked planes part apart; density holds through most of the
    // parting and dissolves only near the end, so there is no seam and no sudden jump
    if (cloudGate && atlasSection) {
      const rect = atlasSection.getBoundingClientRect();
      const start = vh * 0.88;
      const end = vh * 0.04;
      const raw = Math.max(0, Math.min(1, (start - rect.top) / Math.max(1, start - end)));
      const p = smoothstep(raw);
      const fade = 1 - smoothstep(Math.max(0, Math.min(1, (p - 0.42) / 0.5)));
      cloudGate.style.setProperty('--cloud-p', p.toFixed(3));
      cloudGate.style.setProperty('--cloud-fade', fade.toFixed(3));
      cloudGate.classList.toggle('is-cleared', fade <= 0.004);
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
     6. Sunless Renaissance Celestial Atlas + List Mode (Homepage)
        - 5 sculpted low-poly celestial bodies & Renaissance artifacts
        - Empty dark orbital center with a delicate thin ring (no sun)
        - Hardened collision-free label solver (zero overlap over time)
     ------------------------------------------------------------------------ */
  if (!sky) {
    still.addEventListener('change', updateScrollEffects);
    return;
  }

  const skyDeep = sky.querySelector('.sky-deep');
  const stars = [...sky.querySelectorAll('.star')];
  const resetBtn = sky.querySelector('[data-globe-reset]');
  const readoutEl = sky.querySelector('[data-atlas-readout]');
  const readoutDot = sky.querySelector('[data-readout-dot]');
  const readoutText = sky.querySelector('[data-readout-text]');
  const listEl = sky.querySelector('[data-atlas-list]');
  const viewBtns = [...document.querySelectorAll('[data-atlas-view]')];
  const panelEl = document.querySelector('[data-atlas-panel]');
  const panelLogo = document.querySelector('[data-panel-logo]');
  const panelName = document.querySelector('[data-panel-name]');
  const panelMeta = document.querySelector('[data-panel-meta]');
  const panelDesc = document.querySelector('[data-panel-desc]');
  const panelLink = document.querySelector('[data-panel-link]');
  const panelClose = document.querySelector('[data-panel-close]');

  let atlasView = 'orbit';

  // Build normalized 3D low-poly celestial & Renaissance artifact meshes
  const norm3 = (v) => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const scale3 = (v, s) => [v[0] * s, v[1] * s, v[2] * s];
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

  const buildGeodesic = (radius = 1) => {
    const t = (1 + Math.sqrt(5)) / 2;
    const verts = [
      [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
      [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
      [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
    ].map((v) => scale3(norm3(v), radius));
    const baseFaces = [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
      [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
      [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
    ];
    const midCache = new Map();
    const mid = (i, j) => {
      const key = i < j ? `${i}_${j}` : `${j}_${i}`;
      if (midCache.has(key)) return midCache.get(key);
      const a = verts[i], b = verts[j];
      const idx = verts.length;
      verts.push(scale3(norm3([(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5]), radius));
      midCache.set(key, idx);
      return idx;
    };
    const faces = [];
    for (const [a, b, c] of baseFaces) {
      const ab = mid(a, b);
      const bc = mid(b, c);
      const ca = mid(c, a);
      faces.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    return { verts, faces: orientFaces(verts, faces) };
  };

  const addRibbonRing = (verts, faces, rIn, rOut, segs, tiltX, tiltZ, doubleSided = true) => {
    const base = verts.length;
    const cx0 = Math.cos(tiltX), sx0 = Math.sin(tiltX);
    const cz0 = Math.cos(tiltZ), sz0 = Math.sin(tiltZ);
    const rot = (x, y, z) => {
      const y1 = y * cx0 - z * sx0;
      const z1 = y * sx0 + z * cx0;
      return [x * cz0 - y1 * sz0, x * sz0 + y1 * cz0, z1];
    };
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      verts.push(rot(ca * rIn, 0, sa * rIn));
      verts.push(rot(ca * rOut, 0, sa * rOut));
    }
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      const i0 = base + i * 2;
      const i1 = base + i * 2 + 1;
      const j0 = base + j * 2;
      const j1 = base + j * 2 + 1;
      faces.push([i0, i1, j1, j0]);
      if (doubleSided) faces.push([j0, j1, i1, i0]);
    }
  };

  const buildMesh = (shape) => {
    if (shape === 'stellated') {
      // Keplerian Stella Octangula (normalized so all 8 star peaks fit inside radius 1.0)
      const w = 0.45;
      const p = 0.58;
      const verts = [
        [w, 0, 0], [-w, 0, 0], [0, w, 0], [0, -w, 0], [0, 0, w], [0, 0, -w],
        [p, p, p], [-p, p, p], [p, -p, p], [-p, -p, p],
        [p, p, -p], [-p, p, -p], [p, -p, -p], [-p, -p, -p],
      ];
      const octFaces = [
        [0, 2, 4, 6], [1, 4, 2, 7], [0, 4, 3, 8], [1, 3, 4, 9],
        [0, 5, 2, 10], [1, 2, 5, 11], [0, 3, 5, 12], [1, 5, 3, 13],
      ];
      const faces = [];
      for (const [a, b, c, tip] of octFaces) {
        faces.push([a, b, tip], [b, c, tip], [c, a, tip]);
      }
      return { verts, faces: orientFaces(verts, faces) };
    }

    if (shape === 'armillary') {
      // Renaissance Armillary Sphere: faceted octahedral core + 3 intersecting 3D meridian hoops
      const verts = [
        [0, 0.54, 0], [0, -0.54, 0],
        [0.50, 0, 0], [-0.50, 0, 0],
        [0, 0, 0.50], [0, 0, -0.50],
      ];
      const coreFaces = orientFaces(verts, [
        [0, 2, 4], [0, 4, 3], [0, 3, 5], [0, 5, 2],
        [1, 4, 2], [1, 3, 4], [1, 5, 3], [1, 2, 5],
      ]);
      const ringFaces = [];
      addRibbonRing(verts, ringFaces, 0.84, 1.00, 18, 0.16, 0.08, true);
      addRibbonRing(verts, ringFaces, 0.78, 0.92, 18, Math.PI * 0.46, 0.35, true);
      addRibbonRing(verts, ringFaces, 0.72, 0.85, 18, Math.PI * 0.48, -0.82, true);
      return { verts, faces: [...coreFaces, ...ringFaces], doubleSidedRings: true };
    }

    if (shape === 'saturn') {
      // Sculpted low-poly Saturn: icosahedral planet + 3D tilted faceted ring band
      const t = (1 + Math.sqrt(5)) / 2;
      const verts = [
        [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
        [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
        [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
      ].map((v) => scale3(norm3(v), 0.72));
      const planetFaces = orientFaces(verts, [
        [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
        [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
        [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
        [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
      ]);
      const ringFaces = [];
      addRibbonRing(verts, ringFaces, 0.96, 1.38, 18, 0.28, -0.18, true);
      return { verts, faces: [...planetFaces, ...ringFaces], doubleSidedRings: true };
    }

    if (shape === 'geodesic') {
      // 80-facet geodesic celestial sphere
      return buildGeodesic(0.98);
    }

    // Sculpted cuboctahedron relic (Small projects cluster)
    const verts = [
      [1, 1, 0], [1, -1, 0], [-1, 1, 0], [-1, -1, 0],
      [1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1],
      [0, 1, 1], [0, 1, -1], [0, -1, 1], [0, -1, -1],
    ].map((v) => scale3(norm3(v), 0.92));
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
      orbitR: 0.44,
      angle: -2.28,
      speed: 0.00014,
      spin: 0.00046,
      tumble: 0.00026,
      tiltX: 0.12,
      tiltZ: -0.08,
      axisTilt: -0.22,
      radius: 45,
      shape: 'stellated',
      rgb: [127, 181, 240],
      atmo: '127, 181, 240',
    },
    'insales-scraper': {
      orbitR: 0.62,
      angle: -0.54,
      speed: 0.00011,
      spin: 0.00042,
      tumble: 0.00024,
      tiltX: -0.10,
      tiltZ: 0.10,
      axisTilt: 0.24,
      radius: 45,
      shape: 'armillary',
      rgb: [229, 193, 88],
      atmo: '229, 193, 88',
    },
    'numbra': {
      orbitR: 0.80,
      angle: 0.68,
      speed: 0.00009,
      spin: 0.00034,
      tumble: 0.00018,
      tiltX: 0.13,
      tiltZ: 0.09,
      axisTilt: -0.18,
      radius: 41,
      shape: 'saturn',
      rgb: [228, 178, 108],
      atmo: '228, 178, 108',
    },
    'vibe-reader': {
      orbitR: 0.97,
      angle: 2.04,
      speed: 0.00007,
      spin: 0.00034,
      tumble: 0.00020,
      tiltX: -0.12,
      tiltZ: -0.08,
      axisTilt: 0.24,
      radius: 45,
      shape: 'geodesic',
      haloArcs: true,
      rgb: [228, 131, 91],
      atmo: '228, 131, 91',
    },
    'small-projects': {
      orbitR: 1.12,
      angle: 3.22,
      speed: 0.000055,
      spin: 0.00040,
      tumble: 0.00024,
      tiltX: 0.08,
      tiltZ: -0.11,
      axisTilt: -0.32,
      radius: 38,
      shape: 'cluster',
      rgb: [224, 222, 214],
      atmo: '224, 222, 214',
      ring: true,
      moons: [
        { dist: 1.76, phase: 0.4, speed: 0.0017, r: 4.4, color: '#9cc2ea' },
        { dist: 2.06, phase: 2.1, speed: 0.0012, r: 3.9, color: '#8ab4e2' },
        { dist: 2.34, phase: 3.9, speed: 0.0009, r: 4.0, color: '#a8c6e8' },
        { dist: 2.60, phase: 5.2, speed: 0.0007, r: 4.2, color: '#c4b4ec' },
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
  let zoom = 1;
  let targetZoom = null;
  let dimFactor = 0;
  let orbitTime = 0;
  let hoverId = null;
  let selectedId = null;
  let hasMovedCamera = false;

  const HINT_HTML =
    '<span class="en" lang="en">Drag to turn · select a project</span>' +
    '<span class="ru" lang="ru">Поверните карту · выберите проект</span>';

  const updateReadout = () => {
    if (!readoutEl || !readoutText) return;
    const focusId = selectedId || hoverId;
    const l = lang();
    if (focusId && nodeById.has(focusId)) {
      const n = nodeById.get(focusId);
      const desc = n.el.getAttribute(`data-desc-${l}`) || n.el.getAttribute('data-desc-en') || '';
      readoutEl.classList.add('is-active');
      if (readoutDot) readoutDot.style.background = n.accent;
      readoutText.textContent = desc;
    } else {
      readoutEl.classList.remove('is-active');
      if (readoutDot) readoutDot.style.background = '';
      readoutText.innerHTML = HINT_HTML;
    }
  };

  const syncResetVisibility = () => {
    if (!resetBtn) return;
    if (selectedId) {
      resetBtn.hidden = false;
      return;
    }
    const def = getDefaultAngles();
    const dy = Math.abs((((yaw - def.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)) - Math.PI);
    const dp = Math.abs(pitch - def.pitch);
    resetBtn.hidden = !(hasMovedCamera && (dy > 0.08 || dp > 0.08));
  };

  const fillPanel = (n) => {
    if (!panelEl) return;
    const l = lang();
    panelEl.style.setProperty('--c', n.accent);
    const logoSrc = panelLogo ? n.el.querySelector('.planet-logo') : null;
    const glyphSvg = logoSrc ? null : n.el.querySelector('.planet-glyph');
    if (panelLogo) {
      panelLogo.innerHTML = '';
      if (logoSrc) {
        const img = document.createElement('img');
        img.src = logoSrc.getAttribute('src');
        img.alt = '';
        img.width = 20;
        img.height = 20;
        panelLogo.append(img);
      } else if (glyphSvg) {
        panelLogo.append(glyphSvg.cloneNode(true));
      } else {
        panelLogo.style.background = n.accent;
      }
    }
    if (panelName) panelName.textContent = n.id === 'small-projects' ? (l === 'ru' ? 'Маленькие проекты' : 'Small projects') : n.id;
    if (panelMeta) panelMeta.textContent = n.el.getAttribute(`data-meta-${l}`) || n.el.getAttribute('data-meta-en') || '';
    if (panelDesc) {
      const desc = n.el.getAttribute(`data-desc-${l}`) || n.el.getAttribute('data-desc-en') || '';
      panelDesc.textContent = desc;
    }
    if (panelLink) panelLink.setAttribute('href', n.el.getAttribute('href') || '#');
    panelEl.hidden = false;
  };

  const revealPanel = () => panelEl.scrollIntoView({
    block: 'nearest', behavior: still.matches ? 'instant' : 'smooth',
  });

  const deselectProject = () => {
    selectedId = null;
    sky.classList.remove('has-selection');
    for (const n of nodes) n.el.classList.toggle('kin', false);
    if (panelEl) panelEl.hidden = true;
    targetZoom = 1;
    if (still.matches) {
      zoom = 1;
      targetZoom = null;
    }
    updateReadout();
    syncResetVisibility();
    requestDraw();
  };

  const selectProject = (id) => {
    if (!nodeById.has(id)) return;
    const n = nodeById.get(id);
    selectedId = id;
    hoverId = null;
    sky.classList.add('has-selection');
    for (const other of nodes) other.el.classList.toggle('kin', other.id === id);
    fillPanel(n);
    const u = orbitPoint(n.spec, n.angle);
    // Aim the camera along the body's own elevation so it truly centers
    const approachPitch = Math.max(-0.9, Math.min(1.05, Math.atan2(u.y, Math.hypot(u.x, u.z) || 0.001)));
    easeToAngles(-Math.atan2(u.x, u.z), approachPitch);
    targetZoom = 0.58;
    if (still.matches) {
      zoom = 0.58;
      targetZoom = null;
    }
    updateReadout();
    syncResetVisibility();
    requestDraw();
    revealPanel();
    if (panelLink) panelLink.focus({ preventScroll: true });
  };

  const activeId = () => selectedId || hoverId;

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

  for (const n of nodes) {
    n.el.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'touch' && !dragging) {
        hoverId = n.id;
        updateReadout();
        requestDraw();
      }
    });
    n.el.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'touch' && hoverId === n.id) {
        hoverId = null;
        updateReadout();
        requestDraw();
      }
    });
    n.el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        selectProject(n.id);
      }
    });
    n.el.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      selectProject(n.id);
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      const def = getDefaultAngles();
      hasMovedCamera = false;
      if (selectedId) deselectProject();
      easeToAngles(def.yaw, def.pitch);
      syncResetVisibility();
    });
  }

  const handleEscape = () => {
    if (atlasView !== 'orbit') return;
    if (selectedId) {
      const prev = selectedId;
      deselectProject();
      // Hand focus back to the label the selection came from
      const node = nodeById.get(prev);
      if (node) node.el.focus({ preventScroll: true });
      return;
    }
    if (resetBtn && !resetBtn.hidden) resetBtn.click();
  };

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (skyVisible) handleEscape();
  });

  if (panelClose) {
    panelClose.addEventListener('click', handleEscape);
  }

  // Click (or tap) on empty sky releases the selection
  sky.addEventListener('click', (e) => {
    if (atlasView !== 'orbit' || suppressClick) return;
    if (e.target.closest('.star, .atlas-dock-bar, .corner-panel, .atlas-list')) return;
    if (selectedId) deselectProject();
  });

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
    if (window.innerWidth <= 720 && openPanels.size && !e.target.closest('.star')) {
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
      hoverId = null;
      updateReadout();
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
    if (e.target.closest('.star, .atlas-dock-bar, .corner-panel, .atlas-list')) return;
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
    // Use clientWidth/clientHeight so parent scroll-scale transforms never skew canvas coordinates
    cw = skyDeep.clientWidth;
    ch = skyDeep.clientHeight;
    if (!cw || !ch) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = cw * 0.5;
    cy = cw < 640 ? ch * 0.44 : ch * 0.46;
    const maxR = cw < 640
      ? Math.min(cw * 0.39, ch * 0.34)
      : Math.min(cw * 0.42, ch * 0.43, 480);
    let fitR = maxR;
    if (cw < 640 && nodes.length) {
      // Narrow screens: solve R from geometry so the outermost orbit and its
      // widest ringed body stay inside the viewport, including the
      // perspective gain of the nearest edge point (the decorative ecliptic
      // ring may bleed past the edge, as before)
      const reach = Math.max(...nodes.map((n) => n.spec.orbitR));
      const widest = Math.max(...nodes.map((n) => n.spec.radius)) * 1.12 * 0.62 * 1.5;
      const gain = 3.8 / (3.8 - reach * 0.16);
      const avail = Math.min(cx, cw - cx, cy, ch - cy) - 8;
      fitR = Math.max(92, (avail - widest) / (reach * gain));
    }
    systemR = Math.min(maxR, fitR);
    measureTags();
    for (const n of nodes) {
      if (n.tagEl) n.tagW = n.tagEl.getBoundingClientRect().width;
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

  // Empty dark orbital center with a delicate thin engraved ring (no sun)
  const drawCenterRing = (ringR) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(240, 238, 230, 0.14)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(240, 238, 230, 0.065)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(0, 0, ringR * 0.56, 0, Math.PI * 2);
    ctx.stroke();

    const tIn = ringR * 0.84;
    const tOut = ringR * 1.16;
    ctx.strokeStyle = 'rgba(240, 238, 230, 0.18)';
    ctx.lineWidth = 0.8;
    for (let k = 0; k < 4; k++) {
      const a = k * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * tIn, Math.sin(a) * tIn);
      ctx.lineTo(Math.cos(a) * tOut, Math.sin(a) * tOut);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawPlanet = (n, x, y, r, isLit) => {
    const { spec } = n;
    const mesh = projectMeshes.get(n.id);
    const [cr, cg, cb] = spec.rgb;
    // Elevated Renaissance chiaroscuro studio key light (independent of center)
    const lx = -0.44;
    const ly = 0.62;
    const lz = 0.65;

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
      if (!selectedId && !dragging) {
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
      if (targetZoom !== null) {
        const dz = targetZoom - zoom;
        if (Math.abs(dz) < 0.002) {
          zoom = targetZoom;
          targetZoom = null;
        } else {
          zoom += dz * (1 - Math.pow(0.85, step));
        }
      }
    }

    if (still.matches) {
      dimFactor = selectedId ? 1 : 0;
    } else if (step > 0) {
      const targetDim = selectedId ? 1 : 0;
      const dd = targetDim - dimFactor;
      if (Math.abs(dd) < 0.004) dimFactor = targetDim;
      else dimFactor += dd * (1 - Math.pow(0.84, step));
    }

    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
    const camDist = systemR * 3.8 * zoom;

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
    const orbitRestFade = 1 - dimFactor * 0.74;
    for (let o = 0; o < orbitLoops.length; o++) {
      const loop = orbitLoops[o];
      const lit = !selectedId && hoverId === loop.id;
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
            ctx.strokeStyle = `rgba(240, 238, 230, ${((0.055 + depthK * 0.115) * orbitRestFade).toFixed(3)})`;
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

    // 4. Project nodes and depth-sort WITH the quiet center ring (z = 0)
    const mobileScale = cw < 640 ? 0.62 : 1;
    const centerRingR = Math.max(22, systemR * 0.11);
    // Zooming keeps the selected body large while non-selected planets dim clearly (~22%)
    const approachSel = 1 + (1 - zoom) * 1.6;
    const approachRest = 1 - (1 - zoom) * 0.70;
    const tagDim = 1 - dimFactor * 0.76;
    const bodyDim = 1 - dimFactor * 0.78;
    const projected = nodes.map((n) => {
      const u = orbitPoint(n.spec, n.angle);
      const pt = project(u, cosY, sinY, cosP, sinP, camDist);
      const tDepth = Math.max(0, Math.min(1, (pt.z + 1.15) / 2.3));
      const isSelected = selectedId === n.id;
      const isHovered = hoverId === n.id;
      const isLit = selectedId ? isSelected : isHovered;
      const rScale = (0.78 + tDepth * 0.34) * mobileScale * (isSelected ? approachSel : approachRest) * (isLit ? 1.10 : 1);
      const pr = n.spec.radius * rScale;
      n.sx = pt.x;
      n.sy = pt.y;
      n.z = pt.z;
      n.pr = pr;
      return { n, pt, tDepth, isSelected, isHovered, isLit, pr };
    });

    projected.sort((a, b) => a.pt.z - b.pt.z);

    const padX = cw < 640 ? 12 : 18;
    const minYBound = 24;
    const maxYBound = ch - 74;
    const boxes = projected.map(({ n, pt, pr }) => {
      const hw = (n.halfW || 56) + 8;
      const hh = ((n.tagH || 26) * 0.5) + 6;
      const selfR = pr * (n.spec.ring || n.spec.shape === 'saturn' ? 1.46 : 1.28);
      let baseY = pt.y + selfR + hh + 6;
      if (baseY > maxYBound - hh || (cw < 640 && pt.y < cy - 8 && n.id !== selectedId)) {
        baseY = pt.y - selfR - hh - 6;
      }
      const clampedX = Math.max(padX + hw, Math.min(cw - padX - hw, pt.x));
      return { n, pt, pr, hw, hh, x: clampedX, y: baseY, baseY };
    });

    for (let iter = 0; iter < 16; iter++) {
      // Tag vs Tag separation
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const c = boxes[j];
          const dx = c.x - a.x;
          const dy = c.y - a.y;
          const ox = (a.hw + c.hw) - Math.abs(dx);
          const oy = (a.hh + c.hh) - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            const dirY = dy === 0 ? (a.pt.y <= c.pt.y ? 1 : -1) : (dy > 0 ? 1 : -1);
            const pushY = oy * 0.72 + 1;
            a.y -= dirY * pushY;
            c.y += dirY * pushY;
            if (ox > 4) {
              const dirX = dx === 0 ? (a.pt.x <= c.pt.x ? 1 : -1) : (dx > 0 ? 1 : -1);
              const pushX = ox * 0.3;
              a.x -= dirX * pushX;
              c.x += dirX * pushX;
            }
          }
        }
      }
      // Tag vs ALL 3D planet bodies + viewport clamping
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        for (let k = 0; k < boxes.length; k++) {
          const p = boxes[k];
          const bodyR = p.pr * (p.n.spec.ring || p.n.spec.shape === 'saturn' ? 1.46 : 1.28);
          const dx = b.x - p.pt.x;
          const dy = b.y - p.pt.y;
          const ox = (b.hw + bodyR) - Math.abs(dx);
          const oy = (b.hh + bodyR) - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            const belowY = p.pt.y + bodyR + b.hh + 6;
            const aboveY = p.pt.y - bodyR - b.hh - 6;
            if (b.y < p.pt.y || belowY > maxYBound - b.hh) {
              b.y = aboveY;
            } else {
              b.y = belowY;
            }
          }
        }
        b.x = Math.max(padX + b.hw, Math.min(cw - padX - b.hw, b.x));
        b.y = Math.max(minYBound + b.hh, Math.min(maxYBound - b.hh, b.y));
      }
    }

    let centerDrawn = false;
    const leaderRestAlpha = (0.16 * (1 - dimFactor * 0.75)).toFixed(3);
    for (let i = 0; i < projected.length; i++) {
      const { n, pt, tDepth, isSelected, isHovered, isLit, pr } = projected[i];
      if (!centerDrawn && pt.z >= 0) {
        ctx.save();
        ctx.globalAlpha = 1 - dimFactor * 0.65;
        drawCenterRing(centerRingR);
        ctx.restore();
        centerDrawn = true;
      }
      const box = boxes[i];

      const targetX = box.x - pt.x;
      const targetY = box.y - pt.y - (n.tagH || 26) * 0.5;
      if (n.smoothX === null || still.matches) {
        n.smoothX = targetX;
        n.smoothY = targetY;
      } else {
        n.smoothX += (targetX - n.smoothX) * 0.34;
        n.smoothY += (targetY - n.smoothY) * 0.34;
      }

      // Fine hairline leader tick connecting node edge to compact tag (above or below)
      const tagTopY = pt.y + n.smoothY;
      const tagBottomY = tagTopY + (n.tagH || 26);
      const tagCenterX = pt.x + n.smoothX;
      if (tagTopY > pt.y + pr + 4) {
        ctx.save();
        ctx.strokeStyle = isLit
          ? `rgba(${n.spec.atmo}, 0.65)`
          : `rgba(240, 238, 230, ${leaderRestAlpha})`;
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
          : `rgba(240, 238, 230, ${leaderRestAlpha})`;
        ctx.lineWidth = isLit ? 1 : 0.75;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - pr - 2);
        ctx.lineTo(tagCenterX, tagBottomY + 1);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = isLit ? 1 : (selectedId && isHovered ? 0.62 : bodyDim);
      drawPlanet(n, pt.x, pt.y, pr, isLit);
      ctx.restore();

      const opacity = isLit ? 1 : (selectedId && isHovered ? 0.8 : (0.68 + tDepth * 0.32) * tagDim);
      const hitSize = Math.max(46, Math.round((pr * 2.4) / 2) * 2);
      if (n.hitEl && hitSize !== n.lastHitSize) {
        n.lastHitSize = hitSize;
        n.hitEl.style.width = `${hitSize}px`;
        n.hitEl.style.height = `${hitSize}px`;
      }

      // Integer CSS-pixel transforms keep tag text and 1px borders crisp
      n.el.style.transform = `translate3d(${Math.round(pt.x)}px, ${Math.round(pt.y)}px, 0)`;
      if (n.tagEl) {
        const tagW = n.tagW || (n.halfW || 56) * 2;
        const tagX = Math.round(n.smoothX - tagW * 0.5);
        const tagY = Math.round(n.smoothY);
        n.tagEl.style.transform = `translate3d(${tagX}px, ${tagY}px, 0)`;
      }
      n.el.style.opacity = opacity.toFixed(2);
      const nextZ = isLit ? 120 : Math.round(30 + tDepth * 50);
      if (nextZ !== n.lastZ) {
        n.lastZ = nextZ;
        n.el.style.zIndex = String(nextZ);
      }
      n.el.classList.toggle('is-back', pt.z < -0.25 && !isLit);
    }
    if (!centerDrawn) drawCenterRing(centerRingR);
  };

  const needsLoop = () =>
    atlasView === 'orbit' && skyVisible && !document.hidden && (
      dragging ||
      targetYaw !== null ||
      targetZoom !== null ||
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
    if (selectedId) fillPanel(nodeById.get(selectedId));
    updateReadout();
    requestAnimationFrame(() => {
      measureTags();
      renderFrame(0);
      if (selectedId && skyVisible) revealPanel();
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
      if (selectedId) deselectProject();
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
