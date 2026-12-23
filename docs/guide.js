// Shows the steps for one computer. Without this script all three are there, each under its own name.
(function () {
  'use strict';
  var buttons = [].slice.call(document.querySelectorAll('.systems button')), guess = document.getElementById('guess');
  function choose(os) {
    document.documentElement.setAttribute('data-chosen', os);
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-os') === os)); });
  }
  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      var os = b.getAttribute('data-os');
      choose(os); guess.hidden = true;
      try { history.replaceState(null, '', '#' + os); } catch (e) { }
    });
  });
  var asked = location.hash.slice(1), ua = navigator.userAgent;
  if (buttons.some(function (b) { return b.getAttribute('data-os') === asked; })) { choose(asked); return; }
  var phone = /Android|iPhone|iPad|Mobile/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var os = phone ? '' : /Windows/.test(ua) ? 'windows' : /Macintosh/.test(ua) ? 'macos' : /Linux|X11/.test(ua) ? 'linux' : '';
  choose(os || 'windows');
  guess.textContent = os ? 'This looks like the one you are on now. Choose another if you will use a different computer.'
    : 'Windows is shown until you choose.';
  guess.hidden = false;
})();
