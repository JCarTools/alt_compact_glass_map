(function () {
  'use strict';
  const key = 'altCompactGlassSettings';
  const previewKey = key + ':editing';
  const widgets = [
    { id: 'hudPanel', name: 'Навигация' },
    { id: 'hudPanelTop', name: 'Камера' },
    { id: 'gpsWidget', name: 'Сигнал GPS' },
    { id: 'routeMap', name: 'Мини-карта' },
    { id: 'clockWidget', name: 'Часы' }
  ];
  const clamp = (value, min, max, fallback) => Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  const modes = ['navigation', 'radar'];
  const sharedIds = ['gpsWidget', 'clockWidget'];
  const isShared = id => sharedIds.includes(id);
  function normalizeWidgets(value) {
    const result = {};
    widgets.forEach(({ id }) => {
      const item = value?.[id] || {};
      result[id] = {
        visible: item.visible !== false,
        x: clamp(item.x, 0, 100, null),
        y: clamp(item.y, 0, 100, null),
        scale: clamp(item.scale, 0.5, 3, 1)
      };
    });
    return result;
  }
  function normalize(value) {
    const result = { version: 3, profiles: {}, shared: {} };
    modes.forEach(mode => {
      // Copy the old shared layout into both profiles without sharing objects.
      result.profiles[mode] = { widgets: normalizeWidgets(value?.profiles?.[mode]?.widgets ?? value?.widgets) };
    });
    sharedIds.forEach(id => {
      // Prefer the existing navigation layout when migrating separate profiles.
      const source = value?.shared?.[id] ?? value?.profiles?.navigation?.widgets?.[id]
        ?? value?.profiles?.radar?.widgets?.[id] ?? value?.widgets?.[id];
      result.shared[id] = normalizeWidgets({ [id]: source })[id];
      result.shared[id].visible = true;
      modes.forEach(mode => { result.profiles[mode].widgets[id] = result.shared[id]; });
    });
    return result;
  }
  function modeForState(state) { return state.navi ? 'navigation' : 'radar'; }
  function available(mode, id) { return mode === 'navigation' || (id !== 'hudPanel' && id !== 'routeMap'); }
  function load() {
    try { return normalize(JSON.parse(localStorage.getItem(key))); }
    catch (_) { return normalize(null); }
  }
  function save(value) {
    const settings = normalize(value);
    try { localStorage.setItem(key, JSON.stringify(settings)); }
    catch (_) { return false; }
    window.dispatchEvent(new CustomEvent('hud-settings', { detail: settings }));
    return true;
  }
  function editingMode() {
    try {
      const session = JSON.parse(localStorage.getItem(previewKey));
      return session && session.expires > Date.now() && modes.includes(session.mode) ? session.mode : null;
    } catch (_) { return null; }
  }
  function setEditingMode(mode) {
    try {
      if (modes.includes(mode)) localStorage.setItem(previewKey, JSON.stringify({ mode, expires: Date.now() + 6000 }));
      else localStorage.removeItem(previewKey);
    } catch (_) { return; }
    window.dispatchEvent(new CustomEvent('hud-editing'));
  }
  window.HUDSettings = { key, previewKey, widgets, modes, isShared, modeForState, available, normalize, load, save, editingMode, setEditingMode };
})();
