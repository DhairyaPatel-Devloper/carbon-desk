// Small helpers for the docs site: the late links, copy buttons, the current page in the menu.
(function () {
  var links = window.CARBON_DESK || {};
  document.querySelectorAll('[data-link]').forEach(function (el) {
    var url = links[el.getAttribute('data-link')];
    if (url) { el.setAttribute('href', url); el.hidden = false; } else { el.hidden = true; }
  });
  document.querySelectorAll('[data-needs]').forEach(function (el) {
    el.hidden = !links[el.getAttribute('data-needs')];
  });
  document.querySelectorAll('[data-without]').forEach(function (el) {
    el.hidden = Boolean(links[el.getAttribute('data-without')]);
  });
  document.querySelectorAll('.copy').forEach(function (box) {
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Copy';
    button.addEventListener('click', function () {
      var text = box.querySelector('pre').textContent.trim();
      var done = function () { button.textContent = 'Copied'; setTimeout(function () { button.textContent = 'Copy'; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () {});
    });
    box.appendChild(button);
  });
  var here = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav a').forEach(function (a) {
    if (a.getAttribute('href') === here || (here === 'index.html' && a.getAttribute('href') === './')) a.setAttribute('aria-current', 'page');
  });
})();
