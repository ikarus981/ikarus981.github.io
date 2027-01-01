/* CTF search: filters the .ctf-card list on the platform pages.
   Delegated on document so the soft router (which swaps #main) keeps it live. */
(function () {
  'use strict';

  function fold(s) {
    return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function apply(input) {
    var list = document.getElementById('ctf-results');
    if (!list) return;
    var cards = Array.prototype.slice.call(list.querySelectorAll('.ctf-card'));
    var query = fold(input.value.trim());
    var terms = query ? query.split(/\s+/) : [];
    var shown = 0;

    cards.forEach(function (card) {
      var hay = card.getAttribute('data-search') || '';
      var hit = terms.every(function (t) { return hay.indexOf(t) !== -1; });
      if (hit) { card.removeAttribute('hidden'); shown++; }
      else card.setAttribute('hidden', '');
    });

    var count = document.getElementById('ctf-count');
    if (count) {
      count.textContent = terms.length
        ? shown + ' of ' + cards.length + (cards.length === 1 ? ' writeup' : ' writeups')
        : cards.length + (cards.length === 1 ? ' writeup' : ' writeups');
    }
    var clear = document.getElementById('ctf-search-clear');
    if (clear) { if (query) clear.removeAttribute('hidden'); else clear.setAttribute('hidden', ''); }

    var empty = document.getElementById('ctf-empty');
    if (empty) {
      if (!shown && terms.length) {
        var q = empty.querySelector('.ctf-empty-q');
        if (q) q.textContent = input.value.trim();
        empty.removeAttribute('hidden');
      } else {
        empty.setAttribute('hidden', '');
      }
    }
  }

  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'ctf-search') apply(e.target);
  });

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('#ctf-search-clear');
    if (!btn) return;
    var input = document.getElementById('ctf-search');
    if (!input) return;
    input.value = '';
    apply(input);
    input.focus();
  });

  // Reset when arriving on a platform page through the soft router.
  document.addEventListener('ikarus:page', function () {
    var input = document.getElementById('ctf-search');
    if (input) { input.value = ''; apply(input); }
  });
})();
