/*
  rateLimit — how often the chat endpoint (api/chat.js) may be called. Runs
  on the server only; no page code imports it.

  createRateLimiter({ windowMs, perCaller, perCallerDay, overall, perDay })
  returns two checks. Each returns true when the call must be refused.

    caller(key, now)   Run first, on every request. `key` identifies the
                       caller (see callerKey below).
        perCaller      calls one caller may make per window
        perCallerDay   calls one caller may make per 24 hours

    shared(now)        Run last, only for a request that passed every other
                       check and is about to be sent to the AI service.
        perDay         calls everyone together may make per 24 hours
        overall        calls everyone together may make per window

  The caller limits stop one visitor hammering the chat. The shared limits
  are a cost cap: every call that gets through is a paid request, and
  someone spreading requests across many addresses would slip past a
  per-caller limit alone. Charging the shared budget only for requests that
  really go out, and capping each caller's share of the day, means one
  visitor cannot use up the budget for everyone else with junk requests.

  A refused call still counts against its own caller (staying over the
  limit keeps them blocked) but never against the shared limits.

  The counts live in memory. Vercel can run several copies of the endpoint
  at once and each keeps its own, so these are limits per copy, not for the
  whole site: they bound the damage rather than promise an exact number.
  A limit shared across copies would need a small database (Vercel KV,
  Upstash); the site does not have one. The cap that does cover every copy
  is the daily quota Mina can set on the key in Google's console.
*/
const DAY_MS = 24 * 60 * 60 * 1000
// Callers remembered for the daily count. Past this, new callers are not
// tracked per day (the shared limits still apply), so a flood from a
// million addresses cannot fill the server's memory.
const MAX_DAY_CALLERS = 5000

/* Who a request counts as. An IPv4 address is one caller. An IPv6 address
   is cut to its first four groups (its /64 network): one home or phone
   connection owns a whole /64 and can switch addresses inside it freely. */
export function callerKey(address) {
  const ip = String(address).trim().toLowerCase()
  // No colon: IPv4 or "unknown". A dot with a colon: IPv4 written as IPv6
  // (::ffff:203.0.113.7), still one machine.
  if (!ip.includes(':') || ip.includes('.')) return ip

  const [head, tail] = ip.split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  // "::" stands for however many zero groups are missing from the eight.
  const gap = tail === undefined ? [] : Array(Math.max(0, 8 - left.length - right.length)).fill('0')
  const groups = [...left, ...gap, ...right].slice(0, 4).map((g) => g.replace(/^0+(?=.)/, ''))
  return `${groups.join(':')}::/64`
}

export function createRateLimiter({ windowMs, perCaller, perCallerDay, overall, perDay }) {
  const callers = new Map()
  let dayCallers = new Map()
  let recentAll = []
  // All three clocks start at the first call, not when the limiter is made.
  let lastSweep = null
  let day = null

  /* A new 24 hours starts with the first call after the last one ended. */
  function today(now) {
    if (!day || now - day.start >= DAY_MS) {
      day = { start: now, count: 0 }
      dayCallers = new Map()
    }
    return day
  }

  function caller(key, now = Date.now()) {
    lastSweep ??= now
    // Once per window, forget only the callers whose hits have ALL aged out.
    // Never clear wholesale: that would unblock whoever is over the limit.
    if (now - lastSweep >= windowMs) {
      for (const [who, times] of callers) {
        if (times.every((t) => now - t >= windowMs)) callers.delete(who)
      }
      lastSweep = now
    }

    const recent = (callers.get(key) || []).filter((t) => now - t < windowMs)
    recent.push(now)
    // Keep only as many hits as it takes to know someone is over the limit,
    // so a flood from one caller cannot grow its own entry without bound.
    callers.set(key, recent.slice(-(perCaller + 1)))
    // Refused here, a call is not part of anyone's day: it neither counts
    // toward this caller's daily total nor starts a new 24 hours.
    if (recent.length > perCaller) return true

    today(now)
    const soFar = dayCallers.get(key) || 0
    if (soFar >= perCallerDay) return true
    if (soFar > 0 || dayCallers.size < MAX_DAY_CALLERS) dayCallers.set(key, soFar + 1)
    return false
  }

  function shared(now = Date.now()) {
    const current = today(now)
    if (current.count >= perDay) return true

    recentAll = recentAll.filter((t) => now - t < windowMs)
    if (recentAll.length >= overall) return true

    recentAll.push(now)
    current.count += 1
    return false
  }

  return { caller, shared }
}
