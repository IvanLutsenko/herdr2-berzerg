// Pure helpers for the limits dashboard: no herdr imports. Check: node limits.check.mjs

// Remaining-allowance thresholds, like usagebar's [notify] remaining_thresholds: one toast per limit window.
const THRESHOLDS = [50, 20, 10, 5];
const span = m => m >= 1440 ? `${Math.round(m / 1440)}d` : `${Math.round(m / 60)}h`;
const label = p => p.ProviderID.startsWith("claude") && p.Label ? p.Label : p.ProviderID;

/** Toasts for windows whose remaining share crossed a new threshold. `fired` maps a window key
 *  (provider, length, reset) to the lowest threshold already announced; it is updated in place.
 *  A new window (another resetsAt) is a new key. */
export function alerts(raw, now, fired) {
  const out = [];
  for (const p of raw.providers ?? []) {
    for (const w of [p.Primary, p.Secondary, p.Tertiary]) {
      if (!w?.resetsAt || w.resetsAt < now) continue;
      const left = Math.round(100 - w.usedPercentage);
      const hit = Math.min(...THRESHOLDS.filter(t => left <= t), Infinity);
      const key = `${p.ProviderID}:${w.windowMinutes}:${w.resetsAt}`;
      if (hit === Infinity || hit >= (fired[key] ?? Infinity)) continue;
      fired[key] = hit;
      out.push({ title: `${label(p)}: ${left}% left`, body: `${span(w.windowMinutes)} window, resets in ${until(w.resetsAt - now)}`,
        level: hit <= 10 ? "warning" : "info" });
    }
  }
  for (const k of Object.keys(fired)) if (Number(k.split(":").pop()) < now) delete fired[k]; // windows that are over
  return out;
}

export function until(d) {
  d = Math.floor(d);
  if (d <= 0) return "soon";
  if (d >= 86400) return `${Math.floor(d / 86400)}d`;
  if (d < 3600) return `${Math.floor(d / 60)}m`;
  return `${Math.ceil(d / 3600)}h`; // whole hours, rounded up: never promises a reset earlier than it comes
}

// One cell per provider: a gauge for the short window (under a day, usually 5 h) and one for the long one (a week).
// The kind comes from windowMinutes, not the slot: providers put their weekly window in Primary or Secondary.
// A second weekly window (Antigravity's third-party pool) is not shown.
// A 5 h window that has not started yet shows as full, but only for providers that have one.
// ponytail: matched by id; add a new provider with a 5 h window here
const FIVE_HOUR = /^(claude|codex)/;
export function cells(raw, now) {
  const out = [];
  for (const p of raw.providers ?? []) {
    const wins = [p.Primary, p.Secondary, p.Tertiary].filter(Boolean);
    if (!wins.length) continue;
    // a window without a usable usedPercentage is skipped, not drawn as NaN
    const gauge = w => !w || !Number.isFinite(w.usedPercentage) ? null : (w.resetsAt ?? now) < now
      ? { left: 100, reset: null } // a window whose reset has passed is full: usagebar returns the last snapshot
      : { left: Math.max(0, Math.min(100, Math.round(100 - w.usedPercentage))), reset: w.resetsAt ? until(w.resetsAt - now) : null };
    const short = w => w.windowMinutes != null && w.windowMinutes < 1440;
    let five = gauge(wins.find(short));
    if (!five && FIVE_HOUR.test(p.ProviderID)) five = { left: 100, reset: null };
    const week = gauge(wins.find(w => !short(w)));
    if (!five && !week) continue;
    // plan: the subscription tier as the provider names it ("Plus", "Antigravity Starter Quota"), shortened
    const plan = p.PlanType ? p.PlanType.replace(/^Antigravity\s+|\s+Quota$/gi, "").toLowerCase() : null;
    out.push({ name: label(p), five, week, plan });
  }
  return out;
}
