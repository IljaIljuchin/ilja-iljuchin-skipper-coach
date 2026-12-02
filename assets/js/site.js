// Small site helpers, loaded on every page.
(function () {
  // Footer: current copyright year and the page's last update date.
  // The <time datetime> value is stamped by .githooks/pre-commit.
  // Date format follows the page language (<html lang="cs"> on Czech pages).
  var locale = document.documentElement.lang === 'cs' ? 'cs-CZ' : 'en-GB';
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
  document.querySelectorAll('time.last-updated').forEach(function (el) {
    var updated = new Date(el.getAttribute('datetime'));
    if (isNaN(updated)) return;
    el.textContent = updated.toLocaleDateString(locale, {
      day: 'numeric', month: 'long', year: 'numeric'
    });
  });
  // References: one quote at a time, dots to switch, gentle autoplay.
  // Blocks stay hidden until real quotes exist; add ?references to the URL to preview them.
  var preview = /[?&]references\b/.test(location.search);
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('[data-references]').forEach(function (box) {
    if (preview) box.hidden = false;
    var items = box.querySelectorAll('.reference');
    if (items.length < 2) return;
    var dots = document.createElement('div');
    dots.className = 'references-dots';
    var current = 0, timer = null;
    var label = locale === 'cs-CZ' ? 'Zobrazit referenci ' : 'Show reference ';
    function show(i) {
      items[current].classList.remove('is-active');
      dots.children[current].removeAttribute('aria-current');
      current = (i + items.length) % items.length;
      items[current].classList.add('is-active');
      dots.children[current].setAttribute('aria-current', 'true');
    }
    items.forEach(function (item, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', label + (i + 1));
      b.addEventListener('click', function () { show(i); });
      dots.appendChild(b);
    });
    dots.children[0].setAttribute('aria-current', 'true');
    box.querySelector('.wrap').appendChild(dots);
    function start() { if (!calm && !timer) timer = setInterval(function () { show(current + 1); }, 8000); }
    function stop() { clearInterval(timer); timer = null; }
    box.addEventListener('mouseenter', stop);
    box.addEventListener('mouseleave', start);
    box.addEventListener('focusin', stop);
    box.addEventListener('focusout', start);
    start();
  });
  // Phones: long intro texts show the first paragraph and a "Read more" button.
  // Desktop always shows the full text; without JavaScript everything stays visible.
  var phone = window.matchMedia ? window.matchMedia('(max-width: 620px)') : null;
  document.querySelectorAll('.content .bio').forEach(function (bio) {
    var paras = bio.querySelectorAll(':scope > p');
    if (paras.length < 2) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'read-more';
    var more = locale === 'cs-CZ' ? 'Číst dál' : 'Read more';
    var less = locale === 'cs-CZ' ? 'Zobrazit méně' : 'Show less';
    btn.textContent = more;
    btn.setAttribute('aria-expanded', 'false');
    paras[paras.length - 1].after(btn);
    bio.classList.add('is-collapsible', 'is-collapsed');
    btn.addEventListener('click', function () {
      var open = bio.classList.toggle('is-collapsed') === false;
      btn.textContent = open ? less : more;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });
  // Phones: long card lists show the first cards and a "Show more" button (data-show-more="2").
  // Desktop always shows every card; without JavaScript everything stays visible.
  document.querySelectorAll('[data-show-more]').forEach(function (grid) {
    var keep = parseInt(grid.getAttribute('data-show-more'), 10) || 2;
    var hidden = grid.children.length - keep;
    if (hidden < 1) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'read-more show-more';
    var more = (locale === 'cs-CZ' ? 'Zobrazit další (' : 'Show more (') + hidden + ')';
    var less = locale === 'cs-CZ' ? 'Zobrazit méně' : 'Show less';
    btn.textContent = more;
    btn.setAttribute('aria-expanded', 'false');
    grid.after(btn);
    grid.classList.add('is-collapsed');
    btn.addEventListener('click', function () {
      var open = grid.classList.toggle('is-collapsed') === false;
      btn.textContent = open ? less : more;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (!open) grid.scrollIntoView({ block: 'start' });
    });
  });
})();
