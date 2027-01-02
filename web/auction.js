const S = JSON.parse(document.getElementById("settings").textContent)
const $ = (id) => document.getElementById(id)
// Numbers stay: Texts {"The file has # pages": "..."} fits every number.
const t = (text) => {
  if (S.texts[text]) return S.texts[text]
  const numbers = text.match(/\d+/g) || [], found = S.texts[text.replace(/\d+/g, "#")]
  return found ? found.replace(/#/g, () => numbers.shift()) : text
}
for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.textContent)
for (const e of document.querySelectorAll(".q")) e.ariaLabel = t(e.ariaLabel)
const make = (tag, text, name) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (name) e.className = name; return e }
const say = (message) => { const e = document.querySelector("dialog[open] .error") || $("error"); e.textContent = message ? t(message) : ""; if (message) e.scrollIntoView({ block: "center" }) }

async function api(method, path, body) {
  const form = body instanceof FormData
  let r
  try {
    r = await fetch(S.api + path, { method, headers: form ? { Accept: "application/json" } : { "Content-Type": "application/json", Accept: "application/json" }, body: form ? body : body && JSON.stringify(body) })
  } catch { throw new Error("No connection, try again.") }
  if (r.ok && !(r.headers.get("Content-Type") || "").includes("json")) return r.blob()
  const data = await r.json().catch(() => ({}))
  if (r.status == 401) { navigator.userActivation?.isActive ? location.href = S.login : location.replace(S.login); // without a click: "back" must not come here again
    throw new Error("Please sign in.") }
  if (!r.ok) throw Object.assign(new Error(data.error || "Something went wrong, try again."), { status: r.status })
  return data
}

// press: one click, one request; errors go to the page.
const press = (e, fn) => {
  const kind = e.tagName == "FORM" ? "submit" : e.tagName == "INPUT" ? "change" : "click"
  e.addEventListener(kind, async (event) => {
    event.preventDefault()
    const button = e.tagName == "FORM" ? e.querySelector(".main") : e
    if (button.disabled) return
    button.disabled = true
    say("")
    try { await fn() } catch (error) { say(error.message) }
    button.disabled = false
  })
}

const whole = ["KHR", "VND", "JPY", "KRW"].includes(S.currency) ? 1 : 100
const money = (n) => new Intl.NumberFormat(S.lang, { style: "currency", currency: S.currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: whole == 1 ? 0 : 2, maximumFractionDigits: whole == 1 ? 0 : 2 }).format(n / whole)

$("error").onclick = () => say("")
const cents = (id) => Math.round($(id).value * whole)
const cell = (name, ...inside) => { const e = make("td", null, name); e.append(...inside); return e }
const click = (text, name, fn) => { const b = make("button", text, name); b.type = "button"; press(b, fn); return b }
const go = (text, href, name) => { const a = make("a", text, name); a.href = href; return a }
const date = (at) => new Date(at).toLocaleString(S.lang, { dateStyle: "medium", timeStyle: "short" })
const page = (id) => S.base + "/" + encodeURIComponent(id)
const picture = (a, width) => {
  if (!a.image) return make("span", [...(a.title || "?")][0].toUpperCase(), "pic")
  const img = make("img", null, "pic")
  img.src = S.files && a.image.startsWith(S.files + "/") ? a.image + "?w=" + width : a.image
  img.alt = ""; img.loading = "lazy"
  return img
}
const states = { open: "Open", ended: "Over", decide: "The seller decides", won: "Won", sold: "Sold", unsold: "Not sold", rejected: "Refused", expired: "Not bought in time", cancelled: "Stopped" }
const badge = (s) => make("span", t(states[s]), "badge " + ({ open: "info", won: "ok", sold: "ok", decide: "warn", rejected: "bad", expired: "bad", cancelled: "bad" }[s] || ""))

// The clock of the server counts, not the one of this phone.
let skew = 0
const now = () => Date.now() + skew
const left = (e, to) => {
  const s = Math.max(0, Math.ceil((to - now()) / 1000)), d = Math.floor(s / 86400), pad = (n) => String(n).padStart(2, "0")
  e.textContent = (d ? d + " " + t(d == 1 ? "day" : "days") + " " : "") + pad(Math.floor(s / 3600) % 24) + ":" + pad(Math.floor(s / 60) % 60) + ":" + pad(s % 60)
  e.classList.toggle("soon", s < 600)
}
const clocks = new Map()
setInterval(() => { for (const [e, to] of clocks) left(e, to) }, 1000)
const count = (e, to) => { clocks.set(e, to); left(e, to) }

const views = {
  async list() {
    let last = ""
    const load = async () => {
      const all = await api("GET", last && "?after=" + last)
      $("tiles").append(...all.map((a) => {
        skew = a.now - Date.now()
        const tile = go(null, page(a.id), "tile"), dl = make("dl"), time = make("dd"), waits = a.starts_at > a.now
        count(time, waits ? a.starts_at : a.ends_at)
        dl.append(make("dt", t(a.bids ? "Highest bid" : "First bid")), make("dd", money(a.bids ? a.price_cents : a.start_cents), "big"), make("dt", t(waits ? "Starts in" : "Time left")), time)
        tile.append(picture(a, 400), make("b", a.title), dl)
        return tile
      }))
      last = all.at(-1)?.id || last
      $("more").hidden = all.length < 100
      $("nothing").hidden = $("tiles").children.length > 0
    }
    press($("more"), load)
    await load()
  },

  async one() {
    const path = "/" + location.pathname.slice(S.base.length + 1)
    let a, drawn = ""
    const act = (e, fn) => press(e, async () => { try { await fn() } finally { await load() } })
    const draw = () => {
      skew = a.now - Date.now()
      const waits = a.status == "open" && a.starts_at > a.now
      document.title = $("title").textContent = a.title
      $("what").textContent = t(a.bids ? "Highest bid" : "First bid")
      $("price").textContent = money(a.bids ? a.price_cents : a.start_cents)
      $("when").textContent = t(waits ? "Starts in" : a.status == "open" ? "Time left" : "Ended")
      if (a.status == "open") count($("left"), waits ? a.starts_at : a.ends_at)
      else { clocks.delete($("left")); $("left").className = ""; $("left").textContent = date(a.ends_at) }
      const reserve = { open: "The lowest price of the seller is not reached yet.", met: "The lowest price of the seller is reached." }[a.reserve]
      const text = {
        open: a.leading ? "You have the highest bid." : a.mine ? "This is your auction." : "",
        ended: "The auction is over, the result comes in a minute.",
        decide: a.mine ? "Do you accept the highest bid?" : a.leading ? "You have the highest bid. The seller decides now." : "The auction is over, the seller decides.",
        won: a.leading ? "You won! Buy it before the time is over." : a.mine ? "Somebody won. We wait for the order." : "The auction is over.",
        sold: a.leading ? "You bought this item." : "This item is sold.",
        unsold: "Nobody made a bid.",
        rejected: "The seller did not accept the highest bid.",
        expired: "The winner did not buy in time.",
        cancelled: "This auction was stopped.",
      }[a.status]
      $("state").textContent = [t(text), a.status == "open" && reserve && t(reserve), a.extra && t(`A bid in the last ${a.extra} minutes adds ${a.extra} minutes.`), a.until && t("Until") + " " + date(a.until), a.note].filter(Boolean).join(" ")
      const next = JSON.stringify([a.status, a.leading, a.mine, a.bids, waits])
      if (next == drawn) return
      drawn = next
      $("bid").hidden = a.status != "open" || waits || a.mine || a.leading
      $("least").textContent = t("Your bid, at least") + " " + money(a.next_cents)
      $("cents").min = a.next_cents / whole
      if (cents("cents") < a.next_cents) $("cents").value = a.next_cents / whole
      $("decide").hidden = !(a.mine && a.status == "decide")
      $("act").replaceChildren(...[
        a.leading && a.status == "won" && S.buy && go(t("Buy now"), S.buy + a.id, "button"),
        a.mine && a.status == "open" && !a.bids && click(t("Stop this auction"), "stop", async () => { if (confirm(t("Stop this auction?"))) { try { await api("POST", path + "/cancel") } finally { await load() } } }),
      ].filter(Boolean))
      $("link").hidden = !a.link
      if (a.link) $("link").href = a.link
      $("count").textContent = a.bids
      $("none").hidden = a.bids > 0
      $("history").replaceChildren(...(a.history || []).map((b) => { const tr = make("tr"), who = b.who.split(" "); tr.append(cell("wrap", b.mine ? t("You") : t(who[0]) + " " + who[1]), cell("", date(b.at)), cell("num", money(b.cents))); return tr }))
    }
    const load = async () => { a = await api("GET", path); draw() }
    await load()
    $("pic").append(picture(a, 800))
    act($("bid"), async () => {
      const price = cents("cents")
      if (!confirm(t("Bid") + " " + money(price) + "? " + t("You cannot take a bid back."))) return
      await api("POST", path + "/bids", { cents: price })
    })
    for (const [id, accept] of [["yes", true], ["no", false]]) act($(id), async () => { if (accept || confirm(t("Refuse the highest bid?"))) await api("POST", path + "/answer", { accept, note: $("note").value }) })
    // shortcut: asks every 5 seconds, use live-api with OnChange for very busy auctions.
    setInterval(() => { if (!document.hidden && ["open", "ended"].includes(a.status)) load().catch(() => {}) }, 5000)
  },

  async mine() {
    const all = await api("GET", "/mine")
    for (const [id, none] of [["bidding", "b_none"], ["selling", "s_none"]]) {
      $(none).hidden = all[id].length > 0
      $(id).replaceChildren(...all[id].map((a) => {
        const tr = make("tr"), name = cell("wrap", go(a.title, page(a.id)))
        name.append(make("small", t(a.status == "open" ? "Ends" : "Ended") + " " + date(a.ends_at)))
        tr.append(cell("", picture(a, 200)), name, cell("num", money(a.bids ? a.price_cents : a.start_cents)), cell("", a.status == "won" && a.leading && S.buy ? go(t("Buy now"), S.buy + a.id, "button") : badge(a.status), id == "bidding" && ["open", "ended"].includes(a.status) ? make("small", t(a.leading ? "Highest bid is yours" : "Somebody has a higher bid"), a.leading ? "pos" : "neg") : ""))
        return tr
      }))
    }
  },

  async admin() {
    for (const [value, text] of [["", "All"], ...Object.entries(states).filter(([s]) => s != "ended")]) { const o = make("option", t(text)); o.value = value; $("status").append(o) }
    const load = async () => {
      const all = await api("GET", "/admin?status=" + $("status").value)
      $("nothing").hidden = all.length > 0
      $("rows").replaceChildren(...all.map((a) => {
        const tr = make("tr")
        tr.append(cell("wrap", go(a.title, page(a.id))), cell("", badge(a.status)), cell("num", money(a.price_cents || a.start_cents)), cell("num", String(a.bids)), cell("", date(a.ends_at)),
          cell("", ["open", "decide", "won"].includes(a.status) ? click(t("Stop"), "stop", async () => { if (confirm(t("Stop this auction?"))) { await api("POST", "/admin/" + a.id + "/cancel"); await load() } }) : ""))
        return tr
      }))
    }
    $("status").onchange = () => load().catch((e) => say(e.message))
    await load()
  },

  async new() {
    const items = await api("GET", "/items").catch((e) => { if (e.status == 403) return []; throw e }), local = (at) => new Date(at - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    $("sell").hidden = !($("nothing").hidden = items.length > 0)
    $("item").append(...items.map((i) => { const o = make("option", i.title); o.value = i.id; return o }))
    const asked = new URLSearchParams(location.search).get("item")
    if (items.some((i) => i.id == asked)) $("item").value = asked
    $("step").value = whole == 1 ? 1000 : 1
    $("to").value = local(Date.now() + 7 * 864e5)
    press($("sell"), async () => {
      const time = (id) => $(id).value ? new Date($(id).value).getTime() : 0
      const a = await api("POST", "", { item: $("item").value, start_cents: cents("start"), step_cents: cents("step"), reserve_cents: cents("reserve"), starts_at: time("from"), ends_at: time("to") })
      location.href = page(a.id)
    })
  },
}
views[S.mode]().catch((error) => say(error.message)).finally(() => { document.querySelector("main").hidden = false })
