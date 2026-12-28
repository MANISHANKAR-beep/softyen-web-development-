  // All three cones share one photo. Start the sequence when it can be painted.
  (function () {
    const fan = document.querySelector('.cone-fan');
    const photo = fan.querySelector('image');
    if (!matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    fan.classList.add('entering', 'waiting');
    // Give the empty badge a frame before starting, even on a cached visit.
    function start() {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => fan.classList.remove('waiting'));
      });
    }
    if (photo.decode) {
      photo.decode().then(start, () => fan.classList.remove('waiting', 'entering'));
    } else {
      start();
    }
  })();
