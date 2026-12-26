/* Portfolio interactions: theme, mobile menu, carousel, reveal, lightbox, form. */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');
  try {
    var savedTheme = localStorage.getItem('theme');
    if (!savedTheme) savedTheme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    if (savedTheme === 'dark') root.classList.add('dark');
  } catch (e) {}
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var heroArtwork = $('#hero-artwork');

  /* Theme */
  function syncHeroArtworkTheme() {
    if (!heroArtwork || !heroArtwork.contentDocument) return;
    var svgRoot = heroArtwork.contentDocument.documentElement;
    var dark = root.classList.contains('dark');
    svgRoot.classList.toggle('dark', dark);
    svgRoot.classList.toggle('light', !dark);
  }
  if (heroArtwork) heroArtwork.addEventListener('load', syncHeroArtworkTheme);
  function setTheme(dark) {
    root.classList.toggle('dark', dark);
    syncHeroArtworkTheme();
    var label = dark ? 'Switch to light theme' : 'Switch to dark theme';
    $$('.theme-toggle').forEach(function (b) {
      b.setAttribute('aria-label', label);
      b.setAttribute('aria-pressed', String(dark));
    });
    var m = $('meta[name="theme-color"]');
    if (m) m.setAttribute('content', dark ? '#0F0F10' : '#FAF9F6');
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) {}
  }
  setTheme(root.classList.contains('dark'));
  $$('.theme-toggle').forEach(function (b) {
    b.addEventListener('click', function () { setTheme(!root.classList.contains('dark')); });
  });

  /* Mobile menu */
  var header = $('#site-header');
  var btn = $('#menu-button'), menu = $('#mobile-menu');
  function toggleMenu(open) {
    menu.classList.toggle('is-open', open);
    header.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  btn.addEventListener('click', function () { toggleMenu(btn.getAttribute('aria-expanded') !== 'true'); });
  $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { toggleMenu(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') toggleMenu(false); });

  /* Fade-in on scroll */
  var items = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -80px 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else { items.forEach(function (el) { el.classList.add('in'); }); }

  /* Selected work carousel and project dialog */
  var carousel = $('#work-carousel-viewport');
  var modal = $('#work-modal');
  if (carousel && modal) {
    var track = $('#work-carousel');
    var projectCards = $$('.work-card', track);
    var previous = $('[data-carousel="previous"]');
    var next = $('[data-carousel="next"]');
    var status = $('.work-carousel__status');
    var modalTitle = $('#work-modal-title');
    var modalCategory = $('#work-modal-category');
    var modalDescription = $('#work-modal-description');
    var modalDetails = $('#work-modal-details');
    var modalFile = $('#work-modal-file');
    var modalMedia = $('#work-modal-media');
    var relatedSection = $('#work-modal-related');
    var relatedGrid = $('#work-modal-related-grid');
    var closeButton = $('.work-modal__close', modal);
    var imageViewer = $('#work-image-viewer', modal);
    var viewerImage = $('#work-image-viewer-image', imageViewer);
    var viewerCaption = $('#work-image-viewer-caption', imageViewer);
    var viewerClose = $('[data-image-viewer="close"]', imageViewer);
    var viewerPrevious = $('[data-image-viewer="previous"]', imageViewer);
    var viewerNext = $('[data-image-viewer="next"]', imageViewer);
    var activeSlideIndex = 0, activeProjectIndex = 0, navigationTarget = null;
    var activeCard = null, lastFocusedCard = null;
    var carouselVisible = false, closeTimer = 0, scrollFrame = 0, settleTimer = 0;
    var relatedImageButtons = [], relatedImageIndex = 0, relatedImageOpener = null;
    var cloneCount = Math.min(2, projectCards.length - 1);

    function makeLoopClone(projectIndex) {
      var sourceCard = projectCards[projectIndex];
      var item = sourceCard.parentElement.cloneNode(true);
      var card = $('.work-card', item);

      item.removeAttribute('id');
      item.setAttribute('aria-hidden', 'true');
      item.setAttribute('data-carousel-clone', 'true');
      item.querySelectorAll('[id]').forEach(function (element) {
        element.removeAttribute('id');
      });
      card.setAttribute('data-carousel-clone', 'true');
      card.setAttribute('data-project-index', String(projectIndex));
      card.tabIndex = -1;
      return item;
    }

    projectCards.forEach(function (card, index) {
      var media = $('.work-card__media', card);
      var image = $('.work-card__image', media);
      var video = $('.work-card__video', media);
      card.setAttribute('data-project-index', String(index));
      var background = image ? image.src : video && video.poster;
      if (background) media.style.setProperty('--work-media-background', 'url("' + background + '")');
    });

    var leadingClones = document.createDocumentFragment();
    for (var cloneIndex = cloneCount; cloneIndex > 0; cloneIndex--) {
      leadingClones.appendChild(makeLoopClone(projectCards.length - cloneIndex));
    }
    track.insertBefore(leadingClones, track.firstChild);
    for (var trailingIndex = 0; trailingIndex < cloneCount; trailingIndex++) {
      track.appendChild(makeLoopClone(trailingIndex));
    }
    var cards = $$('.work-card', track);
    var supportsScrollEnd = 'onscrollend' in carousel;

    function playVideo(video) {
      if (!video || !video.paused) return;
      var playback = video.play();
      if (playback && playback.catch) {
        playback.catch(function (error) {
          if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') {
            console.error('Unable to play portfolio video.', error);
          }
        });
      }
    }

    function updateCarousel(allowPlayback) {
      var viewportCenter = carousel.getBoundingClientRect().left + carousel.clientWidth / 2;
      var nearestDistance = Infinity;
      cards.forEach(function (card, index) {
        var rect = card.getBoundingClientRect();
        var distance = Math.abs(rect.left + rect.width / 2 - viewportCenter);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          activeSlideIndex = index;
        }
      });

      activeCard = cards[activeSlideIndex];
      activeProjectIndex = Number(activeCard.getAttribute('data-project-index'));
      cards.forEach(function (card, index) {
        var distance = Math.abs(index - activeSlideIndex);
        card.style.setProperty('--curve-y', Math.min(distance, 3) * 15 + 'px');
        card.style.setProperty('--card-scale', Math.max(0.88, 1 - distance * 0.055));
        card.classList.toggle('is-active', index === activeSlideIndex);
        var video = $('.work-card__video', card);
        if (allowPlayback && index === activeSlideIndex && carouselVisible && !modal.open && !reduce) playVideo(video);
        else if (video) video.pause();
      });

      previous.disabled = false;
      next.disabled = false;
      status.textContent = (activeProjectIndex + 1) + ' / ' + projectCards.length + ' · ' + activeCard.getAttribute('data-title');
    }

    function scheduleUpdate() {
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      scrollFrame = requestAnimationFrame(function () { updateCarousel(false); });
    }

    function settleCarousel() {
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(function () {
        updateCarousel(false);
        var activeItem = activeCard.parentElement;
        if (activeItem.hasAttribute('data-carousel-clone')) moveTo(cloneCount + activeProjectIndex, true);
        else {
          navigationTarget = null;
          updateCarousel(true);
        }
      }, reduce ? 0 : 140);
    }

    function moveTo(index, immediate) {
      window.clearTimeout(settleTimer);
      index = Math.max(0, Math.min(cards.length - 1, index));
      navigationTarget = index;
      var card = cards[index];
      var itemRect = card.parentElement.getBoundingClientRect();
      var viewportRect = carousel.getBoundingClientRect();
      var left = carousel.scrollLeft + itemRect.left - viewportRect.left - (carousel.clientWidth - itemRect.width) / 2;
      if (immediate) {
        var scrollBehavior = carousel.style.scrollBehavior;
        carousel.style.scrollBehavior = 'auto';
        carousel.scrollLeft = left;
        carousel.style.scrollBehavior = scrollBehavior;
        updateCarousel(true);
        navigationTarget = null;
      } else {
        carousel.scrollTo({ left: left, behavior: reduce ? 'auto' : 'smooth' });
      }
    }

    function navigate(direction) {
      var currentIndex = navigationTarget === null ? activeSlideIndex : navigationTarget;
      var targetIndex = currentIndex + direction;
      if (targetIndex < 0) targetIndex = projectCards.length - 1;
      if (targetIndex >= cards.length) targetIndex = cloneCount * 2;
      moveTo(targetIndex);
    }

    function showRelatedImage(index) {
      relatedImageIndex = index;
      var button = relatedImageButtons[relatedImageIndex];
      var image = $('img', button);
      var caption = $('figcaption', button.parentElement);
      viewerImage.src = image.currentSrc || image.src;
      viewerImage.alt = image.alt;
      viewerCaption.textContent = caption ? caption.textContent : image.alt;
      imageViewer.setAttribute('aria-label', viewerCaption.textContent || 'Project image viewer');
      viewerPrevious.hidden = relatedImageButtons.length < 2;
      viewerNext.hidden = relatedImageButtons.length < 2;
      viewerPrevious.disabled = relatedImageIndex === 0;
      viewerNext.disabled = relatedImageIndex === relatedImageButtons.length - 1;
    }

    function openRelatedImage(button) {
      relatedImageButtons = $$('.work-modal__related-trigger', relatedGrid);
      var index = relatedImageButtons.indexOf(button);
      if (index < 0) return;
      relatedImageOpener = button;
      showRelatedImage(index);
      imageViewer.showModal();
      viewerClose.focus();
    }

    function closeRelatedImage() {
      if (imageViewer.open) imageViewer.close();
    }

    function openProject(slideCard) {
      var projectIndex = Number(slideCard.getAttribute('data-project-index'));
      var card = projectCards[projectIndex];
      if (slideCard !== card) moveTo(cloneCount + projectIndex, true);
      lastFocusedCard = card;

      modalTitle.textContent = card.getAttribute('data-title');
      modalCategory.textContent = card.getAttribute('data-category');
      modalDescription.textContent = card.getAttribute('data-description');
      modalDetails.textContent = card.getAttribute('data-details');
      modalFile.textContent = card.getAttribute('data-file');

      var media = $('.work-card__media', card);
      var source = media.querySelector('video, img');
      var expandedMedia = source.cloneNode(true);
      var isVideo = source.tagName.toLowerCase() === 'video';
      modalMedia.className = 'work-modal__media ' + (isVideo ? 'is-video' : 'is-image');
      modalMedia.setAttribute('data-fit', media.getAttribute('data-fit') || 'contain');
      modalMedia.style.removeProperty('--work-media-background');
      if (isVideo) {
        if (expandedMedia.poster) {
          modalMedia.style.setProperty('--work-media-background', 'url("' + expandedMedia.poster + '")');
        }
        expandedMedia.controls = true;
        expandedMedia.autoplay = true;
        expandedMedia.muted = true;
        expandedMedia.loop = true;
        expandedMedia.playsInline = true;
        expandedMedia.preload = 'auto';
      } else {
        expandedMedia.loading = 'eager';
        modalMedia.style.setProperty('--work-media-background', 'url("' + expandedMedia.src + '")');
      }
      modalMedia.replaceChildren(expandedMedia);

      var related = $('.work-card__related', card);
      relatedGrid.replaceChildren();
      relatedSection.hidden = !related;
      if (related) {
        relatedGrid.appendChild(related.content.cloneNode(true));
        $$('.work-modal__related-item', relatedGrid).forEach(function (item) {
          var image = $('img', item);
          if (!image) return;
          var button = document.createElement('button');
          button.type = 'button';
          button.className = 'work-modal__related-trigger';
          button.setAttribute('aria-label', 'View ' + (image.alt || 'project image') + ' larger');
          item.insertBefore(button, image);
          button.appendChild(image);
        });
      }

      cards.forEach(function (item) {
        var preview = $('.work-card__video', item);
        if (preview) preview.pause();
      });
      modal.showModal();
      document.body.classList.add('no-scroll');
      closeButton.focus();
      requestAnimationFrame(function () { modal.classList.add('is-visible'); });
      if (isVideo) playVideo(expandedMedia);
    }

    function finishClose() {
      if (modal.open) modal.close();
    }

    function closeProject() {
      if (!modal.open) return;
      modal.classList.remove('is-visible');
      window.clearTimeout(closeTimer);
      closeTimer = window.setTimeout(finishClose, reduce ? 0 : 280);
    }

    cards.forEach(function (card) {
      card.addEventListener('click', function () { openProject(card); });
      card.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openProject(card);
        }
      });
    });

    previous.addEventListener('click', function () { navigate(-1); });
    next.addEventListener('click', function () { navigate(1); });
    carousel.addEventListener('scroll', function () {
      window.clearTimeout(settleTimer);
      scheduleUpdate();
      if (!supportsScrollEnd) settleCarousel();
    }, { passive: true });
    if (supportsScrollEnd) carousel.addEventListener('scrollend', settleCarousel);
    carousel.addEventListener('wheel', function (event) {
      var horizontalDelta = event.shiftKey ? event.deltaY : event.deltaX;
      if (!event.shiftKey && Math.abs(event.deltaY) > Math.abs(event.deltaX)) horizontalDelta = event.deltaY;
      var maxScroll = carousel.scrollWidth - carousel.clientWidth;
      var canScroll = horizontalDelta > 0 ? carousel.scrollLeft < maxScroll : carousel.scrollLeft > 0;
      if (horizontalDelta && canScroll) {
        event.preventDefault();
        window.clearTimeout(settleTimer);
        navigationTarget = null;
        updateCarousel(false);
        carousel.scrollLeft += horizontalDelta;
      }
    }, { passive: false });
    carousel.addEventListener('touchstart', function () {
      window.clearTimeout(settleTimer);
      navigationTarget = null;
      updateCarousel(false);
    }, { passive: true });
    carousel.addEventListener('keydown', function (event) {
      if (event.target !== carousel && !event.target.classList.contains('work-card')) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      var direction = event.key === 'ArrowLeft' ? -1 : 1;
      navigate(direction);
      if (event.target.classList.contains('work-card')) {
        var projectIndex = Number(event.target.getAttribute('data-project-index'));
        var nextProjectIndex = (projectIndex + direction + projectCards.length) % projectCards.length;
        projectCards[nextProjectIndex].focus({ preventScroll: true });
      }
    });
    window.addEventListener('resize', function () {
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      scrollFrame = requestAnimationFrame(function () { updateCarousel(true); });
    }, { passive: true });
    if ('IntersectionObserver' in window) {
      var carouselObserver = new IntersectionObserver(function (entries) {
        carouselVisible = entries[0].isIntersecting;
        if (carouselVisible) updateCarousel(true);
        else cards.forEach(function (card) {
          var video = $('.work-card__video', card);
          if (video) video.pause();
        });
      }, { threshold: 0.1 });
      carouselObserver.observe(carousel);
    } else carouselVisible = true;

    closeButton.addEventListener('click', closeProject);
    relatedGrid.addEventListener('click', function (event) {
      var button = event.target.closest('.work-modal__related-trigger');
      if (button && relatedGrid.contains(button)) openRelatedImage(button);
    });
    viewerClose.addEventListener('click', closeRelatedImage);
    viewerPrevious.addEventListener('click', function () {
      if (relatedImageIndex > 0) showRelatedImage(relatedImageIndex - 1);
    });
    viewerNext.addEventListener('click', function () {
      if (relatedImageIndex < relatedImageButtons.length - 1) showRelatedImage(relatedImageIndex + 1);
    });
    imageViewer.addEventListener('click', function (event) {
      if (event.target === imageViewer) closeRelatedImage();
    });
    imageViewer.addEventListener('cancel', function (event) {
      event.preventDefault();
      event.stopPropagation();
      closeRelatedImage();
    });
    imageViewer.addEventListener('close', function () {
      viewerImage.removeAttribute('src');
      viewerImage.alt = '';
      viewerCaption.textContent = '';
      if (relatedImageOpener && modal.open) relatedImageOpener.focus();
      relatedImageOpener = null;
    });
    document.addEventListener('keydown', function (event) {
      if (imageViewer.open && event.key === 'Escape') {
        event.preventDefault();
        closeRelatedImage();
      } else if (imageViewer.open && event.key === 'ArrowLeft' && relatedImageIndex > 0) {
        event.preventDefault();
        showRelatedImage(relatedImageIndex - 1);
      } else if (imageViewer.open && event.key === 'ArrowRight' &&
          relatedImageIndex < relatedImageButtons.length - 1) {
        event.preventDefault();
        showRelatedImage(relatedImageIndex + 1);
      } else if (modal.open && !imageViewer.open && event.key === 'Escape') {
        event.preventDefault();
        closeProject();
      }
    });
    modal.addEventListener('cancel', function (event) {
      event.preventDefault();
      closeProject();
    });
    modal.addEventListener('click', function (event) {
      if (imageViewer.contains(event.target)) return;
      var rect = modal.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) closeProject();
    });
    modal.addEventListener('transitionend', function (event) {
      if (event.target === modal && event.propertyName === 'opacity' && !modal.classList.contains('is-visible')) finishClose();
    });
    modal.addEventListener('close', function () {
      window.clearTimeout(closeTimer);
      modal.classList.remove('is-visible');
      closeRelatedImage();
      modalMedia.replaceChildren();
      relatedGrid.replaceChildren();
      relatedSection.hidden = true;
      document.body.classList.remove('no-scroll');
      if (lastFocusedCard) lastFocusedCard.focus();
      updateCarousel(true);
    });

    var initialProjectIndex = projectCards.findIndex(function (card) {
      return $('.work-card__image', card);
    });
    if (initialProjectIndex < 0) initialProjectIndex = 0;
    moveTo(cloneCount + initialProjectIndex, true);
    updateCarousel(true);
  }

  /* Lightbox */
  var lb = $('#lightbox');
  if (lb) {
    var activeThumbs = [], cur = 0, opener = null;
    var vis = $('#lb-visual'), cap = $('#lb-caption'), fig = $('#lb-figure');
    function stopWebPreview(button) {
      var preview = $('.web-project__hover-video', button);
      if (!preview) return;
      preview.pause();
      if (preview.readyState) preview.currentTime = 0;
      button.classList.remove('is-previewing');
    }
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      $$('#web-design-gallery .gallery__btn[data-video]').forEach(function (button) {
        var preview = $('.web-project__hover-video', button);
        if (!preview) return;
        button.addEventListener('mouseenter', function () {
          if (!preview.getAttribute('src')) {
            preview.src = button.getAttribute('data-video');
            preview.load();
          }
          button.classList.add('is-previewing');
          var playback = preview.play();
          if (playback && playback.catch) {
            playback.catch(function (error) {
              button.classList.remove('is-previewing');
              if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') {
                console.error('Unable to play project preview.', error);
              }
            });
          }
        });
        button.addEventListener('mouseleave', function () {
          stopWebPreview(button);
        });
        preview.addEventListener('ended', function () {
          stopWebPreview(button);
        });
      });
    }
    function clearMedia() {
      var activeVideo = $('video', vis);
      if (activeVideo) {
        activeVideo.pause();
        activeVideo.removeAttribute('src');
        activeVideo.load();
      }
      vis.innerHTML = '';
    }
    function show(i) {
      if (!activeThumbs.length) return;
      cur = (i + activeThumbs.length) % activeThumbs.length;
      var t = activeThumbs[cur];
      var videoSrc = t.getAttribute('data-video');
      fig.className = 'lightbox__figure ratio-' + t.getAttribute('data-ratio');
      clearMedia();
      if (videoSrc) {
        var posterImg = $('.gallery__image', t);
        var video = document.createElement('video');
        var source = document.createElement('source');
        source.src = videoSrc;
        source.type = 'video/mp4';
        video.appendChild(source);
        if (posterImg) {
          video.poster = posterImg.currentSrc || posterImg.src;
          video.setAttribute('aria-label', posterImg.alt || t.getAttribute('data-title'));
        }
        video.controls = true;
        video.autoplay = true;
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = 'auto';
        vis.appendChild(video);
        video.load();
        var playback = video.play();
        if (playback && playback.catch) playback.catch(function () {});
      } else {
        vis.innerHTML = $('.gallery__media', t).innerHTML;
      }
      var title = t.getAttribute('data-title');
      var kind = t.getAttribute('data-kind');
      var description = t.getAttribute('data-description');
      lb.classList.toggle('lightbox--project', Boolean(videoSrc && description));
      if (videoSrc && description) {
        var details = document.createElement('div');
        var projectCategory = document.createElement('p');
        var projectTitle = document.createElement('h2');
        var projectDescription = document.createElement('p');
        var projectTechnologies = document.createElement('p');
        details.className = 'lightbox__project-details';
        projectCategory.className = 'lightbox__project-category';
        projectCategory.textContent = kind;
        projectTitle.className = 'lightbox__project-title';
        projectTitle.textContent = title;
        projectDescription.className = 'lightbox__project-description';
        projectDescription.textContent = description;
        projectTechnologies.className = 'lightbox__project-technologies';
        projectTechnologies.textContent = 'Technologies used: ' + (t.getAttribute('data-technologies') || 'Not listed');
        details.appendChild(projectCategory);
        details.appendChild(projectTitle);
        details.appendChild(projectDescription);
        details.appendChild(projectTechnologies);
        var liveUrl = t.getAttribute('data-live-url');
        if (liveUrl) {
          var projectLink = document.createElement('a');
          projectLink.className = 'lightbox__project-link';
          projectLink.href = liveUrl;
          projectLink.target = '_blank';
          projectLink.rel = 'noopener noreferrer';
          projectLink.textContent = 'Visit live website';
          details.appendChild(projectLink);
        }
        cap.replaceChildren(details);
        lb.setAttribute('aria-label', title + ' project preview');
      } else {
        cap.textContent = title + ' · ' + kind;
        lb.setAttribute('aria-label', cap.textContent);
      }
    }
    function open(t) {
      var gallery = t.closest('.gallery');
      activeThumbs = gallery ? $$('button[data-index]', gallery) : [];
      opener = t;
      stopWebPreview(t);
      root.classList.add('lightbox-open');
      lb.classList.add('open');
      document.body.classList.add('no-scroll');
      show(activeThumbs.indexOf(t));
      $('[data-lb="close"]', lb).focus();
    }
    function close() {
      lb.classList.remove('open');
      lb.classList.remove('lightbox--project');
      document.body.classList.remove('no-scroll');
      root.classList.remove('lightbox-open');
      clearMedia();
      if (opener) opener.focus();
    }
    $$('.gallery button[data-index]').forEach(function (t) {
      t.addEventListener('click', function () { open(t); });
    });
    lb.addEventListener('click', function (e) {
      var a = e.target.closest('[data-lb]');
      if (a) { e.stopPropagation(); var k = a.getAttribute('data-lb'); if (k === 'close') close(); else show(cur + (k === 'next' ? 1 : -1)); }
      else if (!e.target.closest('figure')) close();
    });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') show(cur + 1);
      if (e.key === 'ArrowLeft') show(cur - 1);
      if (e.key === 'Tab') {
        var b = $$('button', lb), first = b[0], last = b[b.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* Contact form: opens the visitor's email app. Replace with Formspree/Netlify Forms for real delivery. */
  var form = $('#contact-form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = new FormData(form);
      var subject = 'New ' + d.get('type') + ' enquiry from ' + d.get('name');
      var body = d.get('message') + '\n\n— ' + d.get('name') + ' (' + d.get('email') + ')';
      window.location.href = 'mailto:' + form.getAttribute('data-email') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      $('#form-status').textContent = 'Thanks! Your email app should open with your message ready to send.';
    });
  }

})();
