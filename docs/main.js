// Shared: language switching, scroll reveals, modal dialogs, Lightbox, copy command,
// embedded reviews expand/original toggles, and fullscreen Canvas 2D Cosmos.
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
     2b. Subpage Header Project Switcher (<details class="proj-switcher">)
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
     2c. Embedded Client Reviews (About page): EN "Show original" + expand all 9
     ------------------------------------------------------------------------ */
  for (const card of document.querySelectorAll('[data-review-card]')) {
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

  const reviewsGrid = document.querySelector('[data-reviews-grid]');
  const reviewsExpandBtn = document.querySelector('[data-reviews-expand]');
  if (reviewsGrid && reviewsExpandBtn) {
    const enLabel = reviewsExpandBtn.querySelector('.en');
    const ruLabel = reviewsExpandBtn.querySelector('.ru');
    reviewsExpandBtn.addEventListener('click', () => {
      const expanded = reviewsGrid.classList.toggle('is-expanded');
      reviewsExpandBtn.classList.toggle('is-expanded', expanded);
      reviewsExpandBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      if (enLabel) {
        enLabel.textContent = expanded
          ? enLabel.getAttribute('data-expand-less-en')
          : enLabel.getAttribute('data-expand-more-en');
      }
      if (ruLabel) {
        ruLabel.textContent = expanded
          ? ruLabel.getAttribute('data-expand-less-ru')
          : ruLabel.getAttribute('data-expand-more-ru');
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
     3. Built-in Lightbox (<dialog>) + Quiet Screenshot Viewer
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

  const extractText = (el, l) => {
    if (!el) return '';
    const sub = el.querySelector(`.${l}`);
    return (sub ? sub.textContent : el.textContent).trim();
  };

  for (const g of document.querySelectorAll('[data-gallery]')) {
    const mainFig = g.querySelector('.shot-main');
    const link = mainFig?.querySelector('a');
    const img = mainFig?.querySelector('img');
    const cap = mainFig?.querySelector('figcaption');
    const bar = mainFig?.querySelector('.shot-bar');
    const strip = g.querySelector('.shot-strip');
    const rest = g.querySelector('.shot-rest');
    if (!link || !img || !cap) continue;

    const projectName = document.querySelector('.proj-id h1')?.textContent.trim() || '';
    const toSlide = (fig) => {
      const a = fig.querySelector('a');
      const im = fig.querySelector('img');
      const fc = fig.querySelector('figcaption');
      return {
        project: projectName,
        src: a?.getAttribute('href') || im?.getAttribute('src') || '',
        altEn: im?.getAttribute('data-alt-en') || im?.getAttribute('alt') || '',
        altRu: im?.getAttribute('data-alt-ru') || '',
        capHtml: fc ? fc.innerHTML : '',
        capTextEn: extractText(fc, 'en'),
        capTextRu: extractText(fc, 'ru'),
        w: im?.getAttribute('width') || '',
        h: im?.getAttribute('height') || '',
      };
    };

    const slides = [toSlide(mainFig)];
    if (rest) {
      for (const fig of rest.querySelectorAll('figure')) slides.push(toSlide(fig));
      rest.hidden = true;
    }
    if (strip) strip.hidden = true;

    let idx = 0;
    let setCount = () => {};
    let syncDots = () => {};

    const show = (nextIndex) => {
      idx = (nextIndex + slides.length) % slides.length;
      const s = slides[idx];
      link.setAttribute('href', s.src);
      img.setAttribute('src', s.src);
      if (s.w) img.setAttribute('width', s.w);
      if (s.h) img.setAttribute('height', s.h);
      img.setAttribute('data-alt-en', s.altEn);
      if (s.altRu) img.setAttribute('data-alt-ru', s.altRu);
      img.alt = lang() === 'ru' ? (s.altRu || s.altEn) : s.altEn;
      cap.innerHTML = s.capHtml;
      setCount();
      syncDots();
    };

    const openCurrentInLightbox = (triggerEl) => {
      return getLightbox().open(slides, idx, triggerEl, (newIdx) => {
        if (newIdx !== idx) show(newIdx);
      });
    };

    link.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (openCurrentInLightbox(link)) e.preventDefault();
    });

    if (bar) {
      const controls = document.createElement('div');
      controls.className = 'shot-rail';

      if (slides.length > 1) {
        const dotsWrap = document.createElement('div');
        dotsWrap.className = 'shot-dots';
        const dotBtns = slides.map((s, i) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'shot-dot';
          b.setAttribute('aria-label', `${i + 1} / ${slides.length}`);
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

  /* Standalone screenshot lightbox (Small projects + About "In practice" showcase) */
  for (const fig of document.querySelectorAll('.cluster-shot, .showcase-item')) {
    const a = fig.querySelector('a.showcase-thumb') || fig.querySelector('a');
    const img = fig.querySelector('img');
    const capEl = fig.querySelector('figcaption');
    if (!a || !img) continue;
    const cardTitle =
      fig.closest('.cluster-card, .cluster-plate')?.querySelector('h2')?.textContent.trim() ||
      capEl?.querySelector('a')?.textContent.trim() || '';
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
     5. Shared Scroll Motion: starfield parallax and section scale/expand
     ------------------------------------------------------------------------ */
  const horizonStage = document.querySelector('.horizon-stage');
  const scrollSections = [...document.querySelectorAll('[data-scroll-section]')].map((el) => ({
    el,
    stage: el.querySelector('[data-scroll-stage]'),
  })).filter((item) => item.stage);

  const smoothstep = (t) => t * t * (3 - 2 * t);

  let scrollQueued = false;
  const updateScrollEffects = () => {
    scrollQueued = false;
    if (still.matches) {
      root.style.setProperty('--scroll-y', '0px');
      root.style.setProperty('--scroll-p', '0');
      if (horizonStage) horizonStage.style.setProperty('--horizon-p', '1');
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

    const activeBandTop = Math.max(96, vh * 0.14);
    for (const { el, stage } of scrollSections) {
      const rect = el.getBoundingClientRect();
      let scale = 1;
      let opacity = 1;
      let y = 0;
      let origin = '50% 50%';

      if (rect.top > activeBandTop) {
        const enter = Math.max(0, Math.min(1, (rect.top - activeBandTop) / (vh * 0.85)));
        const e = smoothstep(enter);
        scale = 1 - e * 0.12;
        opacity = 1 - e * 0.48;
        y = e * 42;
        origin = '50% 10%';
      } else if (rect.bottom < vh * 0.90 && rect.top < -20) {
        const leave = Math.max(0, Math.min(1, (vh * 0.90 - rect.bottom) / (vh * 0.85)));
        const e = smoothstep(leave);
        scale = 1 - e * 0.12;
        opacity = 1 - e * 0.48;
        y = -e * 30;
        origin = '50% 90%';
      }

      stage.style.setProperty('--sec-scale', scale.toFixed(4));
      stage.style.setProperty('--sec-opacity', opacity.toFixed(3));
      stage.style.setProperty('--sec-y', `${y.toFixed(1)}px`);
      stage.style.setProperty('--sec-origin', origin);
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
     5b. Subtle Pinpoint Starfield Canvas (.bg-parallax)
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
     6. Redesigned Fullscreen Cosmic Star-System Simulation (projects.html)
     ------------------------------------------------------------------------ */
  const cosmosEl = document.querySelector('[data-cosmos]');
  if (!cosmosEl) {
    still.addEventListener('change', updateScrollEffects);
    return;
  }

  const canvas = cosmosEl.querySelector('[data-cosmos-canvas]');
  const ctx = canvas ? canvas.getContext('2d') : null;
  const nodeEls = [...cosmosEl.querySelectorAll('.cosmos-node')];
  const viewBtns = [...document.querySelectorAll('[data-atlas-view]')];
  const listEl = cosmosEl.querySelector('[data-atlas-list]');
  const listItems = listEl ? [...listEl.querySelectorAll('li[data-layer]')] : [];
  const resetBtn = cosmosEl.querySelector('[data-globe-reset]');
  const panelEl = cosmosEl.querySelector('[data-atlas-panel]');
  const panelLogo = cosmosEl.querySelector('[data-panel-logo]');
  const panelName = cosmosEl.querySelector('[data-panel-name]');
  const panelBadge = cosmosEl.querySelector('[data-panel-badge]');
  const panelMeta = cosmosEl.querySelector('[data-panel-meta]');
  const panelDesc = cosmosEl.querySelector('[data-panel-desc]');
  const panelLink = cosmosEl.querySelector('[data-panel-link]');
  const panelClose = cosmosEl.querySelector('[data-panel-close]');

  // Side Layers panel (collapsed & off by default)
  const layersPanel = cosmosEl.querySelector('[data-layers-panel]');
  const layersOpenBtn = cosmosEl.querySelector('[data-layers-open]');
  const layersDrawer = cosmosEl.querySelector('[data-layers-drawer]');
  const layersCloseBtn = cosmosEl.querySelector('[data-layers-close]');
  const layersCountEl = cosmosEl.querySelector('[data-layers-count]');
  const layerToggles = [...cosmosEl.querySelectorAll('[data-layer-toggle]')];

  const activeLayers = new Set(['core']);

  const setLayersDrawerOpen = (open) => {
    if (!layersDrawer || !layersOpenBtn) return;
    layersDrawer.hidden = !open;
    layersOpenBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (layersPanel) layersPanel.classList.toggle('is-open', open);
  };

  if (layersOpenBtn && layersDrawer) {
    layersOpenBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setLayersDrawerOpen(layersDrawer.hidden);
    });
    if (layersCloseBtn) {
      layersCloseBtn.addEventListener('click', () => {
        setLayersDrawerOpen(false);
        layersOpenBtn.focus({ preventScroll: true });
      });
    }
    document.addEventListener('click', (e) => {
      if (!layersDrawer.hidden && layersPanel && !layersPanel.contains(e.target)) {
        setLayersDrawerOpen(false);
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !layersDrawer.hidden) {
        setLayersDrawerOpen(false);
        layersOpenBtn.focus({ preventScroll: true });
      }
    });
  }

  const PLANET_SPECS = {
    'execspec': {
      orbitR: 0.34,
      angle: -2.1,
      speed: 0.00018,
      tiltX: 0.09,
      tiltZ: -0.06,
      radius: 26,
      core: '#7fb5f0',
      light: '#cfe6ff',
      dark: '#142a4c',
      atmo: '127, 181, 240',
      kind: 'compass',
    },
    'insales-scraper': {
      orbitR: 0.54,
      angle: -0.35,
      speed: 0.00013,
      tiltX: -0.10,
      tiltZ: 0.08,
      radius: 28,
      core: '#e5c158',
      light: '#fff0be',
      dark: '#45320d',
      atmo: '229, 193, 88',
      kind: 'ringed',
      ringTilt: 0.34,
      ringColor: '238, 206, 128',
    },
    'vibe-reader': {
      orbitR: 0.75,
      angle: 1.55,
      speed: 0.00010,
      tiltX: 0.11,
      tiltZ: -0.09,
      radius: 30,
      core: '#e4835b',
      light: '#ffd5be',
      dark: '#4a1c12',
      atmo: '228, 131, 91',
      kind: 'terra',
      moons: [
        { dist: 1.85, phase: 0.9, speed: 0.0014, r: 4.5, color: '#f2d6c4' },
      ],
    },
    'vibe-music': {
      orbitR: 0.95,
      angle: 3.35,
      speed: 0.00008,
      tiltX: -0.08,
      tiltZ: 0.11,
      radius: 27,
      core: '#68d2e8',
      light: '#d8fbff',
      dark: '#10354a',
      atmo: '104, 210, 232',
      kind: 'harmonic',
    },
    'small-projects': {
      orbitR: 1.16,
      angle: -1.15,
      speed: 0.00006,
      tiltX: 0.12,
      tiltZ: -0.07,
      radius: 21,
      core: '#dedbd0',
      light: '#ffffff',
      dark: '#313641',
      atmo: '222, 219, 208',
      kind: 'cluster',
      dashed: true,
      moons: [
        { dist: 1.75, phase: 0.3, speed: 0.0018, r: 3.8, color: '#9cc2ea' },
        { dist: 2.08, phase: 1.9, speed: 0.0013, r: 3.4, color: '#e5c158' },
        { dist: 2.38, phase: 3.6, speed: 0.0010, r: 3.5, color: '#8ab4e2' },
        { dist: 2.66, phase: 5.1, speed: 0.0008, r: 3.6, color: '#b8a4ec' },
      ],
    },
    'numbra': {
      orbitR: 1.34,
      angle: 0.65,
      speed: 0.00005,
      tiltX: -0.11,
      tiltZ: 0.09,
      radius: 22,
      core: '#9aa7bc',
      light: '#d7e0ee',
      dark: '#1d2432',
      atmo: '154, 167, 188',
      kind: 'archive',
      dashed: true,
      ringTilt: -0.28,
      ringColor: '160, 174, 198',
    },
    'dispam': {
      orbitR: 1.50,
      angle: 2.35,
      speed: 0.000045,
      tiltX: 0.08,
      tiltZ: 0.10,
      radius: 23,
      core: '#38bdf8',
      light: '#d6f3ff',
      dark: '#0e2d52',
      atmo: '56, 189, 248',
      kind: 'proto',
      dashed: true,
    },
  };

  const nodes = nodeEls.map((el) => {
    const id = el.dataset.project;
    const layer = el.dataset.layer || 'core';
    const spec = PLANET_SPECS[id] || PLANET_SPECS['execspec'];
    return {
      id,
      layer,
      el,
      hitEl: el.querySelector('.cosmos-hit'),
      tagEl: el.querySelector('.cosmos-tag'),
      spec,
      angle: spec.angle,
      visible: layer === 'core' ? 1 : 0,
      targetVisible: layer === 'core' ? 1 : 0,
      sx: 0,
      sy: 0,
      z: 0,
      pr: spec.radius,
      px: 0,
      py: 0,
      pz: 0,
      smoothX: null,
      smoothY: null,
    };
  });
  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  let selectedId = null;
  let hoveredId = null;
  let atlasView = 'orbit';

  // Camera state
  const cam = {
    yaw: 0.25,
    pitch: 0.44,
    targetYaw: 0.25,
    targetPitch: 0.44,
    velYaw: 0,
    velPitch: 0,
    zoom: 1.0,
    targetZoom: 1.0,
    panX: 0,
    panY: 0,
    targetPanX: 0,
    targetPanY: 0,
  };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const syncPanel = () => {
    if (!panelEl) return;
    const node = selectedId ? nodeById.get(selectedId) : null;
    if (!node || atlasView === 'list') {
      panelEl.hidden = true;
      cosmosEl.classList.remove('has-selection');
      if (resetBtn) {
        const moved = Math.abs(cam.targetZoom - 1) > 0.08 || Math.abs(cam.targetPitch - 0.44) > 0.14;
        resetBtn.hidden = !moved;
      }
      return;
    }
    const l = lang();
    const badgeEl = node.el.querySelector('.planet-badge');
    if (panelLogo) panelLogo.innerHTML = badgeEl ? badgeEl.innerHTML : '';
    if (panelName) panelName.textContent = node.el.querySelector('.name')?.textContent.trim() || node.id;
    const statusBadge = attr(node.el, 'badge', l);
    if (panelBadge) {
      if (statusBadge) {
        panelBadge.textContent = statusBadge;
        panelBadge.className = `atlas-panel-badge atlas-panel-badge--${node.layer}`;
        panelBadge.hidden = false;
      } else {
        panelBadge.hidden = true;
      }
    }
    if (panelMeta) panelMeta.textContent = attr(node.el, 'meta', l) || '';
    if (panelDesc) panelDesc.textContent = attr(node.el, 'desc', l) || '';
    if (panelLink) {
      panelLink.setAttribute('href', node.el.getAttribute('href'));
      localizeLinks(l);
    }
    panelEl.style.setProperty('--c', node.spec.core);
    panelEl.hidden = false;
    cosmosEl.classList.add('has-selection');
    if (resetBtn) resetBtn.hidden = false;
  };

  const selectProject = (id) => {
    if (id && !nodeById.has(id)) id = null;
    selectedId = id;
    for (const n of nodes) {
      const isSel = n.id === selectedId;
      n.el.classList.toggle('is-selected', isSel);
      if (isSel) n.el.setAttribute('aria-current', 'true');
      else n.el.removeAttribute('aria-current');
    }
    if (selectedId) {
      cam.targetZoom = 1.42;
    } else {
      cam.targetZoom = 1.0;
      cam.targetPanX = 0;
      cam.targetPanY = 0;
    }
    syncPanel();
  };

  const resetCamera = () => {
    selectedId = null;
    cam.targetYaw = 0.25;
    cam.targetPitch = 0.44;
    cam.velYaw = 0;
    cam.velPitch = 0;
    cam.targetZoom = 1.0;
    cam.targetPanX = 0;
    cam.targetPanY = 0;
    for (const n of nodes) {
      n.el.classList.remove('is-selected');
      n.el.removeAttribute('aria-current');
    }
    syncPanel();
  };

  if (panelClose) {
    panelClose.addEventListener('click', () => {
      const prev = selectedId ? nodeById.get(selectedId) : null;
      selectProject(null);
      if (prev) prev.el.focus({ preventScroll: true });
    });
  }
  if (resetBtn) {
    resetBtn.addEventListener('click', () => resetCamera());
  }

  // Sync layers visibility (both canvas nodes & list view)
  const syncLayers = () => {
    let extraCount = 0;
    for (const cb of layerToggles) {
      const key = cb.dataset.layerToggle;
      if (cb.checked) {
        activeLayers.add(key);
        extraCount++;
      } else {
        activeLayers.delete(key);
      }
    }
    if (layersCountEl) {
      layersCountEl.textContent = String(extraCount);
      layersCountEl.hidden = extraCount === 0;
    }
    for (const n of nodes) {
      const on = activeLayers.has(n.layer);
      n.targetVisible = on ? 1 : 0;
      n.el.hidden = !on;
      if (!on && selectedId === n.id) {
        selectProject(null);
      }
    }
    for (const li of listItems) {
      const on = activeLayers.has(li.dataset.layer || 'core');
      li.hidden = !on;
    }
    // Gently pull zoom out a tiny bit when outer rings are turned on so everything fits beautifully
    if (!selectedId) {
      cam.targetZoom = extraCount > 0 ? 0.84 : 1.0;
    }
  };

  for (const cb of layerToggles) {
    cb.checked = false; // always off by default
    cb.addEventListener('change', syncLayers);
  }
  syncLayers();

  // View switch (Cosmos / List)
  const setAtlasView = (view, persist = true) => {
    atlasView = view === 'list' ? 'list' : 'orbit';
    cosmosEl.classList.toggle('is-list', atlasView === 'list');
    document.body.classList.toggle('is-list-mode', atlasView === 'list');
    if (listEl) listEl.hidden = atlasView !== 'list';
    for (const b of viewBtns) {
      b.setAttribute('aria-pressed', b.dataset.atlasView === atlasView ? 'true' : 'false');
    }
    if (atlasView === 'list') {
      if (panelEl) panelEl.hidden = true;
    } else {
      syncPanel();
    }
    if (persist) {
      try { sessionStorage.setItem('atlasView', atlasView); } catch (_) {}
    }
  };

  for (const b of viewBtns) {
    b.addEventListener('click', () => setAtlasView(b.dataset.atlasView));
  }
  const urlView = new URLSearchParams(location.search).get('view');
  let savedView = null;
  try { savedView = sessionStorage.getItem('atlasView'); } catch (_) {}
  setAtlasView(urlView === 'list' ? 'list' : (savedView === 'list' ? 'list' : 'orbit'), false);

  onLangChange.push(() => {
    syncPanel();
  });

  // Node interactions
  for (const n of nodes) {
    n.el.addEventListener('mouseenter', () => { hoveredId = n.id; });
    n.el.addEventListener('mouseleave', () => { if (hoveredId === n.id) hoveredId = null; });
    n.el.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (selectedId === n.id) {
        location.href = n.el.getAttribute('href');
      } else {
        selectProject(n.id);
      }
    });
    n.el.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        if (selectedId !== n.id) {
          e.preventDefault();
          selectProject(n.id);
        }
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && selectedId) {
      e.preventDefault();
      selectProject(null);
    }
  });

  // Pointer drag + wheel zoom on cosmos stage
  let dragging = false;
  let dragMoved = false;
  let dragX = 0;
  let dragY = 0;

  cosmosEl.addEventListener('pointerdown', (e) => {
    if (atlasView === 'list') return;
    if (e.target.closest('.cosmos-layers, .cosmos-panel, .cosmos-hud, .cosmos-tag')) return;
    dragging = true;
    dragMoved = false;
    dragX = e.clientX;
    dragY = e.clientY;
    cosmosEl.classList.add('is-dragging');
  });

  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragX;
    const dy = e.clientY - dragY;
    dragX = e.clientX;
    dragY = e.clientY;
    if (Math.hypot(dx, dy) > 2) dragMoved = true;
    cam.targetYaw += dx * 0.0055;
    cam.targetPitch = clamp(cam.targetPitch + dy * 0.0045, -1.15, 1.25);
    cam.velYaw = dx * 0.0018;
    cam.velPitch = dy * 0.0012;
    if (resetBtn) resetBtn.hidden = false;
  }, { passive: true });

  window.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    cosmosEl.classList.remove('is-dragging');
    if (!dragMoved && selectedId && !e.target.closest('.cosmos-node, .cosmos-panel, .cosmos-layers, .cosmos-hud')) {
      selectProject(null);
    }
  });

  cosmosEl.addEventListener('wheel', (e) => {
    if (atlasView === 'list') return;
    if (e.target.closest('.layers-drawer')) return;
    e.preventDefault();
    const factor = e.deltaY > 0 ? -0.10 : 0.10;
    cam.targetZoom = clamp(cam.targetZoom + factor, 0.62, 2.15);
    if (resetBtn) resetBtn.hidden = false;
  }, { passive: false });

  // Deep starfield & nebula seed
  let cSeed = 133791;
  const cRand = () => {
    cSeed = (cSeed * 1664525 + 1013904223) >>> 0;
    return cSeed / 4294967296;
  };
  const STAR_PALETTE = ['242,240,232', '200,222,252', '250,232,198', '178,204,248', '255,214,190'];
  const bgStars = [];
  for (let i = 0; i < 280; i++) {
    bgStars.push({
      x: cRand(),
      y: cRand(),
      depth: 0.15 + cRand() * 0.85,
      r: 0.45 + cRand() * 1.25,
      a: 0.18 + cRand() * 0.62,
      tw: 0.0005 + cRand() * 0.0015,
      ph: cRand() * Math.PI * 2,
      rgb: STAR_PALETTE[Math.floor(cRand() * STAR_PALETTE.length)],
    });
  }

  // 3D math helpers
  const orbitPoint = (spec, a) => {
    const x0 = Math.cos(a) * spec.orbitR;
    const z0 = Math.sin(a) * spec.orbitR;
    const y1 = -z0 * Math.sin(spec.tiltX);
    const z1 = z0 * Math.cos(spec.tiltX);
    const x2 = x0 * Math.cos(spec.tiltZ) - y1 * Math.sin(spec.tiltZ);
    const y2 = x0 * Math.sin(spec.tiltZ) + y1 * Math.cos(spec.tiltZ);
    return { x: x2, y: y2, z: z1 };
  };

  let cw = 0, ch = 0;
  const resizeCosmos = () => {
    if (!canvas || !ctx) return;
    const rect = cosmosEl.getBoundingClientRect();
    cw = rect.width;
    ch = rect.height;
    if (!cw || !ch) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resizeCosmos();
  window.addEventListener('resize', resizeCosmos, { passive: true });

  const project3D = (pt, baseScale, cx, cy) => {
    const cyaw = Math.cos(cam.yaw), syaw = Math.sin(cam.yaw);
    const cpitch = Math.cos(cam.pitch), spitch = Math.sin(cam.pitch);
    const rx = pt.x * cyaw - pt.z * syaw;
    const rz1 = pt.x * syaw + pt.z * cyaw;
    const ry = pt.y * cpitch - rz1 * spitch;
    const rz = pt.y * spitch + rz1 * cpitch;
    const fov = 3.6;
    const persp = fov / (fov + rz);
    return {
      sx: cx + rx * baseScale * persp,
      sy: cy + ry * baseScale * persp,
      z: rz,
      persp,
    };
  };

  // True 3D Renaissance polyhedra (Luca Pacioli / Leonardo da Vinci — De divina proportione)
  const PHI = (1 + Math.sqrt(5)) / 2;
  const INV_PHI = 1 / PHI;

  const hexToRgb = (hex) => {
    const h = hex.replace('#', '');
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  };

  const mixRgb = (a, b, t) => [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];

  const makeSolid = (rawVerts, rawFaces) => {
    const verts = rawVerts.map(([x, y, z]) => {
      const len = Math.hypot(x, y, z) || 1;
      return [x / len, y / len, z / len];
    });
    const faces = rawFaces.map((f) => {
      const idx = f.slice();
      let cx = 0, cy = 0, cz = 0;
      for (const i of idx) {
        cx += verts[i][0]; cy += verts[i][1]; cz += verts[i][2];
      }
      const a = verts[idx[0]], b = verts[idx[1]], c = verts[idx[2]];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      if (nx * cx + ny * cy + nz * cz < 0) idx.reverse();
      return idx;
    });
    return { verts, faces };
  };

  const makeCappedPrism = (sides, hTop, hBot, apexH) => {
    const verts = [];
    const faces = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      verts.push([Math.cos(a), hTop, Math.sin(a)]);
    }
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      verts.push([Math.cos(a), hBot, Math.sin(a)]);
    }
    const apexIdx = verts.length;
    verts.push([0, apexH, 0]);
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      // Side rectangular face
      faces.push([i, next, sides + next, sides + i]);
      // Top pyramid cap face
      faces.push([i, apexIdx, next]);
    }
    // Bottom cap
    const bottom = [];
    for (let i = sides - 1; i >= 0; i--) bottom.push(sides + i);
    faces.push(bottom);
    return makeSolid(verts, faces);
  };

  const makeBipyramid = (sides, apexH) => {
    const verts = [];
    const faces = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      verts.push([Math.cos(a), 0, Math.sin(a)]);
    }
    const topIdx = verts.length;
    verts.push([0, -apexH, 0]);
    const botIdx = verts.length;
    verts.push([0, apexH, 0]);
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      faces.push([i, topIdx, next]);
      faces.push([next, botIdx, i]);
    }
    return makeSolid(verts, faces);
  };

  const SOLIDS = {
    tetrahedron: makeSolid(
      [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]],
      [[0, 1, 2], [0, 3, 1], [0, 2, 3], [1, 3, 2]]
    ),
    hexahedron: makeSolid(
      [
        [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
        [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
      ],
      [
        [0, 3, 2, 1], [4, 5, 6, 7],
        [0, 1, 5, 4], [2, 3, 7, 6],
        [0, 4, 7, 3], [1, 2, 6, 5],
      ]
    ),
    octahedron: makeBipyramid(4, 1.32),
    prismPyramid: makeCappedPrism(5, -0.52, 0.88, -1.25),
    crystalHex: makeBipyramid(6, 1.38),
    icosahedron: makeSolid(
      [
        [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
        [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
        [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
      ],
      [
        [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
        [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
        [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
        [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
      ]
    ),
    dodecahedron: makeSolid(
      [
        [1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1],
        [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1],
        [0, INV_PHI, PHI], [0, -INV_PHI, PHI], [0, INV_PHI, -PHI], [0, -INV_PHI, -PHI],
        [INV_PHI, PHI, 0], [-INV_PHI, PHI, 0], [INV_PHI, -PHI, 0], [-INV_PHI, -PHI, 0],
        [PHI, 0, INV_PHI], [PHI, 0, -INV_PHI], [-PHI, 0, INV_PHI], [-PHI, 0, -INV_PHI],
      ],
      [
        [0, 16, 2, 9, 8], [0, 8, 4, 13, 12], [0, 12, 1, 17, 16],
        [1, 12, 13, 5, 10], [1, 10, 11, 3, 17], [2, 16, 17, 3, 14],
        [2, 14, 15, 6, 9], [3, 11, 7, 15, 14], [4, 8, 9, 6, 18],
        [4, 18, 19, 5, 13], [5, 19, 7, 11, 10], [6, 15, 7, 19, 18],
      ]
    ),
  };

  const SOLID_BY_KIND = {
    compass: 'icosahedron',
    ringed: 'prismPyramid',
    terra: 'dodecahedron',
    harmonic: 'crystalHex',
    cluster: 'tetrahedron',
    archive: 'hexahedron',
    proto: 'octahedron',
  };

  const LIGHT_DIR = (() => {
    const x = -0.45, y = -0.68, z = -0.58;
    const len = Math.hypot(x, y, z);
    return [x / len, y / len, z / len];
  })();

  const drawPolyhedron3D = (solid, x, y, r, rotX, rotY, rotZ, colors, alpha, opts = {}) => {
    const cx = Math.cos(rotX), sx = Math.sin(rotX);
    const cy = Math.cos(rotY), sy = Math.sin(rotY);
    const cz = Math.cos(rotZ), sz = Math.sin(rotZ);
    const fov = 3.5;

    const proj = solid.verts.map(([vx, vy, vz]) => {
      const x1 = vx * cy - vz * sy;
      const z1 = vx * sy + vz * cy;
      const y2 = vy * cx - z1 * sx;
      const z2 = vy * sx + z1 * cx;
      const x3 = x1 * cz - y2 * sz;
      const y3 = x1 * sz + y2 * cz;
      const p = fov / (fov + z2);
      return { x: x3, y: y3, z: z2, sx: x + x3 * r * p, sy: y + y3 * r * p };
    });

    const frontFaces = [];
    const backFaces = [];

    for (const f of solid.faces) {
      const a = proj[f[0]], b = proj[f[1]], c = proj[f[2]];
      const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
      const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen; ny /= nLen; nz /= nLen;

      const avgZ = f.reduce((acc, idx) => acc + proj[idx].z, 0) / f.length;
      const pts = f.map((idx) => proj[idx]);
      const dot = nx * LIGHT_DIR[0] + ny * LIGHT_DIR[1] + nz * LIGHT_DIR[2];
      const lit = clamp(dot * 0.5 + 0.5, 0, 1);
      if (nz < 0.05) {
        frontFaces.push({ pts, avgZ, lit });
      } else {
        backFaces.push({ pts, avgZ, lit });
      }
    }

    const coreRgb = hexToRgb(colors.core);
    const lightRgb = hexToRgb(colors.light);
    const edgeRgb = mixRgb(coreRgb, lightRgb, 0.45);
    const edgeW = Math.max(1.0, r * 0.042);

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 1. Subtle back facets + translucent internal wireframe (glass crystal depth)
    backFaces.sort((a, b) => b.avgZ - a.avgZ);
    for (const bf of backFaces) {
      ctx.beginPath();
      bf.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
      ctx.closePath();
      ctx.fillStyle = `rgba(${coreRgb[0]}, ${coreRgb[1]}, ${coreRgb[2]}, ${(0.07 * alpha).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(${edgeRgb[0]}, ${edgeRgb[1]}, ${edgeRgb[2]}, ${(0.24 * alpha).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.75, edgeW * 0.65);
      ctx.stroke();
    }

    // 2. Front translucent crystal facets + luminous colored wireframe edges (no black ink outline)
    frontFaces.sort((a, b) => b.avgZ - a.avgZ);
    for (const ff of frontFaces) {
      const fillRgb = mixRgb(coreRgb, lightRgb, ff.lit * 0.52);
      const fillA = (0.14 + ff.lit * 0.34) * alpha;

      ctx.beginPath();
      ff.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)));
      ctx.closePath();
      ctx.fillStyle = `rgba(${fillRgb[0]}, ${fillRgb[1]}, ${fillRgb[2]}, ${fillA.toFixed(3)})`;
      ctx.fill();

      // Soft luminous outer edge glow
      ctx.strokeStyle = `rgba(${edgeRgb[0]}, ${edgeRgb[1]}, ${edgeRgb[2]}, ${((0.20 + ff.lit * 0.22) * alpha).toFixed(3)})`;
      ctx.lineWidth = edgeW * 2.1;
      ctx.stroke();

      // Crisp luminous wireframe edge
      ctx.strokeStyle = `rgba(${lightRgb[0]}, ${lightRgb[1]}, ${lightRgb[2]}, ${((0.52 + ff.lit * 0.36) * alpha).toFixed(3)})`;
      ctx.lineWidth = edgeW;
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawPlanetBody = (n, x, y, r, alpha, now) => {
    const s = n.spec;
    const solid = SOLIDS[SOLID_BY_KIND[s.kind] || 'icosahedron'];
    const t = still.matches ? 0 : now;
    const baseSpin = n.angle * 0.8;
    const rotY = baseSpin + cam.yaw * 0.65 + t * 0.00032;
    const rotX = 0.28 + cam.pitch * 0.5 + Math.sin(t * 0.00022 + n.angle) * 0.16;
    const rotZ = -0.18 + s.tiltZ * 1.4;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Soft translucent inner atmospheric glow
    const glowR = r * (n.id === selectedId ? 2.15 : 1.75);
    const halo = ctx.createRadialGradient(x, y, r * 0.15, x, y, glowR);
    halo.addColorStop(0, `rgba(${s.atmo}, 0.26)`);
    halo.addColorStop(0.55, `rgba(${s.atmo}, 0.07)`);
    halo.addColorStop(1, `rgba(${s.atmo}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Delicate single-hairline tilted orbit ring (matches translucent crystal style)
    const hasRing = s.kind === 'ringed' || s.kind === 'archive' || s.kind === 'compass';
    const drawDelicateRing = (front) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((s.ringTilt || 0.32) + (s.kind === 'compass' ? t * 0.00014 : 0));
      const startA = front ? 0 : Math.PI;
      const endA = front ? Math.PI : Math.PI * 2;
      const rx = r * (s.kind === 'compass' ? 1.68 : 1.82);
      const ry = r * (s.kind === 'compass' ? 0.50 : 0.54);

      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, startA, endA);
      ctx.strokeStyle = `rgba(${s.ringColor || s.atmo}, ${(front ? 0.58 : 0.24) * alpha})`;
      ctx.lineWidth = Math.max(1.0, r * 0.042);
      ctx.stroke();
      ctx.restore();
    };

    if (hasRing) drawDelicateRing(false);

    // Main translucent 3D Renaissance crystal polyhedron
    const polyR = r * 1.18;
    drawPolyhedron3D(solid, x, y, polyR, rotX, rotY, rotZ, s, alpha);

    // Subtle delicate rings for harmonic / proto
    if (s.kind === 'harmonic') {
      const pulse = still.matches ? 0.5 : (0.5 + 0.5 * Math.sin(t * 0.0022));
      ctx.save();
      ctx.strokeStyle = `rgba(${s.atmo}, ${(0.34 * alpha).toFixed(3)})`;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(x, y, r * (1.42 + pulse * 0.12), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (s.kind === 'proto') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-t * 0.00038);
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = `rgba(${s.atmo}, ${(0.58 * alpha).toFixed(3)})`;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (hasRing) drawDelicateRing(true);

    // Orbiting miniature translucent 3D crystal satellites
    if (s.moons) {
      for (const m of s.moons) {
        const ma = m.phase + (still.matches ? 0 : now * m.speed);
        const mx = x + Math.cos(ma) * r * m.dist;
        const my = y + Math.sin(ma) * r * m.dist * 0.48;
        const mr = Math.max(5.5, m.r * (r / 17));
        drawPolyhedron3D(
          SOLIDS.tetrahedron,
          mx,
          my,
          mr,
          rotX + m.phase,
          -rotY * 1.4 + m.phase,
          rotZ,
          { core: m.color, light: '#fff6e4', dark: s.dark, atmo: s.atmo },
          alpha
        );
      }
    }

    // Selection astrolabe reticle
    if (n.id === selectedId) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 0.00035);
      ctx.strokeStyle = `rgba(244, 224, 174, 0.65)`;
      ctx.lineWidth = 1.1;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  };

  let lastTime = performance.now();
  const renderCosmos = (now) => {
    const dt = Math.min(48, Math.max(0, now - lastTime));
    lastTime = now;

    if (ctx && cw && ch && atlasView !== 'list') {
      // Smooth inertial camera updates
      if (!dragging) {
        cam.targetYaw += cam.velYaw;
        cam.targetPitch = clamp(cam.targetPitch + cam.velPitch, -1.15, 1.25);
        cam.velYaw *= 0.92;
        cam.velPitch *= 0.92;
        if (!still.matches && !selectedId) {
          cam.targetYaw += dt * 0.000045;
        }
      }
      const ease = still.matches ? 1 : 0.095;
      cam.yaw += (cam.targetYaw - cam.yaw) * ease;
      cam.pitch += (cam.targetPitch - cam.pitch) * ease;
      cam.zoom += (cam.targetZoom - cam.zoom) * ease;

      // Update planet orbital angles and layer visibility fades
      for (const n of nodes) {
        if (!still.matches && selectedId !== n.id) {
          n.angle += dt * n.spec.speed;
        }
        n.visible += (n.targetVisible - n.visible) * (still.matches ? 1 : 0.12);
        if (n.visible < 0.005 && n.targetVisible === 0) n.visible = 0;
      }

      const isCompact = cw < 560;
      const baseRadius = (isCompact ? Math.min(cw * 0.44, ch * 0.34) : Math.min(cw, ch) * 0.36) * cam.zoom;
      const mobileScale = isCompact ? 0.74 : 1;
      const centerX = cw * 0.5;
      const centerY = ch * 0.50;

      // If a planet is selected, compute desired pan to center it smoothly above the bottom panel
      if (selectedId) {
        const sel = nodeById.get(selectedId);
        if (sel) {
          const pt = orbitPoint(sel.spec, sel.angle);
          const raw = project3D(pt, baseRadius, centerX, centerY);
          cam.targetPanX = (centerX - raw.sx) * 0.72;
          cam.targetPanY = (centerY - ch * 0.06 - raw.sy) * 0.72;
        }
      }
      cam.panX += (cam.targetPanX - cam.panX) * ease;
      cam.panY += (cam.targetPanY - cam.panY) * ease;

      const cx = centerX + cam.panX;
      const cy = centerY + cam.panY;

      // 1. Deep space gradient + soft nebula washes
      ctx.clearRect(0, 0, cw, ch);
      const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(cw, ch) * 0.78);
      bg.addColorStop(0, '#0d1526');
      bg.addColorStop(0.45, '#080c15');
      bg.addColorStop(1, '#05070c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cw, ch);

      // Nebula drifts
      const neb1X = cx - Math.sin(cam.yaw) * 140 - cw * 0.16;
      const neb1Y = cy - ch * 0.14;
      const neb1 = ctx.createRadialGradient(neb1X, neb1Y, 0, neb1X, neb1Y, cw * 0.44);
      neb1.addColorStop(0, 'rgba(72, 114, 194, 0.13)');
      neb1.addColorStop(0.55, 'rgba(38, 62, 128, 0.05)');
      neb1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = neb1;
      ctx.fillRect(0, 0, cw, ch);

      const neb2X = cx + Math.cos(cam.yaw) * 150 + cw * 0.18;
      const neb2Y = cy + ch * 0.16;
      const neb2 = ctx.createRadialGradient(neb2X, neb2Y, 0, neb2X, neb2Y, cw * 0.38);
      neb2.addColorStop(0, 'rgba(218, 166, 98, 0.09)');
      neb2.addColorStop(0.5, 'rgba(148, 86, 62, 0.035)');
      neb2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = neb2;
      ctx.fillRect(0, 0, cw, ch);

      // 2. Parallax background starfield
      for (let i = 0; i < bgStars.length; i++) {
        const s = bgStars[i];
        let sx = ((s.x * cw - cam.yaw * 120 * s.depth) % cw + cw) % cw;
        let sy = ((s.y * ch - cam.pitch * 90 * s.depth) % ch + ch) % ch;
        const tw = still.matches ? 1 : (0.74 + 0.26 * Math.sin(now * s.tw + s.ph));
        ctx.fillStyle = `rgba(${s.rgb}, ${(s.a * tw).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Astronomical ecliptic reference ring
      ctx.save();
      ctx.strokeStyle = 'rgba(240, 238, 230, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const ecR = 1.06;
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        const p = project3D({ x: Math.cos(a) * ecR, y: 0, z: Math.sin(a) * ecR }, baseRadius, cx, cy);
        if (i === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      ctx.stroke();
      ctx.restore();

      // 4. Orbit ellipses + luminous motion trails
      for (const n of nodes) {
        if (n.visible <= 0.01) continue;
        const dim = selectedId && selectedId !== n.id ? 0.24 : 1;
        const alpha = n.visible * dim;

        ctx.save();
        if (n.spec.dashed) ctx.setLineDash([4, 6]);
        ctx.strokeStyle = `rgba(${n.spec.atmo}, ${(0.18 * alpha).toFixed(3)})`;
        ctx.lineWidth = n.id === selectedId || n.id === hoveredId ? 1.5 : 1;
        ctx.beginPath();
        const segs = 84;
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const p = project3D(orbitPoint(n.spec, a), baseRadius, cx, cy);
          if (i === 0) ctx.moveTo(p.sx, p.sy);
          else ctx.lineTo(p.sx, p.sy);
        }
        ctx.stroke();
        ctx.restore();

        // Motion trail behind planet
        const trailSteps = 18;
        const trailArc = 0.65;
        for (let t = 0; t < trailSteps; t++) {
          const f0 = t / trailSteps;
          const f1 = (t + 1) / trailSteps;
          const p0 = project3D(orbitPoint(n.spec, n.angle - f0 * trailArc), baseRadius, cx, cy);
          const p1 = project3D(orbitPoint(n.spec, n.angle - f1 * trailArc), baseRadius, cx, cy);
          ctx.strokeStyle = `rgba(${n.spec.atmo}, ${((1 - f0) * 0.46 * alpha).toFixed(3)})`;
          ctx.lineWidth = (1 - f0) * 2.4 + 0.5;
          ctx.beginPath();
          ctx.moveTo(p0.sx, p0.sy);
          ctx.lineTo(p1.sx, p1.sy);
          ctx.stroke();
        }
      }

      // 5. Project all bodies + central star, then depth-sort
      const drawList = [];
      const starPos = project3D({ x: 0, y: 0, z: 0 }, baseRadius, cx, cy);
      drawList.push({ type: 'star', z: starPos.z, sx: starPos.sx, sy: starPos.sy, persp: starPos.persp });

      for (const n of nodes) {
        if (n.visible <= 0.01) continue;
        const pt = orbitPoint(n.spec, n.angle);
        const proj = project3D(pt, baseRadius, cx, cy);
        n.sx = proj.sx;
        n.sy = proj.sy;
        n.z = proj.z;
        n.pr = n.spec.radius * mobileScale * proj.persp * Math.max(0.76, Math.min(1.38, cam.zoom * 0.92)) * (0.4 + 0.6 * n.visible);
        drawList.push({ type: 'planet', z: proj.z, node: n });
      }

      drawList.sort((a, b) => b.z - a.z);

      for (const item of drawList) {
        if (item.type === 'star') {
          const sr = 23 * item.persp * Math.max(0.75, Math.min(1.25, cam.zoom));
          const starDim = selectedId ? 0.55 : 1;
          const st = still.matches ? 0 : now;
          ctx.save();
          ctx.globalAlpha = starDim;

          // Warm Renaissance golden corona
          const corona = ctx.createRadialGradient(item.sx, item.sy, sr * 0.35, item.sx, item.sy, sr * 3.6);
          corona.addColorStop(0, 'rgba(255, 236, 178, 0.52)');
          corona.addColorStop(0.45, 'rgba(222, 182, 108, 0.16)');
          corona.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = corona;
          ctx.beginPath();
          ctx.arc(item.sx, item.sy, sr * 3.6, 0, Math.PI * 2);
          ctx.fill();

          // Interlocking Renaissance gilded armillary meridian rings (back)
          const drawStarRing = (rot, tiltY, front) => {
            ctx.save();
            ctx.translate(item.sx, item.sy);
            ctx.rotate(rot);
            const a0 = front ? 0 : Math.PI;
            const a1 = front ? Math.PI : Math.PI * 2;
            ctx.beginPath();
            ctx.ellipse(0, 0, sr * 1.65, sr * tiltY, 0, a0, a1);
            ctx.strokeStyle = `rgba(242, 214, 152, ${front ? 0.72 : 0.28})`;
            ctx.lineWidth = Math.max(1.3, sr * 0.065);
            ctx.stroke();
            ctx.restore();
          };
          drawStarRing(0.42 + st * 0.00018, 0.44, false);
          drawStarRing(-0.78 - st * 0.00014, 0.58, false);

          // Central rotating 3D golden octahedron (Renaissance sun-jewel)
          drawPolyhedron3D(
            SOLIDS.octahedron,
            item.sx,
            item.sy,
            sr * 1.05,
            0.55 + cam.pitch * 0.4 + st * 0.00028,
            cam.yaw * 0.5 + st * 0.00042,
            0.2,
            { core: '#eac264', light: '#fff6d4', dark: '#6e4914', atmo: '240, 210, 138' },
            starDim
          );

          // Front halves of armillary rings
          drawStarRing(0.42 + st * 0.00018, 0.44, true);
          drawStarRing(-0.78 - st * 0.00014, 0.58, true);
          ctx.restore();
        } else {
          const n = item.node;
          const dim = selectedId && selectedId !== n.id ? 0.28 : 1;
          drawPlanetBody(n, n.sx, n.sy, n.pr, n.visible * dim, now);
        }
      }

      // 6. Position accessible DOM tags cleanly with simple overlap avoidance
      const placed = [];
      for (const n of nodes) {
        if (n.visible <= 0.05 || n.el.hidden) continue;
        const dim = selectedId && selectedId !== n.id ? 0.34 : 1;
        n.el.style.opacity = (n.visible * dim).toFixed(3);
        const hitSize = Math.max(46, Math.round(n.pr * 2.4));
        if (n.hitEl) {
          n.hitEl.style.width = `${hitSize}px`;
          n.hitEl.style.height = `${hitSize}px`;
        }
        let tx = n.sx;
        let ty = n.sy;
        let tagOffsetY = n.pr + 18;
        for (const p of placed) {
          if (Math.abs(tx - p.x) < 126 && Math.abs((ty + tagOffsetY) - p.y) < 30) {
            tagOffsetY = -(n.pr + 24);
          }
        }
        placed.push({ x: tx, y: ty + tagOffsetY });
        n.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
        if (n.tagEl) {
          const halfTag = Math.min(82, cw * 0.24);
          const shiftX = clamp(tx, halfTag + 8, cw - halfTag - 8) - tx;
          n.tagEl.style.transform = `translate3d(calc(-50% + ${shiftX.toFixed(1)}px), ${tagOffsetY.toFixed(1)}px, 0)`;
        }
      }
    }

    if (!document.hidden) {
      requestAnimationFrame(renderCosmos);
    }
  };

  requestAnimationFrame(renderCosmos);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      lastTime = performance.now();
      requestAnimationFrame(renderCosmos);
    }
  });
})();
