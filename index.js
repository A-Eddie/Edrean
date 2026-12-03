  // ── Time-based welcome ──
  const timeGreeting = document.getElementById('timeGreeting');
  const hour = new Date().getHours();
  const greeting = hour >= 5 && hour < 12
    ? 'Good morning.'
    : hour >= 12 && hour < 18
      ? 'Good afternoon.'
      : hour >= 18 && hour < 22
        ? 'Good evening.'
        : 'Good night.';

  const isFestiveActive = document.documentElement.dataset.festive !== 'off';
  if (timeGreeting) {
    timeGreeting.textContent = isFestiveActive
      ? `${greeting.replace(/\.$/, '')} · Season's Greetings.`
      : greeting;
  }

  // ── Color theme toggle ──
  const themeToggle = document.getElementById('themeToggle');
  const savedTheme = localStorage.getItem('theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

  function setTheme(theme, persist = true) {
    const isDark = theme === 'dark';
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';

    if (themeToggle) {
      themeToggle.setAttribute('aria-pressed', String(isDark));
      themeToggle.setAttribute('aria-label', isDark ? 'Disable dark mode' : 'Enable dark mode');
      themeToggle.title = isDark ? 'Switch to light mode' : 'Switch to dark mode';
    }

    if (persist) localStorage.setItem('theme', isDark ? 'dark' : 'light');
  }

  setTheme(savedTheme || (prefersDark ? 'dark' : 'light'), false);

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      setTheme(nextTheme);
    });
  }

  // ── Hamburger menu toggle ──
  const hamburger = document.getElementById('hamburger');
  const mobileMenu = document.getElementById('mobileMenu');

  function setMobileMenuOpen(open) {
    if (!hamburger || !mobileMenu) return;
    mobileMenu.classList.toggle('open', open);
    mobileMenu.hidden = !open;
    hamburger.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('menu-open', open);
  }

  if (hamburger && mobileMenu) {
    hamburger.addEventListener('click', () => {
      setMobileMenuOpen(!mobileMenu.classList.contains('open'));
    });

    document.querySelectorAll('.mm-link').forEach(link => {
      link.addEventListener('click', () => setMobileMenuOpen(false));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && mobileMenu.classList.contains('open')) {
        setMobileMenuOpen(false);
        hamburger.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 900 && mobileMenu.classList.contains('open')) {
        setMobileMenuOpen(false);
      }
    });
  }

  // ── Scroll reveal animation ──
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry, index) => {
      if (entry.isIntersecting) {
        const delay = entry.target.closest('.skills-grid')
          ? Array.from(entry.target.parentElement.children).indexOf(entry.target) * 60 
          : 0;
        setTimeout(() => entry.target.classList.add('visible'), delay);
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

  // ── Contact form validation and submission ──
  const CONTACT_FIELDS = ['fname', 'femail', 'fsubject', 'fmessage'];

  function showFormError(message) {
    const errorEl = document.getElementById('formError');
    const successEl = document.getElementById('formSuccess');
    if (successEl) successEl.style.display = 'none';
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.style.display = 'block';
    }
  }

  function clearFormFeedback() {
    const errorEl = document.getElementById('formError');
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.style.display = 'none';
    }
  }

  CONTACT_FIELDS.forEach(id => {
    const field = document.getElementById(id);
    field?.addEventListener('input', () => {
      if (field.classList.contains('error')) {
        field.classList.remove('error');
        field.removeAttribute('aria-invalid');
      }
    });
  });

  async function handleSubmit(event) {
    event?.preventDefault?.();

    const fname = document.getElementById('fname');
    const femail = document.getElementById('femail');
    const fsubject = document.getElementById('fsubject');
    const fmessage = document.getElementById('fmessage');
    const submitBtn = document.querySelector('.form-submit');
    const successMsg = document.getElementById('formSuccess');

    clearFormFeedback();
    if (successMsg) successMsg.style.display = 'none';

    // Reset error states
    [fname, femail, fsubject, fmessage].forEach(field => {
      field?.classList.remove('error');
      field?.removeAttribute('aria-invalid');
    });

    // Validate fields (matching server constraints)
    const nameValue = fname?.value.trim() || '';
    const emailValue = femail?.value.trim() || '';
    const subjectValue = fsubject?.value.trim() || '';
    const messageValue = fmessage?.value.trim() || '';

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const errors = [];

    if (!nameValue) errors.push({ field: fname, msg: 'Name is required.' });
    else if (nameValue.length < 2) errors.push({ field: fname, msg: 'Name must be at least 2 characters.' });

    if (!emailValue) errors.push({ field: femail, msg: 'Email is required.' });
    else if (!emailRegex.test(emailValue)) errors.push({ field: femail, msg: 'Please provide a valid email address.' });

    if (!subjectValue) errors.push({ field: fsubject, msg: 'Subject is required.' });
    else if (subjectValue.length < 3) errors.push({ field: fsubject, msg: 'Subject must be at least 3 characters.' });

    if (!messageValue) errors.push({ field: fmessage, msg: 'Message is required.' });
    else if (messageValue.length < 10) errors.push({ field: fmessage, msg: 'Message must be at least 10 characters.' });

    if (errors.length > 0) {
      errors.forEach(({ field }) => {
        field?.classList.add('error');
        field?.setAttribute('aria-invalid', 'true');
      });
      showFormError(errors.map(e => e.msg).join(' '));
      errors[0].field?.focus();
      return false;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending...';
    }

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: nameValue,
          email: emailValue,
          subject: subjectValue,
          message: messageValue,
        }),
      });

      const rawText = await response.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }

      if (response.ok && data.success) {
        if (successMsg) {
          successMsg.textContent =
            data.message || "Message sent successfully! I'll get back to you within 24 hours.";
          successMsg.style.display = 'block';
        }
        if (submitBtn) {
          submitBtn.style.display = 'none';
        }

        document.getElementById('contactForm')?.reset();

        setTimeout(() => {
          if (successMsg) {
            successMsg.style.display = 'none';
          }
          if (submitBtn) {
            submitBtn.style.display = '';
            submitBtn.disabled = false;
            submitBtn.textContent = 'Send Message →';
          }
        }, 5000);
      } else {
        if (data.errors && Array.isArray(data.errors) && data.errors.length > 0) {
          let firstField = null;
          data.errors.forEach(error => {
            const field = document.getElementById(`f${error.field}`);
            if (field) {
              field.classList.add('error');
              field.setAttribute('aria-invalid', 'true');
              if (!firstField) firstField = field;
            }
          });
          showFormError(
            data.errors.map(err => err.message).filter(Boolean).join(' ') ||
              data.message ||
              'Please check the highlighted fields and try again.'
          );
          firstField?.focus();
        } else {
          showFormError(
            data.message ||
              'Unable to send your message right now. Please try again or email edreanochieng@gmail.com directly.'
          );
        }

        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Send Message →';
        }
      }
    } catch {
      showFormError(
        'Could not reach the server. Please check your connection or email edreanochieng@gmail.com directly.'
      );

      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send Message →';
      }
    }

    return false;
  }

  // Attach form submission
  const contactForm = document.getElementById('contactForm');
  if (contactForm) {
    contactForm.addEventListener('submit', handleSubmit);
  }

  // ── Active navigation highlight on scroll ──
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-links a');
  
  window.addEventListener('scroll', () => {
    let currentSection = '';
    
    sections.forEach(section => {
      if (window.scrollY >= section.offsetTop - 120) {
        currentSection = section.id;
      }
    });

    navLinks.forEach(link => {
      const href = link.getAttribute('href');
      if (href === `#${currentSection}`) {
        link.style.color = 'var(--ink)';
        link.setAttribute('aria-current', 'page');
      } else {
        link.style.color = '';
        link.removeAttribute('aria-current');
      }
    });
  }, { passive: true });

  // ── Dynamic papers archive ──
  function getPaperText(value, field, paperNumber) {
    if (value == null) return '';
    if (typeof value !== 'string') {
      throw new TypeError(`Paper ${paperNumber}: "${field}" must be a string.`);
    }
    return value.trim();
  }

  function normalizePaper(paper, index) {
    const paperNumber = index + 1;
    if (!paper || typeof paper !== 'object' || Array.isArray(paper)) {
      throw new TypeError(`Paper ${paperNumber} must be an object.`);
    }

    const title = getPaperText(paper.title, 'title', paperNumber);
    const authors = Array.isArray(paper.authors)
      ? paper.authors.map(author => getPaperText(author, 'authors', paperNumber)).filter(Boolean).join(', ')
      : getPaperText(paper.authors, 'authors', paperNumber);
    if (!title || !authors) {
      throw new TypeError(`Paper ${paperNumber} must include a title and authors.`);
    }

    let year = '';
    if (paper.year !== undefined && paper.year !== null) {
      if (typeof paper.year !== 'string' && (typeof paper.year !== 'number' || !Number.isFinite(paper.year))) {
        throw new TypeError(`Paper ${paperNumber}: "year" must be a string or number.`);
      }
      year = String(paper.year).trim();
    }

    const venue = getPaperText(paper.venue, 'venue', paperNumber);
    const abstract = getPaperText(paper.abstract, 'abstract', paperNumber);
    const rawPdfUrl = getPaperText(paper.pdfUrl, 'pdfUrl', paperNumber);
    let pdfUrl = '';
    if (rawPdfUrl) {
      const parsedPdf = new URL(rawPdfUrl, document.baseURI);
      if (parsedPdf.protocol !== 'http:' && parsedPdf.protocol !== 'https:') {
        throw new TypeError(`Paper ${paperNumber}: "pdfUrl" must use HTTP or HTTPS.`);
      }
      pdfUrl = parsedPdf.href;
    }

    const links = paper.links === undefined ? [] : paper.links;
    if (!Array.isArray(links)) {
      throw new TypeError(`Paper ${paperNumber}: "links" must be an array.`);
    }

    return {
      title,
      authors,
      year,
      venue,
      abstract,
      pdfUrl,
      links: links.map((link, linkIndex) => {
        const linkNumber = linkIndex + 1;
        if (!link || typeof link !== 'object' || Array.isArray(link)) {
          throw new TypeError(`Paper ${paperNumber}, link ${linkNumber} must be an object.`);
        }
        const label = getPaperText(link.label, 'link label', paperNumber);
        const linkUrl = getPaperText(link.url, 'link URL', paperNumber);
        const download = getPaperText(link.download, 'link download', paperNumber);
        if (!label || !linkUrl) {
          throw new TypeError(`Paper ${paperNumber}, link ${linkNumber} needs a label and URL.`);
        }
        const url = new URL(linkUrl, document.baseURI);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
          throw new TypeError(`Paper ${paperNumber}, link ${linkNumber} must use HTTP or HTTPS.`);
        }
        return { label, url: url.href, download };
      }),
    };
  }

  let pdfJsPromise = null;
  function loadPdfJs() {
    if (!pdfJsPromise) {
      pdfJsPromise = import('/vendor/pdfjs/pdf.min.mjs').then((lib) => {
        if (lib.GlobalWorkerOptions) {
          lib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs';
        }
        return lib;
      });
    }
    return pdfJsPromise;
  }

  function createPdfCanvasReader(paper) {
    const viewer = document.createElement('div');
    viewer.className = 'paper-pdf-viewer';
    viewer.hidden = true;
    viewer.tabIndex = -1;

    const toolbar = document.createElement('div');
    toolbar.className = 'paper-pdf-toolbar';

    const navControls = document.createElement('div');
    navControls.className = 'paper-pdf-controls';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'paper-pdf-btn';
    prevBtn.textContent = '← Prev';
    prevBtn.disabled = true;

    const pageIndicator = document.createElement('span');
    pageIndicator.className = 'paper-pdf-indicator';
    pageIndicator.textContent = 'Loading…';

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'paper-pdf-btn';
    nextBtn.textContent = 'Next →';
    nextBtn.disabled = true;

    navControls.append(prevBtn, pageIndicator, nextBtn);

    const zoomControls = document.createElement('div');
    zoomControls.className = 'paper-pdf-controls';

    const zoomOutBtn = document.createElement('button');
    zoomOutBtn.type = 'button';
    zoomOutBtn.className = 'paper-pdf-btn';
    zoomOutBtn.setAttribute('aria-label', 'Zoom out');
    zoomOutBtn.textContent = '−';
    zoomOutBtn.disabled = true;

    const zoomIndicator = document.createElement('span');
    zoomIndicator.className = 'paper-pdf-indicator';
    zoomIndicator.textContent = '100%';

    const zoomInBtn = document.createElement('button');
    zoomInBtn.type = 'button';
    zoomInBtn.className = 'paper-pdf-btn';
    zoomInBtn.setAttribute('aria-label', 'Zoom in');
    zoomInBtn.textContent = '+';
    zoomInBtn.disabled = true;

    const openLink = document.createElement('a');
    openLink.className = 'paper-pdf-btn';
    openLink.href = paper.pdfUrl;
    openLink.target = '_blank';
    openLink.rel = 'noopener noreferrer';
    openLink.textContent = 'Open PDF ↗';

    zoomControls.append(zoomOutBtn, zoomIndicator, zoomInBtn, openLink);
    toolbar.append(navControls, zoomControls);

    const stage = document.createElement('div');
    stage.className = 'paper-pdf-stage';

    const statusMsg = document.createElement('p');
    statusMsg.className = 'paper-pdf-status';
    statusMsg.textContent = 'Loading PDF document…';

    const canvas = document.createElement('canvas');
    canvas.className = 'paper-pdf-canvas';
    canvas.hidden = true;
    canvas.setAttribute('aria-label', `Rendered PDF page for ${paper.title}`);

    stage.append(statusMsg, canvas);
    viewer.append(toolbar, stage);

    let pdfDoc = null;
    let currentPage = 1;
    let zoomFactor = 1;
    let loading = false;
    let activeRenderTask = null;

    function updateControls() {
      const total = pdfDoc ? pdfDoc.numPages : 0;
      prevBtn.disabled = !pdfDoc || currentPage <= 1;
      nextBtn.disabled = !pdfDoc || currentPage >= total;
      zoomOutBtn.disabled = !pdfDoc || zoomFactor <= 0.6;
      zoomInBtn.disabled = !pdfDoc || zoomFactor >= 2.2;
      pageIndicator.textContent = total ? `Page ${currentPage} of ${total}` : 'PDF Reader';
      zoomIndicator.textContent = `${Math.round(zoomFactor * 100)}%`;
    }

    async function renderPage(pageNum) {
      if (!pdfDoc) return;
      currentPage = Math.max(1, Math.min(pageNum, pdfDoc.numPages));
      updateControls();

      if (activeRenderTask) {
        try {
          activeRenderTask.cancel();
        } catch {
          // ignore cancelled render task
        }
        activeRenderTask = null;
      }

      try {
        const page = await pdfDoc.getPage(currentPage);
        const baseViewport = page.getViewport({ scale: 1 });
        const availableWidth = Math.max(260, (stage.clientWidth || 720) - 32);
        const fitScale = Math.min(1.45, availableWidth / baseViewport.width);
        const cssScale = Math.max(0.45, fitScale * zoomFactor);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const cssViewport = page.getViewport({ scale: cssScale });
        const renderViewport = page.getViewport({ scale: cssScale * dpr });

        canvas.width = Math.max(1, Math.floor(renderViewport.width));
        canvas.height = Math.max(1, Math.floor(renderViewport.height));
        canvas.style.width = `${Math.floor(cssViewport.width)}px`;
        canvas.style.height = `${Math.floor(cssViewport.height)}px`;

        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) {
          throw new Error('Canvas 2D context unavailable.');
        }

        const task = page.render({ canvasContext: ctx, viewport: renderViewport });
        activeRenderTask = task;
        await task.promise;
        activeRenderTask = null;

        statusMsg.hidden = true;
        canvas.hidden = false;
        stage.scrollTop = 0;
      } catch (err) {
        if (err && err.name === 'RenderingCancelledException') return;
        console.error('PDF page render error:', err);
        showPdfError('Could not render this page inline. ');
      }
    }

    function showPdfError(prefixText) {
      canvas.hidden = true;
      statusMsg.hidden = false;
      statusMsg.textContent = '';
      statusMsg.append(document.createTextNode(prefixText));
      const fallbackLink = document.createElement('a');
      fallbackLink.href = paper.pdfUrl;
      fallbackLink.target = '_blank';
      fallbackLink.rel = 'noopener noreferrer';
      fallbackLink.textContent = 'Open the PDF directly';
      statusMsg.append(fallbackLink, document.createTextNode('.'));
      pageIndicator.textContent = 'Preview unavailable';
    }

    async function ensureLoaded() {
      if (pdfDoc) {
        await renderPage(currentPage);
        return;
      }
      if (loading) return;
      loading = true;
      statusMsg.hidden = false;
      statusMsg.textContent = 'Loading PDF document…';
      pageIndicator.textContent = 'Loading…';

      try {
        const pdfjsLib = await loadPdfJs();
        const loadingTask = pdfjsLib.getDocument({
          url: paper.pdfUrl,
          withCredentials: false,
        });
        pdfDoc = await loadingTask.promise;
        currentPage = 1;
        updateControls();
        await renderPage(1);
      } catch (err) {
        console.error('Failed to load PDF via PDF.js:', err);
        showPdfError('Unable to display the inline PDF preview right now. ');
      } finally {
        loading = false;
      }
    }

    prevBtn.addEventListener('click', () => {
      if (pdfDoc && currentPage > 1) renderPage(currentPage - 1);
    });

    nextBtn.addEventListener('click', () => {
      if (pdfDoc && currentPage < pdfDoc.numPages) renderPage(currentPage + 1);
    });

    zoomOutBtn.addEventListener('click', () => {
      zoomFactor = Math.max(0.6, Math.round((zoomFactor - 0.2) * 10) / 10);
      renderPage(currentPage);
    });

    zoomInBtn.addEventListener('click', () => {
      zoomFactor = Math.min(2.2, Math.round((zoomFactor + 0.2) * 10) / 10);
      renderPage(currentPage);
    });

    viewer.addEventListener('keydown', (event) => {
      if (!pdfDoc || viewer.hidden) return;
      if (event.key === 'ArrowLeft' && currentPage > 1) {
        event.preventDefault();
        renderPage(currentPage - 1);
      } else if (event.key === 'ArrowRight' && currentPage < pdfDoc.numPages) {
        event.preventDefault();
        renderPage(currentPage + 1);
      }
    });

    return { viewer, ensureLoaded };
  }

  function createPaperEntry(paper, template) {
    const entry = template.content.firstElementChild.cloneNode(true);
    const meta = entry.querySelector('.paper-meta');
    const year = entry.querySelector('.paper-year');
    const venue = entry.querySelector('.paper-venue');
    const separator = entry.querySelector('.paper-meta-separator');
    const abstract = entry.querySelector('.paper-abstract');
    const links = entry.querySelector('.paper-links');

    entry.querySelector('.paper-title').textContent = paper.title;
    entry.querySelector('.paper-authors').textContent = paper.authors;
    year.textContent = paper.year;
    venue.textContent = paper.venue;
    year.hidden = !paper.year;
    venue.hidden = !paper.venue;
    separator.hidden = !paper.year || !paper.venue;
    meta.hidden = !paper.year && !paper.venue;
    abstract.textContent = paper.abstract;
    abstract.hidden = !paper.abstract;

    paper.links.forEach(link => {
      const item = document.createElement('li');
      const anchor = document.createElement('a');
      anchor.className = 'paper-link';
      anchor.href = link.url;
      if (link.download) {
        anchor.download = link.download;
      } else {
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
      }
      anchor.textContent = link.label;
      item.appendChild(anchor);
      links.appendChild(item);
    });

    if (paper.pdfUrl) {
      const previewItem = document.createElement('li');
      const previewBtn = document.createElement('button');
      previewBtn.type = 'button';
      previewBtn.className = 'paper-preview-btn';
      previewBtn.setAttribute('aria-expanded', 'false');
      previewBtn.textContent = 'Preview PDF';
      previewItem.appendChild(previewBtn);
      links.appendChild(previewItem);

      const { viewer, ensureLoaded } = createPdfCanvasReader(paper);

      previewBtn.addEventListener('click', () => {
        const willOpen = viewer.hidden;
        viewer.hidden = !willOpen;
        previewBtn.setAttribute('aria-expanded', String(willOpen));
        previewBtn.textContent = willOpen ? 'Hide PDF Preview' : 'Preview PDF';
        if (willOpen) {
          ensureLoaded();
        }
      });

      entry.querySelector('article')?.appendChild(viewer);
    }

    links.hidden = paper.links.length === 0 && !paper.pdfUrl;
    return entry;
  }

  async function loadPapers() {
    const papersList = document.getElementById('papersList');
    const papersStatus = document.getElementById('papersStatus');
    const paperTemplate = document.getElementById('paperEntryTemplate');
    if (!papersList || !papersStatus || !paperTemplate) {
      throw new Error('The papers archive markup is incomplete.');
    }

    const response = await fetch('/papers.json', { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`papers.json returned HTTP ${response.status}.`);
    }

    const records = await response.json();
    if (!Array.isArray(records)) {
      throw new TypeError('papers.json must contain an array of paper records.');
    }

    const papers = records.map(normalizePaper);
    const entries = document.createDocumentFragment();
    papers.forEach(paper => entries.appendChild(createPaperEntry(paper, paperTemplate)));
    papersList.replaceChildren(entries);
    papersStatus.textContent = papers.length ? '' : 'Papers will be listed here.';
    papersStatus.hidden = papers.length > 0;
  }

  loadPapers().catch(error => {
    console.error('Unable to load the papers archive:', error);
    const papersStatus = document.getElementById('papersStatus');
    if (papersStatus) {
      papersStatus.textContent = 'Papers could not be loaded right now.';
      papersStatus.hidden = false;
    }
  });
