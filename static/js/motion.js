/* ikarus981 motion layer
   - Lenis smooth scroll bridged to the GSAP ticker
   - Intro: SplitText headline mask-reveal + header/profile stagger
   - Scroll: progress bar, sticky header that hides on scroll-down,
     reveal-on-enter (fade-up, clip wipe, split lines), cover parallax
   - Navigation: soft router. Clicking an internal link lowers the curtain,
     fetches the next page, swaps #main + title + nav in place (no reload),
     then lifts the curtain. Full document navigation remains the fallback.
   Every hidden-until-revealed state is applied by JS only, so no-JS and
   prefers-reduced-motion render the page complete and static. */

(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  var hasLenis = typeof window.Lenis !== 'undefined';
  var hasSplit = typeof window.SplitText !== 'undefined';

  var EASE = 'cubic-bezier(0.77, 0, 0.175, 1)';
  var CURTAIN_DOWN = 0.5;
  var CURTAIN_UP = 0.62;

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }

  // ------------------------------------------------------------------- Lenis
  var lenis = null;
  if (hasLenis && hasGSAP && !reduce.matches && !root.classList.contains('lite')) {
    lenis = new Lenis({ autoRaf: false, anchors: false });
    window.__lenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (time) { if (lenis) lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  if (hasGSAP) {
    gsap.registerPlugin(ScrollTrigger);
    if (hasSplit) gsap.registerPlugin(SplitText);
  } else {
    // Motion layer requested but the library did not load: keep the page static.
    root.classList.remove('anim');
    return;
  }

  reduce.addEventListener('change', function () {
    if (reduce.matches) {
      root.classList.remove('anim');
      if (lenis) { lenis.destroy(); lenis = null; }
      teardownPage();
    } else {
      root.classList.add('anim');
    }
  });

  // ------------------------------------------------------------ page lifecycle
  var pageObserver = null;
  var splitInstances = [];
  var pageIntro = null;

  function teardownPage() {
    if (pageObserver) { pageObserver.disconnect(); pageObserver = null; }
    splitInstances.forEach(function (s) { try { s.revert(); } catch (e) {} });
    splitInstances = [];
    if (hasGSAP) ScrollTrigger.getAll().forEach(function (t) { t.kill(); });
    if (pageIntro) { pageIntro.kill(); pageIntro = null; }
  }

  // ------------------------------------------------------------------- intro
  function introTimeline() {
    var tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    var brand = $('.brand');
    if (brand) tl.from(brand, { y: -14, opacity: 0, duration: 0.5 }, 0);
    var nav = $$('.site-nav a');
    if (nav.length) tl.from(nav, { y: -10, opacity: 0, duration: 0.45, stagger: 0.05 }, 0.05);
    var toggle = $('.theme-toggle');
    if (toggle) tl.from(toggle, { opacity: 0, scale: 0.8, duration: 0.4 }, 0.05);

    var headline = $('.profile-name') || $('.post h1');
    if (headline && hasSplit) {
      var split = new SplitText(headline, {
        type: 'lines,chars',
        mask: 'lines',
        linesClass: 'split-line',
        charsClass: 'split-char'
      });
      splitInstances.push(split);
      tl.from(split.chars, {
        yPercent: 118,
        rotate: 5,
        duration: 0.9,
        stagger: 0.016,
        ease: 'expo.out'
      }, 0.12);
    } else if (headline) {
      tl.from(headline, { y: 30, opacity: 0, duration: 0.8 }, 0.12);
    }

    var bits = [
      [$('.profile .avatar'), 0.16],
      [$('.profile-tagline'), 0.24],
      [$('.profile-bio'), 0.3],
      [$('.social'), 0.36],
      [$('.post .subtitle'), 0.24],
      [$('.post .meta'), 0.3],
      [$('.back-link'), 0.08]
    ];
    bits.forEach(function (pair) {
      if (pair[0]) tl.from(pair[0], { y: 18, opacity: 0, duration: 0.6 }, pair[1]);
    });

    var cover = $('.post-cover-wrap');
    if (cover) {
      tl.from(cover, { clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'expo.out' }, 0.3);
      var img = $('.post-cover', cover);
      if (img) tl.from(img, { scale: 1.18, duration: 1.2, ease: 'expo.out' }, 0.3);
    }
    return tl;
  }

  // ---------------------------------------------------------------- scroll UI
  function scrollUI() {
    var bar = $('.scroll-progress span');
    var header = $('#site-header');
    var last = window.scrollY;

    function update(y) {
      if (bar) {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
        bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      }
      if (header) {
        header.classList.toggle('is-stuck', y > 8);
        if (y < 120 || y < last - 2) header.classList.remove('is-hidden');
        else if (y > last + 2) header.classList.add('is-hidden');
      }
      last = y;
    }

    window.__scrollUI = update;
    if (lenis) {
      lenis.on('scroll', function (e) { update(e.scroll); });
    } else {
      window.addEventListener('scroll', function () { update(window.scrollY); }, { passive: true });
    }
    window.addEventListener('resize', function () { update(window.scrollY); });
    update(last);
  }

  // ------------------------------------------------------------------ reveals
  function setupReveals() {
    if (!hasGSAP || !('IntersectionObserver' in window)) return;
    var items = [];
    var seen = [];

    function add(el, type) {
      if (!el || seen.indexOf(el) !== -1) return;
      seen.push(el);
      items.push({ el: el, type: type });
    }

    $$('.cards .card').forEach(function (card) {
      add(card, 'card');
      var cover = $('.card-cover', card);
      if (cover) gsap.set(cover, { scale: 1.14 });
    });
    $$('.post-list li').forEach(function (li, i) {
      add(li, 'row');
      li.style.setProperty('--row-delay', Math.min(i * 0.035, 0.4) + 's');
    });
    $$('.toc, .tags, .post-nav').forEach(function (el) { add(el, 'fade'); });
    $$('.prose > *').forEach(function (node) {
      if (node.tagName === 'HR') return add(node, 'hr');
      if (node.classList.contains('codeblock')) return add(node, 'wipe');
      if (node.classList.contains('post-figure')) return add(node, 'figure');
      if (node.tagName === 'BLOCKQUOTE') return add(node, 'fade');
      if (/^H[23]$/.test(node.tagName)) return add(node, 'heading');
      add(node, 'fade');
    });
    $$('.section-title').forEach(function (el) { add(el, 'fade'); });

    items.forEach(function (it) {
      switch (it.type) {
        case 'card':
          gsap.set(it.el, { opacity: 0, y: 46 });
          break;
        case 'row':
          gsap.set(it.el, { opacity: 0, x: -14 });
          it.delay = it.el.style.getPropertyValue('--row-delay') || 0;
          break;
        case 'wipe':
          // hidden with opacity only: a clip-path on the observed element
          // zeroes its intersection rect and IntersectionObserver never fires
          gsap.set(it.el, { opacity: 0 });
          break;
        case 'figure':
          gsap.set(it.el, { opacity: 0, y: 22 });
          break;
        case 'heading':
          gsap.set(it.el, { opacity: 0, x: -28 });
          break;
        case 'hr':
          gsap.set(it.el, { scaleX: 0, transformOrigin: 'left center' });
          break;
        default:
          gsap.set(it.el, { opacity: 0, y: 26 });
      }
    });

    function play(it) {
      var el = it.el;
      var d = it.delay || 0;
      switch (it.type) {
        case 'card':
          gsap.to(el, { opacity: 1, y: 0, duration: 0.9, delay: d, ease: 'expo.out' });
          var cover = $('.card-cover', el);
          if (cover) gsap.to(cover, { scale: 1, duration: 1.3, delay: d, ease: 'expo.out' });
          break;
        case 'row':
          gsap.to(el, { opacity: 1, x: 0, duration: 0.6, delay: d, ease: 'expo.out' });
          break;
        case 'wipe':
          gsap.set(el, { clipPath: 'inset(0 100% 0 0)' });
          gsap.to(el, {
            clipPath: 'inset(0 0% 0 0)', opacity: 1, duration: 0.95, ease: 'expo.out',
            onComplete: function () { gsap.set(el, { clearProps: 'clipPath' }); }
          });
          break;
        case 'figure':
          gsap.set(el, { clipPath: 'inset(0 0 100% 0)' });
          gsap.to(el, {
            clipPath: 'inset(0 0 0% 0)', opacity: 1, y: 0, duration: 1, ease: 'expo.out',
            onComplete: function () { gsap.set(el, { clearProps: 'clipPath' }); }
          });
          break;
        case 'heading':
          gsap.to(el, { opacity: 1, x: 0, duration: 0.75, ease: 'expo.out' });
          break;
        case 'hr':
          gsap.to(el, { scaleX: 1, duration: 0.9, ease: 'expo.out' });
          break;
        default:
          gsap.to(el, { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out' });
      }
    }

    var byEl = items.map(function (it) { return it.el; });
    pageObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        pageObserver.unobserve(entry.target);
        var i = byEl.indexOf(entry.target);
        if (i !== -1) play(items[i]);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });

    items.forEach(function (it) { pageObserver.observe(it.el); });
  }

  // ---------------------------------------------------------------- parallax
  function setupParallax() {
    if (!hasGSAP || reduce.matches) return;
    var wrap = $('.post-cover-wrap');
    var img = wrap ? $('.post-cover', wrap) : null;
    if (img) {
      gsap.fromTo(img, { yPercent: -7 }, {
        yPercent: 7, ease: 'none',
        scrollTrigger: { trigger: wrap, start: 'top bottom', end: 'bottom top', scrub: 0.6 }
      });
    }
  }

  function mountPage() {
    teardownPage();
    pageIntro = introTimeline();
    setupReveals();
    setupParallax();
    ScrollTrigger.refresh();
    if (window.__scrollUI) window.__scrollUI(window.scrollY);
    if (lenis) lenis.resize();
    try { document.dispatchEvent(new CustomEvent('ikarus:mount')); } catch (e) {}
  }

  function init() {
    if (reduce.matches || !hasGSAP || !root.classList.contains('anim')) return;
    scrollUI();
    mountPage();
    setTimeout(function () { if (hasGSAP) ScrollTrigger.refresh(); }, 350);
    window.addEventListener('load', function () { if (hasGSAP) ScrollTrigger.refresh(); });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { if (hasGSAP) ScrollTrigger.refresh(); });
    }
    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { if (hasGSAP) ScrollTrigger.refresh(); }, 250);
    });

    // Smooth anchor jumps (TOC, skip-link) through Lenis
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || !lenis) return;
      var id = a.getAttribute('href').slice(1);
      var target = id && document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -84, duration: 1.1 });
      history.replaceState(history.state, '', '#' + id);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // ------------------------------------------------------------------- router
  var navigating = false;
  var curtain = $('#page-curtain');

  function curtainShow() {
    if (!curtain) return;
    curtain.style.display = 'flex';
    gsap.set(curtain, { yPercent: 100 });
  }
  function curtainHide(done) {
    if (!curtain) { if (done) done(); return; }
    gsap.to(curtain, {
      yPercent: -100, duration: CURTAIN_UP, ease: EASE,
      onComplete: function () {
        curtain.style.display = 'none';
        gsap.set(curtain, { clearProps: 'transform' });
        if (done) done();
      }
    });
  }
  function curtainReset() {
    if (curtain) {
      curtain.style.display = 'none';
      gsap.set(curtain, { clearProps: 'transform' });
    }
  }

  function fetchPage(url) {
    return fetch(url, { credentials: 'same-origin', headers: { 'X-Requested-With': 'fetch' } })
      .then(function (res) {
        if (!res.ok) throw new Error('http ' + res.status);
        return res.text();
      });
  }

  function swapPage(html, url, opts) {
    opts = opts || {};
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var nextMain = doc.getElementById('main');
    var curMain = document.getElementById('main');
    if (!nextMain || !curMain) throw new Error('no #main in target');

    teardownPage();
    curMain.replaceWith(nextMain);

    var nextNav = doc.querySelector('.site-nav');
    var curNav = document.querySelector('.site-nav');
    if (nextNav && curNav) curNav.replaceWith(nextNav);

    if (doc.title) document.title = doc.title;

    if (!opts.replace) history.pushState({ ikarus: true, scroll: 0 }, '', url);

    // The new document has a different height: refresh Lenis' limit BEFORE
    // asking it to scroll, or a shorter page leaves the viewport parked at
    // the previous page's scroll position (and Lenis clamps to the old limit).
    if (lenis) lenis.resize();
    var targetY = typeof opts.scrollY === 'number' ? opts.scrollY : 0;
    if (lenis) lenis.scrollTo(targetY, { immediate: true, force: true });
    else window.scrollTo(0, targetY);

    mountPage();
    if (lenis) lenis.resize();
    // hash target on the incoming page, if any
    var hash = url.split('#')[1];
    if (hash) {
      var el = document.getElementById(hash);
      if (el && lenis) lenis.scrollTo(el, { offset: -84, immediate: true, force: true });
    }
  }

  function softNavigate(url, opts) {
    opts = opts || {};
    if (navigating) return;
    navigating = true;
    var fallback = function () {
      navigating = false;
      curtainReset();
      window.location.href = url;
    };
    if (!curtain || reduce.matches) { window.location.href = url; return; }

    curtainShow();
    // Attach the rejection handler right away: the curtain takes half a second
    // to close, and an early 404/network rejection must not surface as an
    // unhandled rejection while that tween is still running.
    var fetched = fetchPage(url);
    var failure = null;
    fetched.catch(function (err) { failure = err; });

    gsap.to(curtain, {
      yPercent: 0, duration: CURTAIN_DOWN, ease: EASE,
      onComplete: function () {
        if (failure) { fallback(); return; }
        var timer = setTimeout(fallback, 4000);
        fetched.then(function (html) {
          clearTimeout(timer);
          try {
            swapPage(html, url, opts);
            navigating = false;
            curtainHide();
          } catch (err) {
            clearTimeout(timer);
            fallback();
          }
        }, function () {
          clearTimeout(timer);
          fallback();
        });
      }
    });
  }

  function isInternalLink(a) {
    if (!a || a.target === '_blank' || a.hasAttribute('download') || a.classList.contains('zoom-link')) return false;
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#' || href.indexOf('mailto:') === 0) return false;
    var url;
    try { url = new URL(href, location.href); } catch (e) { return false; }
    if (url.origin !== location.origin) return false;
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return false;
    if (url.href === location.href) return false;
    return url.href;
  }

  document.addEventListener('click', function (e) {
    if (!root.classList.contains('anim') || reduce.matches || !hasGSAP) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    var url = isInternalLink(a);
    if (!url) return;
    // remember where the reader was so Back can return there
    history.replaceState({ ikarus: true, scroll: window.scrollY }, '');
    e.preventDefault();
    softNavigate(url);
  });

  window.addEventListener('popstate', function (e) {
    if (!root.classList.contains('anim') || reduce.matches) return;
    var state = e.state || {};
    softNavigate(location.href, { replace: true, scrollY: typeof state.scroll === 'number' ? state.scroll : 0 });
  });

  // A cancelled navigation must never leave the curtain down.
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    navigating = false;
    curtainReset();
  });
})();
