// Keeps the name form usable above the on-screen keyboard.

export function wireNameForm(ov, form) {
  const inputs = [...form.querySelectorAll('input')], body = form.querySelector('.body');
  const vv = window.visualViewport;

  // The desktop form focuses its first field on open, which would raise the keyboard over Begin.
  if (form.contains(document.activeElement)) document.activeElement.blur();

  inputs.forEach((inp, i) => {
    const next = inputs[i + 1];
    inp.setAttribute('enterkeyhint', next ? 'next' : 'go');
    inp.setAttribute('autocapitalize', 'words');
    inp.setAttribute('autocorrect', 'off');
    inp.setAttribute('spellcheck', 'false');
    inp.addEventListener('keydown', (e) => {
      if ((e.key !== 'Enter' && e.keyCode !== 13) || e.isComposing) return;
      if (next) { e.preventDefault(); next.focus(); }
    });
  });

  let full = Math.max(innerHeight, vv?.height || 0), width = innerWidth, pressing = false;
  const reveal = () => {
    const a = document.activeElement;
    if (!body || !inputs.includes(a)) return;
    const r = a.getBoundingClientRect(), b = body.getBoundingClientRect();
    if (r.bottom > b.bottom - 6) body.scrollTop += r.bottom - b.bottom + 6;
    else if (r.top < b.top + 6) body.scrollTop -= b.top + 6 - r.top;
  };
  const fit = () => {
    if (!ov.isConnected) return stop();
    if (pressing) return; // moving a button mid-tap would lose the click
    const v = window.visualViewport, hgt = v ? v.height : innerHeight, top = v ? v.offsetTop : 0;
    if (Math.abs(innerWidth - width) > 40) { width = innerWidth; full = Math.max(innerHeight, hgt); }
    full = Math.max(full, innerHeight, hgt);
    const up = full - hgt > 120;
    ov.classList.toggle('m-kb', up);
    ov.classList.toggle('m-kb-short', up && hgt < 330);
    if (up) {
      ov.style.top = top + 'px'; ov.style.bottom = 'auto'; ov.style.height = hgt + 'px';
      reveal();
    } else {
      ov.style.top = ov.style.bottom = ov.style.height = '';
    }
  };
  const release = () => { if (pressing) setTimeout(() => { pressing = false; fit(); }, 350); };
  const later = () => { fit(); setTimeout(fit, 300); };
  const stop = () => {
    vv?.removeEventListener('resize', fit); vv?.removeEventListener('scroll', fit);
    removeEventListener('resize', fit); removeEventListener('pointerup', release, true); removeEventListener('pointercancel', release, true); gone.disconnect();
    if (scrollY || scrollX) scrollTo(0, 0);
  };
  const gone = new MutationObserver(() => { if (!ov.isConnected) stop(); });
  gone.observe(ov.parentNode, { childList: true });
  vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit);
  addEventListener('resize', fit);
  form.addEventListener('pointerdown', () => { pressing = true; });
  addEventListener('pointerup', release, true); addEventListener('pointercancel', release, true);
  form.addEventListener('click', () => { pressing = false; setTimeout(fit, 0); });
  form.addEventListener('focusin', later);
  form.addEventListener('focusout', () => setTimeout(fit, 100));
  fit();
}
