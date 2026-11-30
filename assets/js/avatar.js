/**
 * Waving avatar - Aldo's 3D-style avatar peeks out of the "Ask my AI
 * assistant" callout (About section) and waves hello.
 *
 * The 30 frames (3 s) are one horizontal sprite sheet, assets/img/avatar-wave.webp
 * (transparent background), stepped through by a CSS animation (style.css,
 * .voice-avatar). The sheet is only downloaded when the callout comes near
 * the screen; until then the callout keeps its microphone icon.
 *
 * Waves: once when the callout comes into view, when the mouse enters the
 * callout (not more than every few seconds), and when a voice conversation
 * starts (voice.js 'voice:state'). Reduced motion: shown still, no waves.
 * Decorative (aria-hidden): the portrait above is the described image.
 */
(function () {
  'use strict';

  var callout = document.querySelector('.voice-callout');
  if (!callout || !('IntersectionObserver' in window)) return;

  var SHEET = 'assets/img/avatar-wave.webp';
  var COOLDOWN_MS = 4000;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var avatar = null;
  var lastWave = 0;

  function wave() {
    if (!avatar || reduceMotion) return;
    var now = Date.now();
    if (now - lastWave < COOLDOWN_MS) return;
    lastWave = now;
    // Restart the animation: drop the class, force a style flush, add it back.
    avatar.classList.remove('is-waving');
    void avatar.offsetWidth;
    avatar.classList.add('is-waving');
  }

  // Download the sheet, then swap the microphone icon for the avatar.
  function load(then) {
    var img = new Image();
    img.decoding = 'async';
    img.onload = function () {
      avatar = document.createElement('span');
      avatar.className = 'voice-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.style.backgroundImage = 'url("' + SHEET + '")';
      avatar.addEventListener('animationend', function () {
        avatar.classList.remove('is-waving');   // back on the first frame
      });
      callout.prepend(avatar);
      callout.classList.add('has-avatar');
      then();
    };
    img.src = SHEET;
  }

  // Within 300px of the screen: load. Mostly on screen: first wave (as soon
  // as the sheet is there).
  var inView = false;
  var waved = false;

  function firstWave() {
    if (waved || !inView || !avatar) return;
    waved = true;
    setTimeout(wave, 300);
    viewObserver.disconnect();
  }

  var loadObserver = new IntersectionObserver(function (entries) {
    if (!entries[0].isIntersecting) return;
    loadObserver.disconnect();
    load(firstWave);
  }, { rootMargin: '300px 0px' });

  var viewObserver = new IntersectionObserver(function (entries) {
    inView = entries[0].intersectionRatio >= 0.6;
    firstWave();
  }, { threshold: [0, 0.6] });

  loadObserver.observe(callout);
  viewObserver.observe(callout);

  callout.addEventListener('pointerenter', function (e) {
    if (e.pointerType === 'mouse') wave();
  });

  document.addEventListener('voice:state', function (e) {
    if (e.detail && e.detail.state === 'connecting') {
      lastWave = 0;                               // always greet a new conversation
      wave();
    }
  });
})();
