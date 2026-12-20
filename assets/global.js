/* Natural State Running Gear — global.js */
document.addEventListener('DOMContentLoaded', function () {

  /* Shared helpers and page-wide (delegated) listeners are set up once. Anything bound to a particular element
     lives in init(root), which runs for the whole page and again for each section the theme editor re-renders. */

  /* ── Saved products (wishlist) ── */
  var SAVED_KEY = 'ns_saved_products';

  function getSaved() {
    try {
      return JSON.parse(localStorage.getItem(SAVED_KEY)) || [];
    } catch (e) {
      return [];
    }
  }

  function setSaved(items) {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(items));
    } catch (e) {}
  }

  function isSaved(handle) {
    return getSaved().some(function (p) { return p.handle === handle; });
  }

  function toggleSaved(product) {
    var items = getSaved();
    var idx = items.findIndex(function (p) { return p.handle === product.handle; });
    if (idx > -1) {
      items.splice(idx, 1);
    } else {
      items.push(product);
    }
    setSaved(items);
    updateSavedCount();
    return idx === -1;
  }

  function updateSavedCount() {
    var count = getSaved().length;
    document.querySelectorAll('.saved-count-badge').forEach(function (el) {
      el.textContent = count;
      el.style.display = count > 0 ? 'flex' : 'none';
    });
    document.querySelectorAll('.saved-count-text').forEach(function (el) {
      el.textContent = count;
    });
  }

  /* ── Save hearts: product page + product cards ── */
  function refreshSaveButtons() {
    document.querySelectorAll('[data-save]').forEach(function (btn) {
      var saved = isSaved(btn.dataset.handle);
      var title = btn.dataset.title || 'product';
      btn.classList.toggle('active', saved);
      btn.setAttribute('aria-pressed', saved ? 'true' : 'false');
      btn.setAttribute('aria-label', (saved ? 'Remove from saved: ' : 'Save: ') + title);
    });
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-save]');
    if (!btn) return;
    e.preventDefault();
    toggleSaved({
      handle: btn.dataset.handle,
      title: btn.dataset.title,
      image: btn.dataset.image,
      price: btn.dataset.price,
      url: btn.dataset.url
    });
    refreshSaveButtons();
  });

  /* ── Quick add to bag (product cards) ── */
  var ICON_PLUS = '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>';
  var ICON_CHECK = '<path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>';

  function updateCartCount(count) {
    document.querySelectorAll('[data-cart-count]').forEach(function (el) {
      el.textContent = count;
      el.hidden = count < 1;
    });
    document.querySelectorAll('[data-cart-count-text]').forEach(function (el) { el.textContent = count; });
    document.querySelectorAll('[data-cart-link]').forEach(function (a) {
      a.setAttribute('aria-label', 'Cart (' + count + ' items)');
    });
  }

  function closeQuickAdd(except) {
    document.querySelectorAll('.product-card.is-picking').forEach(function (card) {
      if (card === except) return;
      card.classList.remove('is-picking');
      var toggle = card.querySelector('[data-quick-add-toggle]');
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
    });
  }

  function quickAdd(trigger) {
    var card = trigger.closest('[data-product-card]');
    var wrap = trigger.closest('.quick-add');
    if (!card || !wrap || wrap.classList.contains('is-busy')) return;
    var main = wrap.querySelector('.quick-add__btn');
    var label = main.querySelector('.quick-add__label');
    var icon = main.querySelector('.quick-add__icon');
    var status = wrap.querySelector('[data-quick-add-status]');

    function reset(delay) {
      setTimeout(function () {
        main.disabled = false;
        wrap.classList.remove('is-busy');
        if (label) label.textContent = 'Quick add';
        if (icon) icon.innerHTML = ICON_PLUS;
      }, delay);
    }

    wrap.classList.add('is-busy');
    main.disabled = true;
    if (label) label.textContent = 'Adding…';

    fetch(wrap.dataset.addUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ items: [{ id: Number(trigger.dataset.variantId), quantity: 1 }] })
    })
      .then(function (res) {
        return res.json().then(function (data) { return { ok: res.ok, data: data }; });
      })
      .then(function (r) {
        if (!r.ok) throw new Error((r.data && (r.data.description || r.data.message)) || 'Could not add to bag');
        return fetch(wrap.dataset.cartUrl, { headers: { 'Accept': 'application/json' } })
          .then(function (res) { return res.json(); });
      })
      .then(function (cart) {
        updateCartCount(cart.item_count);
        closeQuickAdd();
        if (label) label.textContent = 'Added';
        if (icon) icon.innerHTML = ICON_CHECK;
        if (status) status.textContent = 'Added to bag';
        reset(2000);
      })
      .catch(function (err) {
        if (label) label.textContent = 'Try again';
        if (status) status.textContent = err.message;
        reset(3000);
      });
  }

  document.addEventListener('click', function (e) {
    var add = e.target.closest('[data-quick-add]');
    if (add) { e.preventDefault(); quickAdd(add); return; }

    var toggle = e.target.closest('[data-quick-add-toggle]');
    if (toggle) {
      var card = toggle.closest('[data-product-card]');
      var open = !card.classList.contains('is-picking');
      closeQuickAdd(card);
      card.classList.toggle('is-picking', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) {
        var first = card.querySelector('.quick-add__size:not(:disabled)');
        if (first) first.focus({ preventScroll: true });
      }
      return;
    }

    var close = e.target.closest('[data-quick-add-close]');
    if (close) {
      var c = close.closest('[data-product-card]');
      closeQuickAdd();
      var t = c && c.querySelector('[data-quick-add-toggle]');
      if (t) t.focus({ preventScroll: true });
      return;
    }

    if (!e.target.closest('.quick-add')) closeQuickAdd();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeQuickAdd();
  });

  /* ── Saved products drawer ── */
  function renderSavedGrid() {
    var savedGrid = document.getElementById('SavedGrid');
    var savedEmpty = document.getElementById('SavedEmpty');
    if (!savedGrid) return;
    savedGrid.innerHTML = '';
    var savedItems = getSaved();

    if (savedItems.length === 0) {
      if (savedEmpty) savedEmpty.style.display = 'block';
      return;
    }
    if (savedEmpty) savedEmpty.style.display = 'none';

    savedItems.forEach(function (p) {
      var card = document.createElement('a');
      card.href = p.url;
      card.className = 'product-card';

      var media = document.createElement('div');
      media.className = 'product-card__media';
      var img = document.createElement('img');
      img.className = 'img-primary';
      img.loading = 'lazy';
      img.src = p.image;
      img.alt = p.title;
      media.appendChild(img);
      card.appendChild(media);

      var title = document.createElement('p');
      title.className = 'product-card__title';
      title.textContent = p.title;
      card.appendChild(title);

      var price = document.createElement('p');
      price.className = 'product-card__price';
      price.textContent = p.price;
      card.appendChild(price);

      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'saved-remove';
      remove.dataset.handle = p.handle;
      remove.setAttribute('aria-label', 'Remove from saved');
      remove.textContent = 'Remove';
      card.appendChild(remove);

      savedGrid.appendChild(card);
    });

    savedGrid.querySelectorAll('.saved-remove').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        setSaved(getSaved().filter(function (p) { return p.handle !== btn.dataset.handle; }));
        updateSavedCount();
        refreshSaveButtons();
        btn.closest('.product-card').remove();
        if (getSaved().length === 0 && savedEmpty) savedEmpty.style.display = 'block';
      });
    });
  }

  function openSavedDrawer() {
    renderSavedGrid();
    document.getElementById('SavedDrawer')?.classList.add('open');
  }

  /* ── Shipping destination: pre-fill the checkout country ── */
  var SHIP_KEY = 'ns_ship_to';

  function applyShipTo(name) {
    document.querySelectorAll('form[action$="/cart"]').forEach(function (form) {
      if (!form.querySelector('[name="checkout"]')) return;
      var input = form.querySelector('input[name="checkout[shipping_address][country]"]');
      if (!input) {
        input = document.createElement('input');
        input.type = 'hidden';
        input.name = 'checkout[shipping_address][country]';
        form.appendChild(input);
      }
      input.value = name;
    });
    document.querySelectorAll('[data-ship-to-label]').forEach(function (el) { el.textContent = name; });
    document.querySelectorAll('[data-ship-to-note]').forEach(function (el) { el.hidden = !name; });
  }

  /* ── Email addresses in page text become mailto links (policies are Shopify-generated plain text) ── */
  function linkEmails(root) {
    var re = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
    var skip = 'a, script, style, textarea, input, select, option, button, summary, code, pre, [contenteditable]';
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue || n.nodeValue.indexOf('@') === -1) return NodeFilter.FILTER_REJECT;
        return n.parentElement && n.parentElement.closest(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var text = node.nodeValue, last = 0, m, frag = document.createDocumentFragment();
      re.lastIndex = 0;
      while ((m = re.exec(text))) {
        if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        var a = document.createElement('a');
        a.href = 'mailto:' + m[0];
        a.textContent = m[0];
        frag.appendChild(a);
        last = m.index + m[0].length;
      }
      if (last === 0) return;
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
  }

  function init(root) {

    /* ── Product page: buy bars. Phones always show the bottom bar (.product-actions). On desktop a slim bar
          appears once the Add to bag button has scrolled out of view. The footer keeps clear of whichever is showing. ── */
    var buyBar = root.querySelector('.product-actions');
    var deskBar = root.querySelector('[data-buy-bar]');
    var addBtn = root.querySelector('#AddToCart');
    if (buyBar) {
      var setBarHeight = function () {
        var h = 0;
        if (window.getComputedStyle(buyBar).position === 'fixed') h = buyBar.offsetHeight;
        else if (deskBar && deskBar.classList.contains('is-visible')) h = deskBar.offsetHeight;
        document.documentElement.style.setProperty('--buy-bar-h', h + 'px');
      };
      var updateDeskBar = function () {
        if (!deskBar || !addBtn) return;
        var r = addBtn.getBoundingClientRect();
        var show = r.bottom < 0 && window.getComputedStyle(buyBar).position !== 'fixed';   // scrolled past it, not just below the fold
        deskBar.classList.toggle('is-visible', show);
        setBarHeight();
      };
      setBarHeight();
      updateDeskBar();
      window.addEventListener('resize', function () { setBarHeight(); updateDeskBar(); });
      window.addEventListener('scroll', updateDeskBar, { passive: true });
      if (window.ResizeObserver) new ResizeObserver(setBarHeight).observe(buyBar);
    }

    /* ── Product highlights: swipeable row; on desktop it can also be pinned and moved sideways by the page scroll ── */
    root.querySelectorAll('[data-highlights]').forEach(function (sec) {
      var pin = sec.querySelector('[data-highlights-pin]');
      var sticky = sec.querySelector('[data-highlights-sticky]');
      var viewport = sec.querySelector('[data-highlights-viewport]');
      var track = sec.querySelector('[data-highlights-track]');
      var bar = sec.querySelector('[data-highlights-bar]');
      var prev = sec.querySelector('[data-highlights-prev]');
      var next = sec.querySelector('[data-highlights-next]');
      var cards = Array.prototype.slice.call(sec.querySelectorAll('[data-highlights-card]'));
      var wide = window.matchMedia('(min-width: 850px)');
      var still = window.matchMedia('(prefers-reduced-motion: reduce)');
      var extra = 0, ticking = false;
      if (!viewport || !track || !cards.length) return;

      function pinned() { return sec.hasAttribute('data-pinned'); }
      function startPad() { return parseFloat(window.getComputedStyle(viewport).paddingLeft) || 0; }

      // how far the row still has to travel sideways
      function measure() {
        var wantPin = sec.getAttribute('data-mode') === 'pin' && wide.matches && !still.matches;
        sec.removeAttribute('data-pinned');
        pin.style.height = ''; track.style.transform = '';
        if (wantPin) {
          var travel = track.scrollWidth + startPad() * 2 - viewport.clientWidth;
          if (travel > 120) {
            sec.setAttribute('data-pinned', '');
            extra = travel;
            pin.style.height = (sticky.offsetHeight + extra) + 'px';
          }
        }
        update();
      }

      function progress() {
        if (pinned()) {
          var top = pin.getBoundingClientRect().top;
          return extra ? Math.min(1, Math.max(0, -top / extra)) : 0;
        }
        var max = viewport.scrollWidth - viewport.clientWidth;
        return max > 0 ? viewport.scrollLeft / max : 0;
      }

      function update() {
        ticking = false;
        var p = progress();
        if (pinned()) track.style.transform = 'translate3d(' + (-p * extra).toFixed(1) + 'px,0,0)';
        if (bar) bar.parentNode.style.setProperty('--p', p.toFixed(3));
        if (prev) prev.disabled = p <= 0.01;
        if (next) next.disabled = p >= 0.99;
        if (!still.matches) {
          // photos drift a little against the card as it crosses the screen
          var mid = window.innerWidth / 2;
          cards.forEach(function (c) {
            var r = c.getBoundingClientRect();
            var d = (r.left + r.width / 2 - mid) / window.innerWidth;
            c.style.setProperty('--shift', Math.max(-1, Math.min(1, d * 2)).toFixed(3));
          });
        }
      }
      function onScroll() { if (!ticking) { ticking = true; window.requestAnimationFrame(update); } }

      function scrollToCard(i, smooth) {
        var c = cards[Math.max(0, Math.min(cards.length - 1, i))];
        if (!c) return;
        var behavior = smooth && !still.matches ? 'smooth' : 'auto';
        if (pinned()) {
          var want = Math.min(extra, Math.max(0, c.offsetLeft));
          window.scrollTo({ top: pin.getBoundingClientRect().top + window.pageYOffset + want, behavior: behavior });
        } else {
          viewport.scrollTo({ left: c.offsetLeft - startPad(), behavior: behavior });
        }
      }
      function currentCard() {
        var x = pinned() ? progress() * extra : viewport.scrollLeft;
        var idx = 0;
        cards.forEach(function (c, i) { if (c.offsetLeft - startPad() <= x + 8) idx = i; });
        return idx;
      }
      if (prev) prev.addEventListener('click', function () { scrollToCard(currentCard() - 1, true); });
      if (next) next.addEventListener('click', function () { scrollToCard(currentCard() + 1, true); });

      viewport.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', measure);
      if (wide.addEventListener) { wide.addEventListener('change', measure); still.addEventListener('change', measure); }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
      window.addEventListener('load', measure);
      measure();

      // theme editor: selecting a card brings it into view
      sec.addEventListener('shopify:block:select', function (e) {
        var c = e.target.closest('[data-highlights-card]');
        if (c) scrollToCard(cards.indexOf(c), true);
      });
    });

    /* ── Collection on phones: filter & sort sheet ── */
    var filterSheet = root.querySelector('[data-filter-sheet]');
    if (filterSheet && typeof filterSheet.showModal === 'function') {
      root.querySelector('[data-filter-open]')?.addEventListener('click', function () { filterSheet.showModal(); });
      filterSheet.querySelector('[data-filter-close]')?.addEventListener('click', function () { filterSheet.close(); });
      filterSheet.addEventListener('click', function (e) { if (e.target === filterSheet) filterSheet.close(); });
    }

    /* ── Collection on phones: one or two products per row (remembered) ── */
    var collGrid = root.querySelector('[data-collection-grid]');
    var viewButtons = root.querySelectorAll('[data-grid-view]');
    function setGridView(view) {
      collGrid?.classList.toggle('product-grid--single', view === 'single');
      viewButtons.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.gridView === view ? 'true' : 'false'); });
    }
    if (viewButtons.length) {
      var savedView = null;
      try { savedView = localStorage.getItem('ns_grid_view'); } catch (e) {}
      setGridView(savedView === 'single' ? 'single' : 'grid');
      viewButtons.forEach(function (b) {
        b.addEventListener('click', function () {
          setGridView(b.dataset.gridView);
          try { localStorage.setItem('ns_grid_view', b.dataset.gridView); } catch (e) {}
        });
      });
    }

    /* ── Mobile drawer ── */
    var drawer = root.querySelector('#MobileDrawer');
    root.querySelector('#DrawerOpen')?.addEventListener('click', function () {
      drawer?.classList.add('open');
    });
    root.querySelector('#DrawerClose')?.addEventListener('click', function () {
      drawer?.classList.remove('open');
    });
    drawer?.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { drawer.classList.remove('open'); });
    });

    /* ── Product gallery hover zoom: the image follows the cursor inside its frame ── */
    var galleryFrame = root.querySelector('.gallery__main');
    if (galleryFrame && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      galleryFrame.addEventListener('mousemove', function (e) {
        var r = galleryFrame.getBoundingClientRect();
        galleryFrame.style.setProperty('--zoom-x', ((e.clientX - r.left) / r.width * 100) + '%');
        galleryFrame.style.setProperty('--zoom-y', ((e.clientY - r.top) / r.height * 100) + '%');
      });
      galleryFrame.addEventListener('mouseleave', function () {
        galleryFrame.style.removeProperty('--zoom-x');
        galleryFrame.style.removeProperty('--zoom-y');
      });
    }

    /* ── Size guide modal ── */
    var sizeGuide = root.querySelector('[data-size-guide]');
    if (sizeGuide && typeof sizeGuide.showModal === 'function') {
      root.querySelectorAll('[data-size-guide-open]').forEach(function (btn) {
        btn.addEventListener('click', function () { sizeGuide.showModal(); });
      });
      sizeGuide.querySelector('[data-size-guide-close]')?.addEventListener('click', function () { sizeGuide.close(); });
      sizeGuide.addEventListener('click', function (e) { if (e.target === sizeGuide) sizeGuide.close(); });
    }

    /* ── Product gallery thumbs ── */
    root.querySelectorAll('.gallery__thumb').forEach(function (thumb) {
      thumb.addEventListener('click', function () {
        var src = thumb.dataset.src;
        var main = root.querySelector('#GalleryMain');
        if (main && src) main.src = src;
        root.querySelectorAll('.gallery__thumb').forEach(function (t) { t.classList.remove('active'); });
        thumb.classList.add('active');
      });
    });

    /* ── Variant swatch → hidden select sync ── */
    var select = root.querySelector('#VariantSelect');
    if (select) {
      root.querySelectorAll('.swatch').forEach(function (btn) {
        btn.addEventListener('click', function () {
          btn.closest('.swatches').querySelectorAll('.swatch').forEach(function (s) { s.classList.remove('active'); });
          btn.classList.add('active');
          syncVariant();
        });
      });

      function syncVariant() {
        var values = [];
        root.querySelectorAll('.swatches').forEach(function (group) {
          var active = group.querySelector('.swatch.active');
          if (active) values.push(active.dataset.value);
        });
        var label = values.join(' / ');
        var matched = Array.from(select.options).find(function (o) { return o.text.includes(label); });
        if (matched) {
          select.value = matched.value;
          var avail = !matched.disabled;
          var btn = root.querySelector('#AddToCart');
          if (btn) {
            btn.disabled = !avail;
            btn.textContent = avail ? 'Add to bag \u2022 ' + matched.dataset.price : 'Sold out';
          }
          var barBtn = root.querySelector('[data-buy-bar-btn]');
          if (barBtn) {
            barBtn.disabled = !avail;
            barBtn.textContent = avail ? 'Add to bag \u2022 ' + matched.dataset.price : 'Sold out';
          }
          var saveBtn = root.querySelector('#SaveProduct');
          if (saveBtn) saveBtn.dataset.price = matched.dataset.price;
        }
      }
    }

    updateSavedCount();

    refreshSaveButtons();

    /* ── Saved drawer: open and close ── */
    root.querySelector('#SavedOpen')?.addEventListener('click', openSavedDrawer);
    root.querySelector('#SavedOpenMobile')?.addEventListener('click', function () {
      document.getElementById('MobileDrawer')?.classList.remove('open');
      openSavedDrawer();
    });
    root.querySelector('#SavedDrawerClose')?.addEventListener('click', function () {
      document.getElementById('SavedDrawer')?.classList.remove('open');
    });

    /* ── Shipping destination: remember the choice ── */
    var shipSelect = root.querySelector('[data-ship-to-select]');

    if (shipSelect) {
      var storedShip = null;
      try { storedShip = localStorage.getItem(SHIP_KEY); } catch (e) {}
      if (storedShip) {
        var match = Array.from(shipSelect.options).find(function (o) { return o.value === storedShip; });
        if (match) shipSelect.value = storedShip;
      }
      var chosen = shipSelect.options[shipSelect.selectedIndex];
      if (chosen) applyShipTo(chosen.dataset.name || chosen.text);
      shipSelect.addEventListener('change', function () {
        var opt = shipSelect.options[shipSelect.selectedIndex];
        try { localStorage.setItem(SHIP_KEY, shipSelect.value); } catch (e) {}
        applyShipTo(opt.dataset.name || opt.text);
      });
    }

    /* ── Footer country selector: submit on change ── */
    root.querySelectorAll('[data-localization-select]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        var form = sel.closest('form');
        if (form) form.submit();
      });
    });

    /* ── Reviews: side panel ── */
    var reviewPanel = root.querySelector('#ReviewPanel');
    var reviewLastFocus = null;

    function openReviewPanel() {
      if (!reviewPanel) return;
      reviewLastFocus = document.activeElement;
      reviewPanel.classList.add('is-open');
      reviewPanel.setAttribute('aria-hidden', 'false');
      document.documentElement.classList.add('no-scroll');
      setTimeout(function () {
        var first = reviewPanel.querySelector('input:not([type=hidden]), select, textarea') ||
                    reviewPanel.querySelector('[data-review-close]');
        if (first) first.focus({ preventScroll: true });
      }, 60);
    }

    function closeReviewPanel() {
      if (!reviewPanel) return;
      reviewPanel.classList.remove('is-open');
      reviewPanel.setAttribute('aria-hidden', 'true');
      document.documentElement.classList.remove('no-scroll');
      if (reviewLastFocus && reviewLastFocus.focus) reviewLastFocus.focus({ preventScroll: true });
    }

    root.querySelectorAll('[data-review-open]').forEach(function (btn) {
      btn.addEventListener('click', openReviewPanel);
    });
    root.querySelectorAll('[data-review-close]').forEach(function (el) {
      el.addEventListener('click', closeReviewPanel);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && reviewPanel && reviewPanel.classList.contains('is-open')) closeReviewPanel();
    });
    if (reviewPanel && reviewPanel.dataset.openOnLoad === 'true') openReviewPanel();

    /* ── Our mission: scroll rail controls ── */
    root.querySelectorAll('[data-rail-wrap]').forEach(function (wrap) {
      var rail = wrap.querySelector('[data-rail]');
      var prev = wrap.querySelector('[data-rail-prev]');
      var next = wrap.querySelector('[data-rail-next]');
      var bar = wrap.querySelector('[data-rail-progress]');
      if (!rail) return;

      function step() {
        var tile = rail.querySelector('li');
        return tile ? tile.getBoundingClientRect().width + 16 : rail.clientWidth * 0.8;
      }
      function update() {
        var max = rail.scrollWidth - rail.clientWidth;
        var pos = max > 0 ? rail.scrollLeft / max : 1;
        if (bar) bar.style.width = Math.max(rail.clientWidth / rail.scrollWidth, pos) * 100 + '%';
        if (prev) prev.disabled = rail.scrollLeft <= 1;
        if (next) next.disabled = rail.scrollLeft >= max - 1;
      }
      if (prev) prev.addEventListener('click', function () { rail.scrollBy({ left: -step(), behavior: 'smooth' }); });
      if (next) next.addEventListener('click', function () { rail.scrollBy({ left: step(), behavior: 'smooth' }); });
      rail.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update);
      update();
    });

    /* ── Quality showcase: hotspots ── */
    root.querySelectorAll('[data-hotspots]').forEach(function (stage) {
      var spots = stage.querySelectorAll('.hotspot');
      function closeAll(except) {
        spots.forEach(function (s) {
          if (s === except) return;
          s.classList.remove('is-open');
          var d = s.querySelector('.hotspot__dot');
          if (d) d.setAttribute('aria-expanded', 'false');
        });
      }
      spots.forEach(function (spot) {
        var dot = spot.querySelector('.hotspot__dot');
        if (!dot) return;
        dot.addEventListener('click', function (e) {
          e.stopPropagation();
          var open = !spot.classList.contains('is-open');
          closeAll(spot);
          spot.classList.toggle('is-open', open);
          dot.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
      });
      document.addEventListener('click', function (e) { if (!stage.contains(e.target)) closeAll(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
    });

    /* ── Announcement marquee: constant speed in px/s whatever the screen or message length ── */
    root.querySelectorAll('[data-marquee-speed]').forEach(function (bar) {
      var speed = parseFloat(bar.getAttribute('data-marquee-speed')) || 22;
      var track = bar.querySelector('.announcement-bar__track');
      var group = bar.querySelector('.announcement-bar__group');
      if (!track || !group) return;
      function setSpeed() {
        var w = group.getBoundingClientRect().width;
        if (w) track.style.animationDuration = (w / speed) + 's';
      }
      setSpeed();
      window.addEventListener('resize', setSpeed);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(setSpeed);
    });

    /* ── Hero background video: play/pause, and no autoplay for reduced motion ── */
    root.querySelectorAll('[data-hero-video]').forEach(function (video) {
      var btn = video.parentElement.querySelector('[data-hero-video-toggle]');
      function sync() {
        if (!btn) return;
        var paused = video.paused;
        btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
        btn.setAttribute('aria-label', paused ? 'Play background video' : 'Pause background video');
      }
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        video.removeAttribute('autoplay');
        video.pause();
      }
      video.addEventListener('play', sync);
      video.addEventListener('pause', sync);
      if (btn) btn.addEventListener('click', function () {
        if (video.paused) { var p = video.play(); if (p && p.catch) p.catch(function () {}); } else { video.pause(); }
      });
      sync();
    });

    /* ── Hero: background eases into a blur as the page scrolls ── */
    var heroReduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.querySelectorAll('.hero').forEach(function (hero) {
      var bg = hero.querySelector('.hero__bg');
      if (!bg || heroReduce) return;
      var MAX_BLUR = 20;      // px at full scroll
      var MAX_SCALE = 0.1;    // grows a little so blurred edges never show
      var current = 0, target = 0, raf = 0;

      function paint() {
        bg.style.setProperty('--hero-blur', (current * MAX_BLUR).toFixed(2) + 'px');
        bg.style.setProperty('--hero-scale', (1 + current * MAX_SCALE).toFixed(4));
      }
      function tick() {
        current += (target - current) * 0.1;    // easing factor: higher = quicker catch-up
        if (Math.abs(target - current) < 0.001) current = target;
        paint();
        raf = current === target ? 0 : requestAnimationFrame(tick);
      }
      function onScroll() {
        var range = hero.offsetHeight * 0.7;
        target = Math.min(Math.max(window.scrollY / range, 0), 1);
        if (!raf) raf = requestAnimationFrame(tick);
      }
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      onScroll();
    });

    /* ── Mission story: pinned stage; backgrounds and words are scrubbed directly by scroll position ── */
    root.querySelectorAll('[data-story]').forEach(function (sec) {
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var stateEls = sec.querySelectorAll('[data-story-state]');
      var dots = sec.querySelectorAll('[data-story-dot]');
      if (reduce || stateEls.length < 2) return;

      function clamp(v) { return Math.min(Math.max(v, 0), 1); }

      // Split each headline into word spans (kept in line order) so words can reveal one by one
      function splitWords(el) {
        var words = [], line = 0, frag = document.createDocumentFragment();
        Array.prototype.slice.call(el.childNodes).forEach(function (node) {
          if (node.nodeType === 3) {
            node.textContent.split(/(\s+)/).forEach(function (part) {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
              var w = document.createElement('span');
              w.className = 'mstory__w';
              w.textContent = part;
              frag.appendChild(w);
              words.push({ el: w, line: line });
            });
          } else if (node.nodeName === 'BR') {
            frag.appendChild(node.cloneNode());
            line++;
          }
        });
        el.textContent = '';
        el.appendChild(frag);
        return words;
      }

      var mobileMQ = window.matchMedia('(max-width: 749px)');
      var probe = sec.querySelector('[data-story-probe]');
      var STAGGER = 35, BASE = 150;   // ms between words / before the first word, so the background leads
      var states = Array.prototype.map.call(stateEls, function (el) {
        var text = el.querySelector('.mstory__text');
        var words = text ? splitWords(text) : [];
        var last = 0;                        // a short beat between lines of one headline
        words.forEach(function (w, k) { w.pos = k + w.line * 2; last = Math.max(last, w.pos); });
        // supporting text and the button follow the headline in the same sequence
        ['.mstory__body', '.mstory__cta'].forEach(function (sel) {
          var extra = el.querySelector(sel);
          if (extra) { last += 3; words.push({ el: extra, pos: last }); }
        });
        var label = el.querySelector('.mstory__label');
        if (label) { label.classList.add('mstory__r'); label.style.setProperty('--d', BASE + 'ms'); }
        words.forEach(function (w) { w.el.classList.add('mstory__r'); });
        return { el: el, words: words, label: label };
      });

      // every item gets a fixed delay, so a slide always plays out in full whatever the scroll speed; phones get a tighter rhythm
      function setTimings() {
        STAGGER = mobileMQ.matches ? 20 : 35;
        BASE = mobileMQ.matches ? 60 : 150;
        states.forEach(function (s) {
          if (s.label) s.label.style.setProperty('--d', BASE + 'ms');
          s.words.forEach(function (w) { w.el.style.setProperty('--d', (BASE + w.pos * STAGGER) + 'ms'); });
        });
      }
      setTimings();
      if (mobileMQ.addEventListener) mobileMQ.addEventListener('change', setTimings);

      // The largest the viewport gets (address bar hidden). Measured on resize only, so scroll maths stays steady while a phone's toolbar moves.
      var vh = window.innerHeight;
      function measure() { vh = (probe && probe.offsetHeight) || window.innerHeight; }
      measure();

      sec.setAttribute('data-ready', '');
      var current = -2, ticking = false;

      function update() {
        ticking = false;
        var r = sec.getBoundingClientRect();
        var n = states.length, m = mobileMQ.matches;
        var step = parseFloat(sec.getAttribute(m ? 'data-step-m' : 'data-step')) || 0;
        var travelVh = m ? n * step : Math.max(n * step - 100, 40);    // must match --travel in the stylesheet
        var travel = travelVh / 100 * vh;
        var p = travel > 0 ? clamp(-r.top / travel) : 0;
        var x = p * n;                       // 0 .. n, one unit per slide
        var raw = x + 0.12;                  // a slide takes over slightly before its boundary
        var idx = Math.min(n - 1, Math.floor(raw));

        // the first slide's words start once the section scrolls into view
        if (r.top > vh * 0.35) idx = -1;

        // hysteresis so hovering on a boundary doesn't flicker
        if (current >= 0 && idx !== current && idx >= 0 && Math.abs(raw - (current + 0.5)) < 0.5 + 0.04) idx = current;

        if (idx === current) return;
        current = idx;
        stateEls.forEach(function (el, i) {
          el.classList.toggle('is-in', i <= Math.max(idx, 0));    // earlier slides stay underneath
          el.classList.toggle('is-seen', i <= idx);               // photo settles once, the first time its slide arrives
          el.classList.toggle('is-active', i === idx);            // the slide whose words are showing
        });
        dots.forEach(function (d, i) { d.classList.toggle('is-active', i === Math.max(idx, 0)); });
      }
      function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', function () { measure(); onScroll(); });
      // Theme editor: selecting a slide scrolls the story to it, so you can see what you're editing
      sec.addEventListener('shopify:block:select', function (e) {
        var i = Array.prototype.indexOf.call(stateEls, e.target);
        if (i < 0) return;
        var n = states.length, m = mobileMQ.matches;
        var step = parseFloat(sec.getAttribute(m ? 'data-step-m' : 'data-step')) || 0;
        var travel = (m ? n * step : Math.max(n * step - 100, 40)) / 100 * vh;
        window.scrollTo(0, sec.getBoundingClientRect().top + window.scrollY + (i + 0.4) / n * travel);
      });
      update();
    });
  }

  init(document);
  var mainEl = document.getElementById('MainContent');
  if (mainEl) linkEmails(mainEl);
  document.addEventListener('shopify:section:load', function (e) { init(e.target); linkEmails(e.target); });
});
