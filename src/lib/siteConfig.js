// The shop's settings (site_settings_raw), read once and shared.
//
// Several places used to fetch the whole table on their own. The things the
// owner can now edit - the size tables, the size calculator switch, the
// credits rules - are read by components all over the site, so they share one
// request: the first caller starts it, everyone else waits for the same answer.
//
// A module that holds data of its own (the size tables) registers an
// "applier" here. Appliers run before anything is told the settings are in, so
// by the time a component re-renders the data it reads is already the saved one.

import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

let settings = null;
let request = null;
const appliers = [];
const listeners = new Set();

function publish(map) {
  settings = map;
  appliers.forEach(apply => { try { apply(map); } catch { /* a bad saved value must not take the page down */ } });
  listeners.forEach(listener => listener(map));
}

export function loadSiteSettings() {
  if (settings) return Promise.resolve(settings);
  if (!request) {
    request = base44.entities.SiteSetting.list('-created_date', 200)
      .then(rows => {
        const map = {};
        (rows || []).forEach(row => { map[row.key] = row.value; });
        publish(map);
        return map;
      })
      // Not cached on failure, so the next caller tries again. The defaults
      // baked into each module keep the site working in the meantime.
      .catch(() => { request = null; return {}; });
  }
  return request;
}

// Called by the admin after saving, so the page that did the saving - and any
// other component on it - sees the new values without a reload.
export function updateSiteSettings(partial) {
  publish({ ...(settings || {}), ...partial });
}

export function onSiteSettings(apply) {
  appliers.push(apply);
  if (settings) apply(settings);
}

export function useSiteSettings() {
  const [map, setMap] = useState(settings);
  useEffect(() => {
    listeners.add(setMap);
    if (!settings) loadSiteSettings();
    else setMap(settings);
    return () => { listeners.delete(setMap); };
  }, []);
  return map;
}

export const flagOn = (value, fallback = true) => (value == null || value === '' ? fallback : String(value) !== 'no');

// Writes one setting from the admin, creating its row the first time, and tells
// the rest of the page. Throws when the save fails, so the caller can say so.
export async function saveSiteSetting(key, value) {
  const rows = await base44.entities.SiteSetting.filter({ key });
  if (rows?.[0]) await base44.entities.SiteSetting.update(rows[0].id, { value });
  else await base44.entities.SiteSetting.create({ key, value });
  updateSiteSettings({ [key]: value });
}
