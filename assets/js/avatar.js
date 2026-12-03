/**
 * Waving avatar - Aldo's 3D-style avatar waves hello in two places:
 * - the "Ask my AI assistant" callout (About section), where it replaces the
 *   microphone icon;
 * - the "Need a hand?" card (Contact section), where it stands next to the
 *   link to services.html to draw the eye to it;
 * - the "buy me a coffee" button in the services.html footer.
 *
 * The 30 frames (3 s) are one horizontal sprite sheet, assets/img/avatar-wave.webp
 * (transparent background), stepped through by a CSS animation (style.css,
 * .voice-avatar / .help-avatar / .coffee-avatar). The sheet is downloaded once,
 * only when one of the spots comes near the screen.
 *
 * Waves: once when the spot comes into view, when the mouse enters it (not
 * more than every few seconds), when a voice conversation starts (About
 * callout), and every repeatMs while the card or button stays on screen.
 * Reduced motion: shown still, no waves.
 * Decorative (aria-hidden): the portrait above is the described image.
 */
(function () {
  'use strict';

  if (!('IntersectionObserver' in window)) return;

  var SHEET = 'assets/img/avatar-wave.webp';
  var COOLDOWN_MS = 4000;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // One download for both spots.
  var sheet = null;
  function loadSheet(then) {
    if (!sheet) {
      sheet = new Promise(function (resolve) {
        var img = new Image();
        img.decoding = 'async';
        img.onload = resolve;
        img.src = SHEET;
      });
    }
    sheet.then(then);
  }

  /**
   * container: element the avatar is added to (prepended, so it comes first).
   * opts.className: CSS class of the avatar element.
   * opts.hover: element whose mouse entry triggers a wave.
   * opts.repeatMs: wave again this often while on screen (0: no repeat).
   * Returns wave(force) so other events can trigger it.
   */
  function setup(container, opts) {
    var avatar = null;
    var lastWave = 0;
    var inView = false;
    var waved = false;
    var repeatTimer = 0;

    function wave(force) {
      if (!avatar || reduceMotion) return;
      var now = Date.now();
      if (!force && now - lastWave < COOLDOWN_MS) return;
      lastWave = now;
      // Restart the animation: drop the class, force a style flush, add it back.
      avatar.classList.remove('is-waving');
      void avatar.offsetWidth;
      avatar.classList.add('is-waving');
    }

    function updateRepeat() {
      if (!opts.repeatMs || !avatar || reduceMotion) return;
      var run = inView && !document.hidden;
      if (run && !repeatTimer) {
        repeatTimer = setInterval(wave, opts.repeatMs);
      } else if (!run && repeatTimer) {
        clearInterval(repeatTimer);
        repeatTimer = 0;
      }
    }

    function firstWave() {
      if (waved || !inView || !avatar) return;
      waved = true;
      setTimeout(wave, 300);
    }

    var loadObserver = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      loadObserver.disconnect();
      loadSheet(function () {
        avatar = document.createElement('span');
        avatar.className = opts.className;
        avatar.setAttribute('aria-hidden', 'true');
        avatar.style.backgroundImage = 'url("' + SHEET + '")';
        avatar.addEventListener('animationend', function (e) {
          if (e.animationName === 'avatar-wave') avatar.classList.remove('is-waving');   // back on the first frame
        });
        container.prepend(avatar);
        container.classList.add('has-avatar');
        firstWave();
        updateRepeat();
      });
    }, { rootMargin: '300px 0px' });

    // Mostly on screen: first wave (as soon as the sheet is there).
    var viewObserver = new IntersectionObserver(function (entries) {
      inView = entries[0].intersectionRatio >= 0.6;
      firstWave();
      updateRepeat();
    }, { threshold: [0, 0.6] });

    loadObserver.observe(container);
    viewObserver.observe(container);
    document.addEventListener('visibilitychange', updateRepeat);

    (opts.hover || container).addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'mouse') wave();
    });

    return wave;
  }

  var callout = document.querySelector('.voice-callout');
  if (callout) {
    var waveCallout = setup(callout, { className: 'voice-avatar' });
    document.addEventListener('voice:state', function (e) {
      if (e.detail && e.detail.state === 'connecting') waveCallout(true);   // always greet a new conversation
    });
  }

  // Footer of services.html: next to the "buy me a coffee" button.
  var coffeeBox = document.querySelector('.coffee-box');
  if (coffeeBox) {
    setup(coffeeBox, {
      className: 'coffee-avatar',
      hover: coffeeBox.querySelector('.coffee-btn'),
      repeatMs: 7000
    });
  }

  var helpBox = document.querySelector('.help-card-box');
  if (helpBox) {
    setup(helpBox, {
      className: 'help-avatar',
      hover: helpBox.querySelector('.help-card'),
      repeatMs: 7000
    });
  }
})();
