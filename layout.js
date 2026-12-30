(function () {
  'use strict';
  const store = window.HUDSettings;
  const preview = new URLSearchParams(location.search).get('preview') === '1';
  const slots = new Map();
  const hudRow = document.querySelector('.hud-row');
  const gps = document.getElementById('gpsWidget');
  const arrival = document.getElementById('arrivalTime');
  const remaining = document.getElementById('remainingTime');
  const arrivalValue = document.getElementById('arrivalValue');
  const remainingValue = document.getElementById('remainingValue');
  let settings = store.load();
  let mode = 'radar';
  let editing = preview;

  const automatic = item => item.x === null || item.y === null;

  function fitTimeFrames() {
    // Measure the unscaled text so both frames can also shrink on a shorter ETA.
    const width = Math.max(arrivalValue.offsetWidth, remainingValue.offsetWidth);
    const size = width ? width + 'px' : '';
    if (arrival.style.width !== size) arrival.style.width = remaining.style.width = size;
    return arrival.offsetHeight || remaining.offsetHeight;
  }

  function spaceForTimes(lowerOffset) {
    let shiftLeft = 0;
    let shiftDown = 0;
    if (mode === 'navigation' && !slots.has('hudPanel') && gps.offsetWidth) {
      const signal = gps.getBoundingClientRect();
      const right = signal.right - (parseFloat(gps.style.marginLeft) || 0);
      const top = hudRow.getBoundingClientRect().top;
      for (const time of [arrival, remaining]) {
        if (!time.offsetWidth || slots.has(time.id)) continue;
        const rect = time.getBoundingClientRect();
        if (!slots.has('gpsWidget')) {
          shiftLeft = Math.min(shiftLeft, Math.floor(rect.left - right - 6));
        } else {
          // Respect a manually positioned GPS indicator on narrower screens.
          const y = time === arrival ? top : top + lowerOffset;
          if (signal.right > rect.left && signal.left < rect.right &&
              signal.top < y + rect.height && signal.bottom > y) {
            shiftDown = signal.bottom + 5 - top;
          }
        }
      }
    }
    gps.style.marginLeft = shiftLeft < 0 ? shiftLeft + 'px' : '';
    arrival.style.top = shiftDown + 'px';
    remaining.style.top = (lowerOffset + shiftDown) + 'px';
  }

  function apply(value) {
    settings = store.normalize(value);
    const widgets = settings.profiles[mode].widgets;
    store.widgets.forEach(({ id }) => {
      const hidden = editing ? !store.available(mode, id) : !widgets[id].visible;
      document.getElementById(id).classList.toggle('user-hidden', hidden);
    });
    const topScale = automatic(widgets.arrivalTime) ? widgets.arrivalTime.scale : 1;
    const lowerOffset = fitTimeFrames() * topScale + 4;
    store.widgets.forEach(({ id }) => {
      const element = document.getElementById(id);
      const item = widgets[id];
      const custom = !automatic(item);
      if (id === 'hudPanel') hudRow.classList.toggle('detached', custom || (!editing && !item.visible));
      const time = store.isRouteTime(id);
      const anchor = !custom && mode === 'navigation' && (time || id === 'hudPanelTop')
        ? slots.get('hudPanel')?.wrapper : null;
      const needsSlot = custom || Boolean(anchor);
      if (time) element.style.transform = needsSlot ? '' : `scale(${item.scale})`;
      let slot = slots.get(id);
      if (needsSlot && !slot) {
        const marker = document.createComment(id);
        element.before(marker);
        const wrapper = document.createElement('div');
        wrapper.className = 'layout-slot';
        document.body.append(wrapper);
        wrapper.append(element);
        slot = { wrapper, marker };
        slots.set(id, slot);
      }
      if (!needsSlot && slot) {
        slot.marker.replaceWith(element);
        slot.wrapper.remove();
        slots.delete(id);
      }
      if (needsSlot) {
        const { wrapper } = slot;
        wrapper.style.transform = `scale(${item.scale})`;
        const width = element.offsetWidth * item.scale;
        const height = element.offsetHeight * item.scale;
        let x = innerWidth * item.x / 100;
        let y = innerHeight * item.y / 100;
        if (anchor) {
          const panel = anchor.getBoundingClientRect();
          if (time) {
            const stackHeight = automatic(widgets.remainingTime)
              ? lowerOffset + remaining.offsetHeight * widgets.remainingTime.scale : height;
            x = panel.left - width - 6;
            if (x < 0) x = panel.right + 6;
            y = Math.max(0, Math.min(panel.top, innerHeight - stackHeight));
            if (id === 'remainingTime') y += lowerOffset;
          } else {
            x = panel.left;
            y = panel.bottom + 4;
            if (y + height > innerHeight) y = panel.top - height - 4;
          }
        }
        wrapper.style.left = Math.max(0, Math.min(x, innerWidth - width)) + 'px';
        wrapper.style.top = Math.max(0, Math.min(y, innerHeight - height)) + 'px';
      }
    });
    spaceForTimes(lowerOffset);
  }
  window.addEventListener('hud-state', event => {
    mode = store.modeForState(event.detail);
    apply(settings);
  });
  function setPreviewMode(nextMode) {
    if (!preview || !store.modes.includes(nextMode)) return;
    window.HUDDemo.setMode(nextMode);
  }
  function syncEditing() {
    if (preview || !window.HUDDemo) return;
    const nextMode = store.editingMode();
    editing = nextMode !== null;
    document.body.classList.toggle('layout-editing', editing);
    window.HUDDemo.setMode(nextMode);
    apply(settings);
  }
  function updateClock() {
    const now = new Date();
    const value = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const clock = document.getElementById('clockWidget');
    if (clock.textContent !== value) clock.textContent = value;
  }
  function refreshGeometry() {
    apply(settings);
    if (preview) window.dispatchEvent(new CustomEvent('hud-preview-geometry'));
  }
  window.addEventListener('DOMContentLoaded', () => {
    if (preview) {
      document.body.classList.add('layout-preview');
      setPreviewMode('navigation');
    }
    syncEditing();
    updateClock();
    const timer = window.setInterval(() => { updateClock(); syncEditing(); }, 1000);
    window.addEventListener('pagehide', () => window.clearInterval(timer));
    apply(settings);
    const observer = new ResizeObserver(refreshGeometry);
    store.widgets.forEach(({ id }) => observer.observe(document.getElementById(id)));
    observer.observe(hudRow);
    observer.observe(arrivalValue);
    observer.observe(remainingValue);
    window.HUDLayout = { apply, setPreviewMode, rect(id) {
      const r = document.getElementById(id).getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    } };
  });
  window.addEventListener('resize', refreshGeometry);
  window.addEventListener('hud-settings', event => apply(event.detail));
  window.addEventListener('hud-editing', syncEditing);
  window.addEventListener('storage', event => {
    if (event.key === store.key || event.key === null) apply(store.load());
    if (event.key === store.previewKey || event.key === null) syncEditing();
  });
})();
