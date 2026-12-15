import 'allo-font';

const frameThree = document.getElementById('frame-three');
const frameGsap = document.getElementById('frame-gsap');
const completeBothBtn = document.getElementById('compare-complete-btn');
const resetBothBtn = document.getElementById('compare-reset-btn');
const delayToggle = document.getElementById('compare-delay-toggle');

function postToBoth(msg) {
  const origin = window.location.origin;
  if (frameThree && frameThree.contentWindow) frameThree.contentWindow.postMessage(msg, origin);
  if (frameGsap && frameGsap.contentWindow) frameGsap.contentWindow.postMessage(msg, origin);
}

if (completeBothBtn) {
  completeBothBtn.addEventListener('click', () => postToBoth('train:complete'));
}

if (resetBothBtn) {
  resetBothBtn.addEventListener('click', () => postToBoth('train:reset'));
}

if (delayToggle) {
  delayToggle.addEventListener('change', () => {
    postToBoth(delayToggle.checked ? 'train:delay-on' : 'train:delay-off');
  });
}
