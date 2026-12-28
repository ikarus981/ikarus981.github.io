(function () {
  var d = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  d.className += ' anim';
  var c = navigator.connection || {};
  var u = navigator.userAgent || '', im = u.indexOf('iPhone OS ');
  var iver = im > -1 ? parseFloat(u.slice(im + 10)) : 99;
  if ((navigator.hardwareConcurrency || 8) <= 2 || (navigator.deviceMemory || 8) <= 2 || c.saveData || iver < 16) d.className += ' lite';
})();
