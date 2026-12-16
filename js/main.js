/* ==========================================================================
   MAIN INTERACTIONS CONTROLLER
   - URL ?lang=en / ?lang=es detection + history.replaceState + localStorage
   - Fluid interactive ASCII Hero background
   - Real-time Buenos Aires, Argentina clock (America/Argentina/Buenos_Aires)
   - Sticky right-edge section stepper (01-04) + navbar active highlight
   - Strict Senior Curation Work Tabs:
     ALL -> 01 BRANDING (Top 6) -> 02 UI & WEB (Top 4) -> 03 CAMPAIGNS (Top 10)
   - UX/UI project blocks + rich modal with Challenge, Impact, Screens & Tools
   - Smart Monstro tonal check + One-click email copy + mobile drawer
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_LANG_KEY = 'nnp_portfolio_lang';

  function resolveInitialLang() {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlLang = (params.get('lang') || '').toLowerCase();
      if (urlLang === 'en' || urlLang === 'es') {
        return urlLang;
      }
    } catch (_err) {
      // Ignore URLSearchParams errors on restricted contexts
    }

    const saved = (localStorage.getItem(STORAGE_LANG_KEY) || '').toLowerCase();
    if ((saved === 'en' || saved === 'es') && window.TRANSLATIONS && window.TRANSLATIONS[saved]) {
      return saved;
    }
    return 'es';
  }

  let currentLang = resolveInitialLang();
  if (!window.TRANSLATIONS || !window.TRANSLATIONS[currentLang]) {
    currentLang = 'es';
  }

  function getDictValue(dict, path) {
    return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : null), dict);
  }

  function getFeaturedList(list) {
    if (!Array.isArray(list)) return [];
    const featured = list.filter((item) => item.featured);
    return featured.length ? featured : list;
  }

  let updateSocialCarouselUI = null;

  // =========================================================================
  // 1. LANGUAGE SWITCHING (ES / EN) + URL QUERY SYNC
  // =========================================================================
  function syncUrlLanguageParam(lang) {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', lang);
      window.history.replaceState({}, '', url.toString());
    } catch (_err) {
      // Safe no-op on file:// or opaque origins
    }
  }

  function hydrateI18nInRoot(root, dict) {
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      const value = getDictValue(dict, key);
      if (typeof value === 'string') {
        el.textContent = value;
      }
    });
  }

  function applyLanguage(lang, options) {
    const opts = options || {};
    const dict = window.TRANSLATIONS && window.TRANSLATIONS[lang];
    if (!dict) return;

    currentLang = lang;
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
    } catch (_err) {
      // Ignore storage quota / privacy mode errors
    }

    if (opts.syncUrl) {
      syncUrlLanguageParam(lang);
    }

    document.documentElement.lang = lang;
    document.title = dict.pageTitle;
    hydrateI18nInRoot(document, dict);

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      const isMatch = btn.getAttribute('data-lang') === lang;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-pressed', String(isMatch));
    });
  }

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lang = btn.getAttribute('data-lang');
      if (lang && lang !== currentLang) {
        applyLanguage(lang, { syncUrl: true });
      }
    });
  });

  // =========================================================================
  // 2. FLUID INTERACTIVE ASCII BACKGROUND (HERO)
  // =========================================================================
  const asciiCanvas = document.getElementById('ascii-bg');
  const heroSection = document.getElementById('home');
  if (asciiCanvas && heroSection && window.FluidAsciiBackground) {
    new window.FluidAsciiBackground(asciiCanvas, heroSection);
  }

  // =========================================================================
  // 3. REAL-TIME BUENOS AIRES, ARGENTINA CLOCK
  // =========================================================================
  const baClockEl = document.getElementById('ba-clock');
  if (baClockEl) {
    const baFormatter = new Intl.DateTimeFormat('es-AR', {
      timeZone: 'America/Argentina/Buenos_Aires',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });

    function updateClock() {
      const timeStr = baFormatter.format(new Date());
      baClockEl.textContent = `LIVE · BA, AR · ${timeStr}`;
    }

    updateClock();
    setInterval(updateClock, 1000);
  }

  // =========================================================================
  // 4. FLOATING NAVBAR + STICKY SECTION STEPPER (01-04) TRACKING
  // =========================================================================
  const navbarWrap = document.getElementById('navbar');
  const navLinks = document.querySelectorAll('.nav-link[data-section]');
  const stepperEl = document.getElementById('section-stepper');
  const stepperItems = document.querySelectorAll('.stepper-item');
  const footerEl = document.getElementById('contact');

  const sectionIds = ['home', 'about', 'work', 'experience'];
  const sections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);

  function setActiveSection(activeId) {
    navLinks.forEach((link) => {
      link.classList.toggle('is-active', link.getAttribute('data-section') === activeId);
    });

    stepperItems.forEach((item) => {
      const isActive = item.getAttribute('data-section') === activeId;
      item.classList.toggle('is-active', isActive);
      if (isActive) {
        item.setAttribute('aria-current', 'true');
      } else {
        item.removeAttribute('aria-current');
      }
    });
  }

  function updateScrollState() {
    if (navbarWrap) {
      navbarWrap.classList.toggle('is-scrolled', window.scrollY > 36);
    }

    const probeY = window.innerHeight * 0.42;
    let activeId = sectionIds[0];

    for (let i = 0; i < sections.length; i++) {
      const rect = sections[i].getBoundingClientRect();
      if (rect.top <= probeY) {
        activeId = sections[i].id;
      }
    }
    setActiveSection(activeId);

    if (stepperEl && footerEl) {
      const fRect = footerEl.getBoundingClientRect();
      const sRect = stepperEl.getBoundingClientRect();
      const stepperMid = sRect.top + sRect.height * 0.5;
      stepperEl.classList.toggle('is-on-dark', stepperMid >= fRect.top);
    }
  }

  window.addEventListener('scroll', updateScrollState, { passive: true });
  window.addEventListener('resize', updateScrollState, { passive: true });
  updateScrollState();

  // =========================================================================
  // 5. WORK FILTER TABS (ALL -> 01 BRANDING | 02 UI & WEB | 03 CAMPAIGNS)
  // =========================================================================
  const tabBtns = document.querySelectorAll('[role="tab"][data-tab]');
  const workPanels = {
    branding: document.getElementById('panel-branding'),
    uxui: document.getElementById('panel-uxui'),
    social: document.getElementById('panel-social')
  };

  function activateWorkTab(target) {
    const showAll = target === 'all';
    if (!showAll && !workPanels[target]) return;

    tabBtns.forEach((b) => {
      const active = b.getAttribute('data-tab') === target;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });

    Object.keys(workPanels).forEach((key) => {
      const panel = workPanels[key];
      if (!panel) return;
      const show = showAll || key === target;
      panel.hidden = !show;
      panel.classList.toggle('is-active', show);
    });

    requestAnimationFrame(() => {
      updateScrollState();
      if ((showAll || target === 'social') && typeof updateSocialCarouselUI === 'function') {
        updateSocialCarouselUI();
      }
    });
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => activateWorkTab(btn.getAttribute('data-tab')));
  });

  // =========================================================================
  // 6. 01 · BRAND IDENTITY & SYSTEMS (Top 6 Curated Logos)
  // =========================================================================
  const brandingGrid = document.getElementById('branding-grid');
  const brandingCountBadge = document.getElementById('branding-count-badge');
  const featuredLogos = getFeaturedList((window.PORTFOLIO_ASSETS && window.PORTFOLIO_ASSETS.brandingLogos) || []);

  function checkLightLogoSource(imgEl) {
    if (window.location.protocol === 'file:') return;
    try {
      const size = 48;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      ctx.drawImage(imgEl, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;
      let lumSum = 0;
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] > 80) {
          lumSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          count++;
        }
      }
      if (count > 0 && lumSum / count > 195) {
        imgEl.classList.add('is-light-source');
      }
    } catch (_err) {
      // Safe fallback
    }
  }

  if (brandingGrid && featuredLogos.length) {
    const frag = document.createDocumentFragment();
    featuredLogos.forEach((logo, idx) => {
      const cell = document.createElement('div');
      cell.className = 'brand-cell';

      const top = document.createElement('div');
      top.className = 'brand-cell-top';
      top.innerHTML = `<span>${String(idx + 1).padStart(2, '0')}</span><span class="brand-cell-name">${logo.name}</span>`;

      const box = document.createElement('div');
      box.className = 'brand-logo-box';

      const img = document.createElement('img');
      img.src = logo.src;
      img.alt = `${logo.name} logo`;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.draggable = false;
      img.style.setProperty('--logo-scale', String(logo.scale || 1));

      if (logo.mode === 'monstro') {
        img.className = 'brand-logo-img brand-logo-img--monstro';
        img.addEventListener('load', () => checkLightLogoSource(img));
      } else if (logo.mode === 'tonal') {
        img.className = 'brand-logo-img brand-logo-img--tonal';
      } else {
        img.className = 'brand-logo-img brand-logo-img--ink';
      }

      box.appendChild(img);
      cell.appendChild(top);
      cell.appendChild(box);
      frag.appendChild(cell);
    });
    brandingGrid.appendChild(frag);

    if (brandingCountBadge) {
      brandingCountBadge.textContent = `${String(featuredLogos.length).padStart(2, '0')} IDENTITIES`;
    }
  }

  // =========================================================================
  // 7. 02 · UI & WEB DESIGN (Top 4 Curated Product Cases + Case Modal)
  // =========================================================================
  const uxListEl = document.getElementById('uxui-projects-list');
  const uxCountBadge = document.getElementById('uxui-count-badge');
  const featuredUxProjects = getFeaturedList((window.PORTFOLIO_ASSETS && window.PORTFOLIO_ASSETS.uxuiProjects) || []);

  const modal = document.getElementById('project-modal');
  const modalClose = document.getElementById('modal-close');
  const modalPreviewImg = document.getElementById('modal-preview-img');
  const modalThumbs = document.getElementById('modal-thumbs');
  const modalEyebrow = document.getElementById('modal-eyebrow');
  const modalTitle = document.getElementById('modal-title');
  const modalLiveLink = document.getElementById('modal-live-link');
  const modalBody = document.getElementById('modal-body');
  const modalCaseGrid = document.getElementById('modal-case-grid');
  const modalChallenge = document.getElementById('modal-challenge');
  const modalImpact = document.getElementById('modal-impact');
  const modalTools = document.getElementById('modal-tools');
  const modalTags = document.getElementById('modal-tags');

  function openUxProjectModal(project, initialImgIdx) {
    const tData = getDictValue(window.TRANSLATIONS[currentLang], `work.ux.${project.key}`);
    if (!tData || !modal) return;

    modalEyebrow.textContent = `${tData.role} · ${project.year}`;
    modalTitle.textContent = tData.title;
    modalBody.textContent = tData.full;

    const challengeText = project.context && (project.context[currentLang] || project.context.en || '');
    const impactText = project.impact && (project.impact[currentLang] || project.impact.en || '');
    if (modalCaseGrid && modalChallenge && modalImpact) {
      if (challengeText || impactText) {
        modalChallenge.textContent = challengeText;
        modalImpact.textContent = impactText;
        modalCaseGrid.hidden = false;
      } else {
        modalCaseGrid.hidden = true;
      }
    }

    if (modalLiveLink) {
      if (project.url) {
        modalLiveLink.href = project.url;
        modalLiveLink.hidden = false;
      } else {
        modalLiveLink.removeAttribute('href');
        modalLiveLink.hidden = true;
      }
    }

    modalTools.innerHTML = '';
    project.tools.forEach((tool) => {
      const li = document.createElement('li');
      li.textContent = tool;
      modalTools.appendChild(li);
    });

    modalTags.innerHTML = '';
    tData.deliverables.forEach((item) => {
      const li = document.createElement('li');
      li.textContent = item;
      modalTags.appendChild(li);
    });

    const startIdx = Math.max(0, Math.min(project.images.length - 1, initialImgIdx || 0));
    function setPreview(idx) {
      const pic = project.images[idx];
      modalPreviewImg.src = pic.src;
      modalPreviewImg.alt = pic.alt;
      modalThumbs.querySelectorAll('.modal-thumb-btn').forEach((btn, bIdx) => {
        btn.classList.toggle('is-active', bIdx === idx);
      });
    }

    modalThumbs.innerHTML = '';
    if (project.images.length > 1) {
      project.images.forEach((pic, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'modal-thumb-btn';
        btn.setAttribute('aria-label', pic.alt);
        const tImg = document.createElement('img');
        tImg.src = pic.src;
        tImg.alt = '';
        btn.appendChild(tImg);
        btn.addEventListener('click', () => setPreview(idx));
        modalThumbs.appendChild(btn);
      });
    }
    setPreview(startIdx);

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeProjectModal() {
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = '';
  }

  if (uxListEl && featuredUxProjects.length) {
    const frag = document.createDocumentFragment();
    featuredUxProjects.forEach((project, idx) => {
      const block = document.createElement('article');
      block.className = 'ux-project-block';

      const head = document.createElement('div');
      head.className = 'ux-project-head';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'ux-project-title-wrap';
      titleWrap.innerHTML = `
        <div class="ux-project-meta-top">
          <span class="ux-project-num">${String(idx + 1).padStart(2, '0')}</span>
          <span data-i18n="work.ux.${project.key}.role"></span>
          <span>· ${project.year}</span>
        </div>
        <h3 class="ux-project-title" data-i18n="work.ux.${project.key}.title"></h3>
        <p class="ux-project-short" data-i18n="work.ux.${project.key}.short"></p>
      `;

      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'ux-project-actions';

      if (project.url) {
        const liveLink = document.createElement('a');
        liveLink.href = project.url;
        liveLink.target = '_blank';
        liveLink.rel = 'noopener noreferrer';
        liveLink.className = 'ux-project-live-btn';
        liveLink.setAttribute('data-i18n', 'work.visitSiteHint');
        actionsWrap.appendChild(liveLink);
      }

      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'ux-project-open-btn';
      openBtn.setAttribute('data-i18n', 'work.viewDetailsHint');
      openBtn.addEventListener('click', () => openUxProjectModal(project, 0));
      actionsWrap.appendChild(openBtn);

      head.appendChild(titleWrap);
      head.appendChild(actionsWrap);

      const grid = document.createElement('div');
      const countClass =
        project.images.length === 1
          ? 'ux-screens-grid--1'
          : project.images.length === 2
            ? 'ux-screens-grid--2'
            : 'ux-screens-grid--3';
      grid.className = `ux-screens-grid ${countClass}`;

      project.images.forEach((pic, imgIdx) => {
        const card = document.createElement('div');
        card.className = 'ux-screen-card';
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `${pic.alt} · Ver caso`);

        const img = document.createElement('img');
        img.src = pic.src;
        img.alt = pic.alt;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.draggable = false;

        const badge = document.createElement('span');
        badge.className = 'ux-screen-badge';
        badge.setAttribute('data-i18n', 'work.viewDetailsHint');

        card.appendChild(img);
        card.appendChild(badge);

        const trigger = () => openUxProjectModal(project, imgIdx);
        card.addEventListener('click', trigger);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            trigger();
          }
        });

        grid.appendChild(card);
      });

      block.appendChild(head);
      block.appendChild(grid);
      frag.appendChild(block);
    });

    uxListEl.appendChild(frag);
    if (uxCountBadge) {
      uxCountBadge.textContent = `${String(featuredUxProjects.length).padStart(2, '0')} CASES`;
    }
  }

  if (modalClose) modalClose.addEventListener('click', closeProjectModal);
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeProjectModal();
    });
  }

  // =========================================================================
  // 8. 03 · CAMPAIGNS & VISUAL DESIGN (Top 10 Curated Carousel + Lightbox)
  // =========================================================================
  const socialTrack = document.getElementById('social-track');
  const socialPrev = document.getElementById('social-prev');
  const socialNext = document.getElementById('social-next');
  const socialCounter = document.getElementById('social-counter');
  const featuredSocialItems = getFeaturedList((window.PORTFOLIO_ASSETS && window.PORTFOLIO_ASSETS.socialMedia) || []);

  const lightbox = document.getElementById('image-lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const lightboxClose = document.getElementById('lightbox-close');
  const lightboxPrev = document.getElementById('lightbox-prev');
  const lightboxNext = document.getElementById('lightbox-next');
  let lightboxIndex = 0;

  function openLightbox(idx) {
    if (!lightbox || !featuredSocialItems.length) return;
    lightboxIndex = (idx + featuredSocialItems.length) % featuredSocialItems.length;
    const item = featuredSocialItems[lightboxIndex];
    lightboxImg.src = item.src;
    lightboxImg.alt = item.title;
    lightboxCaption.textContent = `${String(lightboxIndex + 1).padStart(2, '0')} / ${String(featuredSocialItems.length).padStart(2, '0')} · ${item.title}`;
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
  }

  if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
  if (lightboxPrev) lightboxPrev.addEventListener('click', () => openLightbox(lightboxIndex - 1));
  if (lightboxNext) lightboxNext.addEventListener('click', () => openLightbox(lightboxIndex + 1));
  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }

  if (socialTrack && featuredSocialItems.length) {
    const frag = document.createDocumentFragment();
    featuredSocialItems.forEach((item, idx) => {
      const slide = document.createElement('div');
      slide.className = 'social-slide';
      slide.dataset.index = String(idx);

      const img = document.createElement('img');
      img.src = item.src;
      img.alt = item.title;
      if (item.w) img.width = item.w;
      if (item.h) img.height = item.h;
      img.loading = idx < 5 ? 'eager' : 'lazy';
      img.decoding = 'async';
      img.draggable = false;

      const zoomBtn = document.createElement('button');
      zoomBtn.type = 'button';
      zoomBtn.className = 'social-slide-zoom';
      zoomBtn.setAttribute('aria-label', `Ver ${item.title}`);
      zoomBtn.textContent = '↗';
      zoomBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openLightbox(idx);
      });

      slide.appendChild(img);
      slide.appendChild(zoomBtn);
      frag.appendChild(slide);
    });
    socialTrack.appendChild(frag);

    updateSocialCarouselUI = function () {
      const maxScroll = Math.max(0, socialTrack.scrollWidth - socialTrack.clientWidth);
      if (socialPrev) socialPrev.disabled = socialTrack.scrollLeft <= 6;
      if (socialNext) socialNext.disabled = socialTrack.scrollLeft >= maxScroll - 6;

      if (socialCounter) {
        const slides = socialTrack.children;
        const leftEdge = socialTrack.scrollLeft + 48;
        let currentIdx = 1;
        for (let i = 0; i < slides.length; i++) {
          if (slides[i].offsetLeft <= leftEdge) {
            currentIdx = i + 1;
          } else {
            break;
          }
        }
        socialCounter.textContent = `${String(currentIdx).padStart(2, '0')} / ${String(featuredSocialItems.length).padStart(2, '0')}`;
      }
    };

    function scrollByStep(direction) {
      const step = Math.max(280, Math.round(socialTrack.clientWidth * 0.68));
      socialTrack.scrollBy({ left: direction * step, behavior: 'smooth' });
    }

    if (socialPrev) socialPrev.addEventListener('click', () => scrollByStep(-1));
    if (socialNext) socialNext.addEventListener('click', () => scrollByStep(1));

    let isPointerDown = false;
    let startX = 0;
    let startScrollLeft = 0;
    let draggedDistance = 0;
    let lastX = 0;
    let velocity = 0;
    let momentumRaf = null;

    function stopMomentum() {
      if (momentumRaf) {
        cancelAnimationFrame(momentumRaf);
        momentumRaf = null;
      }
    }

    socialTrack.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      if (e.target.closest('.social-slide-zoom')) return;

      stopMomentum();
      isPointerDown = true;
      draggedDistance = 0;
      startX = e.clientX;
      lastX = e.clientX;
      startScrollLeft = socialTrack.scrollLeft;
      velocity = 0;
      socialTrack.classList.add('is-dragging');
      socialTrack.setPointerCapture(e.pointerId);
    });

    socialTrack.addEventListener('pointermove', (e) => {
      if (!isPointerDown) return;
      const dx = e.clientX - startX;
      draggedDistance = Math.max(draggedDistance, Math.abs(dx));
      velocity = e.clientX - lastX;
      lastX = e.clientX;
      socialTrack.scrollLeft = startScrollLeft - dx;
    });

    function endDrag(e) {
      if (!isPointerDown) return;
      isPointerDown = false;
      socialTrack.classList.remove('is-dragging');
      if (e && socialTrack.hasPointerCapture(e.pointerId)) {
        socialTrack.releasePointerCapture(e.pointerId);
      }

      if (draggedDistance < 8 && e) {
        const slide = e.target.closest('.social-slide');
        if (slide && slide.dataset.index !== undefined) {
          openLightbox(Number(slide.dataset.index));
          return;
        }
      }

      let v = velocity * 1.15;
      function glide() {
        if (Math.abs(v) < 0.4) return;
        socialTrack.scrollLeft -= v;
        v *= 0.92;
        momentumRaf = requestAnimationFrame(glide);
      }
      if (Math.abs(v) > 1.2) {
        momentumRaf = requestAnimationFrame(glide);
      }
    }

    socialTrack.addEventListener('pointerup', endDrag);
    socialTrack.addEventListener('pointercancel', endDrag);

    socialTrack.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        scrollByStep(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        scrollByStep(-1);
      }
    });

    socialTrack.addEventListener('scroll', updateSocialCarouselUI, { passive: true });
    window.addEventListener('resize', updateSocialCarouselUI, { passive: true });
    updateSocialCarouselUI();
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (modal && !modal.hidden) closeProjectModal();
      if (lightbox && !lightbox.hidden) closeLightbox();
    } else if (lightbox && !lightbox.hidden) {
      if (e.key === 'ArrowLeft') openLightbox(lightboxIndex - 1);
      if (e.key === 'ArrowRight') openLightbox(lightboxIndex + 1);
    }
  });

  // =========================================================================
  // 9. MOBILE MENU DRAWER
  // =========================================================================
  const mobileToggle = document.getElementById('mobile-menu-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');

  function setMobileMenu(open) {
    if (!mobileToggle || !mobileDrawer) return;
    mobileToggle.setAttribute('aria-expanded', String(open));
    mobileDrawer.hidden = !open;
  }

  if (mobileToggle && mobileDrawer) {
    mobileToggle.addEventListener('click', () => {
      const isOpen = mobileToggle.getAttribute('aria-expanded') === 'true';
      setMobileMenu(!isOpen);
    });

    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMobileMenu(false));
    });

    document.addEventListener('click', (e) => {
      if (
        !mobileDrawer.hidden &&
        !mobileDrawer.contains(e.target) &&
        !mobileToggle.contains(e.target)
      ) {
        setMobileMenu(false);
      }
    });
  }

  // =========================================================================
  // 10. COPY EMAIL TO CLIPBOARD + TOAST (niebas.n@gmail.com)
  // =========================================================================
  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 2600);
  }

  async function copyEmail(email) {
    try {
      await navigator.clipboard.writeText(email);
    } catch (_err) {
      const temp = document.createElement('textarea');
      temp.value = email;
      temp.setAttribute('readonly', '');
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }

    const msg = getDictValue(window.TRANSLATIONS[currentLang], 'toast.copied') || `Copied: ${email}`;
    showToast(msg);
  }

  [document.getElementById('copy-email-btn'), document.getElementById('footer-copy-btn')]
    .filter(Boolean)
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        const email = btn.getAttribute('data-email') || 'niebas.n@gmail.com';
        copyEmail(email);
      });
    });

  // =========================================================================
  // 11. SCROLL REVEAL & DYNAMIC YEAR
  // =========================================================================
  const yearEl = document.getElementById('year-now');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-inview');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-inview'));
  }

  // Initialize language on load (URL ?lang=en/es > localStorage > 'es')
  applyLanguage(currentLang, { syncUrl: false });
})();
