// Dale's Auto Body: shop portal. Guided workflow: every screen shows the one next thing to do.
// Design rules: /DESIGN-STANDARDS.md (Apple HIG for the web).
(() => {
"use strict";
const SB_URL = "https://uwhtxhxetjbkngjypkcx.supabase.co";
const SB_KEY = "sb_publishable_aGD67KSXQybtbagP_DJfDQ_7TaFb4gI"; // public key; every row is protected by row-level security
// every server call gives up after 45 seconds, so a hung connection can't freeze the app
const fetchT = (url, opts = {}) => { const c = new AbortController(); const t = setTimeout(() => c.abort(), /\/storage\/v1\/object/.test(String(url)) ? 180000 : 45000); if (opts.signal) opts.signal.addEventListener("abort", () => c.abort()); return fetch(url, { ...opts, signal: c.signal }).finally(() => clearTimeout(t)); };
const sb = window.supabase.createClient(SB_URL, SB_KEY, { global: { fetch: fetchT } });
const K = window.KS;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const get = (o, p) => p.split(".").reduce((a, k) => a == null ? a : a[k], o);
const setp = (o, p, v) => { const ks = p.split("."); let a = o; ks.slice(0, -1).forEach(k => { a[k] = a[k] || {}; a = a[k]; }); a[ks.at(-1)] = v; };
const money = n => K.money(n) || "$0.00";
const todayISO = () => K.iso(K.TODAY);
const daysSince = iso => { const d = K.D(iso); return d ? Math.round((K.TODAY - d) / 864e5) : null; };
// a stored timestamp as this device's calendar day (yyyy-mm-dd), for day counts
const localISO = x => { const d = new Date(x); return Number.isNaN(+d) ? null : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
// layout re-checks run only when the screen's WIDTH changes (turning the phone, resizing a window). On iPhone, Safari's
// address bar shrinks and grows while you scroll, which fires "resize" with only the height changed; re-fitting then
// made the job and lien screens jump between their full and compact layouts mid-scroll, worst with Larger Text on.
const onWidthChange = fn => { let w = innerWidth; const h = () => { if (innerWidth === w) return; w = innerWidth; fn(); }; window.addEventListener("resize", h); window.addEventListener("orientationchange", () => setTimeout(h, 60)); };

// ================= validation =================
function parseMoney(v) {
  const s = String(v ?? "").replace(/[$,\s]/g, "");
  if (s === "") return null;
  if (!/^(\d+|\d{1,3}(,\d{3})+)?(\.\d{1,2})?$/.test(String(v ?? "").trim().replace(/^\$/, "").replace(/\s/g, "")) || !/\d/.test(s)) return NaN;
  return Math.round(parseFloat(s) * 100) / 100;
}
function fmtPhone(v) {
  const d = String(v || "").replace(/\D/g, ""); const t = d.length === 11 && d[0] === "1" ? d.slice(1) : d;
  return t.length === 10 ? `(${t.slice(0, 3)}) ${t.slice(3, 6)}-${t.slice(6)}` : String(v || "").trim();
}
// phone fields format as you type: 913 → (913) 555 → (913) 555-0188. Only when adding characters (deleting is left
// alone, so Backspace never fights the punctuation), only for plain US numbers (a leading + or 1, an extension or
// letters are left exactly as typed), and the cursor stays after the same digit, so editing in the middle and
// pasting both work. The full format is applied again when you leave the field.
function phoneAsYouType(v) {
  if (/[^\d\s().\-]/.test(v)) return v;
  const d = v.replace(/\D/g, ""); if (!d || d.length > 10 || d[0] === "1" || d[0] === "0") return v;
  if (d.length <= 3) return d;
  if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}
document.addEventListener("input", e => {
  const t = e.target; if (!t.matches?.('input[type="tel"]') || (e.inputType && !/^insert/.test(e.inputType))) return;
  const old = t.value, caret = t.selectionStart ?? old.length; const nv = phoneAsYouType(old); if (nv === old) return;
  const digitsBefore = old.slice(0, caret).replace(/\D/g, "").length;
  t.value = nv; let pos = 0, seen = 0; while (pos < nv.length && seen < digitsBefore) { if (/\d/.test(nv[pos])) seen++; pos++; }
  if (caret >= old.length) pos = nv.length;
  try { if (document.activeElement === t) t.setSelectionRange(pos, pos); } catch (ex) { /* not focusable */ }
});
document.addEventListener("focusout", e => { const t = e.target; if (t.matches?.('input[type="tel"]') && t.value.trim()) { const f = fmtPhone(t.value); if (f !== t.value) t.value = f; } });
const phoneOk = v =>{ if (!v) return true; const d = v.replace(/\D/g, ""); return d.length === 10 || (d.length === 11 && d[0] === "1"); };
// a customer's mailing address is typed on up to a few lines but kept as one line ("Street, City, ST ZIP"), the way
// it has always been stored and printed on lien letters
const oneLineAddr = s => String(s || "").split(/\s*\n\s*/).map(l => l.replace(/[\s,]+$/, "")).filter(Boolean).join(", ");
const yearMsg = y => y && (!/^\d{4}$/.test(y) || +y < 1900 || +y > new Date().getFullYear() + 1) ? "Use a 4-digit year, like 2014." : "";
const emailOk = v => !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
function vinCheck(raw) {
  const s = String(raw || "").toUpperCase().replace(/[\s-]/g, "");
  if (!s) return { ok: true, value: "" };
  if (!/^[A-Z0-9]+$/.test(s)) return { ok: false, msg: "Use only letters and numbers in the VIN." };
  if (/[IOQ]/.test(s) && s.length === 17) return { ok: false, msg: "VINs never use the letters I, O or Q. Check for a 1, 0 or 9." };
  if (s.length !== 17) return { ok: true, value: s, warn: `That's ${s.length} characters. Cars and trucks from 1981 on have 17. Fine for older cars or equipment serials.` };
  const map = { A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9, S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9 };
  const wt = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
  let sum = 0; for (let i = 0; i < 17; i++) { const ch = s[i]; sum += (/\d/.test(ch) ? +ch : map[ch]) * wt[i]; }
  const cd = sum % 11 === 10 ? "X" : String(sum % 11);
  if (s[8] !== cd) return { ok: true, value: s, warn: "The VIN's check digit doesn't match, so one character may be wrong. Compare it to the title or the dash plate." };
  return { ok: true, value: s };
}
function friendly(e) {
  const m = String(e?.message || e || "");
  if (/Failed to fetch|NetworkError|network|load failed|abort/i.test(m)) return "No internet connection, so nothing was saved. Check Wi-Fi or cell signal and try again.";
  if (/JWT|expired|not authenticated|401/i.test(m)) return "You've been signed out. Sign in again, then redo that step.";
  if (/row-level security|permission/i.test(m)) return "Your account can't change that. Ask Dale to make you a co-owner.";
  if (/negative/i.test(m)) return "Amounts can't be negative. Enter 0 or more.";
  if (/future/i.test(m)) return "That date is in the future. Use today or an earlier date.";
  return m ? `Unable to save: ${m}. Try again.` : "Unable to finish that. Try again.";
}

// ================= ui helpers =================
// One icon set: 24px grid, 1.9 stroke, round caps. Filled variants are used only for the selected tab.
const ICONS = {
  home: '<path d="M3.5 11.2 12 3.8l8.5 7.4"/><path d="M5.5 9.8V20h4.8v-5.6h3.4V20h4.8V9.8"/>',
  car: '<path d="M3 16.5v-4l1.9-4.7A2 2 0 0 1 6.8 6.5h10.4a2 2 0 0 1 1.9 1.3l1.9 4.7v4"/><path d="M3 12.5h18"/><path d="M3 16.5h18"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/>',
  money: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.3c3 .3 5.5 2.6 5.5 5.7"/>',
  person: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20.5c0-3.9 3.1-7 7-7s7 3.1 7 7"/>',
  doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h6"/>',
  scale: '<path d="M12 4v16M8.5 20h7M5 7.5h14"/><path d="M5 7.5 2.5 13.5M5 7.5l2.5 6M19 7.5l-2.5 6M19 7.5l2.5 6"/><path d="M2.5 13.5a2.5 2.5 0 0 0 5 0zM16.5 13.5a2.5 2.5 0 0 0 5 0z"/>', // lien cases
  gear: '',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.6v.6"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  xcircle: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.6"/><path d="M21 16l-5-5-9 8"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  checkcircle: '<circle cx="12" cy="12" r="9"/><path d="M8 12.3l2.8 2.8L16.3 9.5"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  message: '<path d="M4 5h16v11H9l-5 4z"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>',
  print: '<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>',
  share: '<path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5v9h14v-9h-1"/>', // only for sending something to someone
  expand: '<path d="M14 4h6v6"/><path d="M20 4l-6.5 6.5"/><path d="M10 20H4v-6"/><path d="M4 20l6.5-6.5"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  out: '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  back: '<path d="M15 4.5 7.5 12l7.5 7.5"/>',
  chev: '<path d="M9 5l7 7-7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pencil: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  exclam: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5"/><circle cx="12" cy="16.5" r=".7" fill="currentColor"/>',
  warn: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".7" fill="currentColor"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  offline: '<path d="M3 3l18 18"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M5 12.8a10 10 0 0 1 4.3-2.4M19 12.8a10 10 0 0 0-3-2"/><path d="M2 9.3a14.5 14.5 0 0 1 4.6-2.9M22 9.3A14.5 14.5 0 0 0 11 6"/><circle cx="12" cy="19.5" r=".8" fill="currentColor"/>',
  upload: '<path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M5 20h14"/>',
  text: '<path d="M3 19L8.5 5h1L15 19M5.2 14h7.6"/><path d="M15.5 19l3-7.5h.6l3 7.5M16.6 16.8h4.4"/>',
  download: '<path d="M12 4v12"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>',
  team: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M19 8v6M16 11h6"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
  building: '<path d="M4 21V5l8-2v18M12 8h8v13"/><path d="M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2"/>'
};
// gear outline and filled share one path
const GEAR = (() => { const N = 8, R1 = 9.6, R2 = 7.4, w1 = 0.2, w2 = 0.34; const p = []; for (let i = 0; i < N; i++) { const a = i * 2 * Math.PI / N; [[R2, a - w2], [R1, a - w1], [R1, a + w1], [R2, a + w2]].forEach(([r, t]) => p.push(`${(12 + r * Math.sin(t)).toFixed(2)} ${(12 - r * Math.cos(t)).toFixed(2)}`)); } return "M" + p.join("L") + "Z"; })();
ICONS.gear = `<path d="${GEAR}"/><circle cx="12" cy="12" r="3"/>`;
const FILLED = {
  home: '<path d="M12 3.1 2.7 11.2a1 1 0 0 0 1.3 1.5l.9-.8V20a1 1 0 0 0 1 1h4.4v-6.2h3.4V21H18a1 1 0 0 0 1-1v-8.1l.9.8a1 1 0 0 0 1.3-1.5Z"/>',
  car: '<path d="M4.4 7.5A2.6 2.6 0 0 1 6.8 5.8h10.4a2.6 2.6 0 0 1 2.4 1.7l1.8 4.6c.4.2.6.6.6 1.1V16a1 1 0 0 1-1 1h-1.1a2.9 2.9 0 0 0-5.8 0H9.9a2.9 2.9 0 0 0-5.8 0H3a1 1 0 0 1-1-1v-2.8c0-.5.2-.9.6-1.1Zm2.1 4.3h11L16.2 8a.8.8 0 0 0-.7-.5h-7a.8.8 0 0 0-.7.5Z"/><circle cx="7" cy="17.6" r="2.1"/><circle cx="17" cy="17.6" r="2.1"/>',
  money: '<path fill-rule="evenodd" d="M4.5 5.5h15a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 16V8a2.5 2.5 0 0 1 2.5-2.5Zm7.5 3a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM5.1 9.2a.95.95 0 0 0-.95.95v3.7a.95.95 0 0 0 1.9 0v-3.7a.95.95 0 0 0-.95-.95Zm13.8 0a.95.95 0 0 0-.95.95v3.7a.95.95 0 0 0 1.9 0v-3.7a.95.95 0 0 0-.95-.95Z"/>',
  people: '<circle cx="9" cy="7.8" r="3.5"/><path d="M2.5 19.6c0-3.7 2.9-6.5 6.5-6.5s6.5 2.8 6.5 6.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1Z"/><circle cx="17.2" cy="8.8" r="2.7"/><path d="M16.6 13.3c2.9.2 4.9 2.6 4.9 5.6a1 1 0 0 1-1 1h-3.4c.1-.5.1-.9.1-1.4 0-2-.2-3.7-.6-5.2Z"/>',
  gear: `<path fill-rule="evenodd" d="${GEAR}M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8Z"/>`
};
const icon = (n, cls = "icon") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ""}</svg>`;
const iconFill = (n, cls = "icon") => `<svg class="${cls}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${FILLED[n] || ""}</svg>`;
function fillIcons(root) { (root || document).querySelectorAll("[data-icon]").forEach(el => { el.outerHTML = icon(el.dataset.icon); }); }
// Title Case for button labels built from kansas.js labels (the letters themselves keep their own wording)
const MINOR = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "from", "in", "of", "on", "or", "the", "to", "with"]);
const titleCase = str => String(str || "").replace(/[A-Za-z][\w']*/g, (w, i) => (i > 0 && MINOR.has(w.toLowerCase()) && !/[(\/]\s*$/.test(str.slice(0, i))) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1));
const chev = (txt = "") => `<span class="chev">${txt}</span>`;
// a search field under a large title: looks like the iOS search bar and opens the one search, ready to type
const searchField = () => `<button class="searchfield" type="button" data-act="search">${icon("search")}<span>Name, car, plate or VIN</span></button>`;
// money input: shows $, opens the decimal keypad, rejects letters, formats as 1,234.56 when you leave it
const moneyVal = v => (v === "" || v == null || !(+v || +v === 0)) ? "" : (+v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const moneyInput = (id, v = "", extra = "") => `<div class="money"><input id="${id}" inputmode="decimal" autocomplete="off" data-money value="${esc(moneyVal(v))}" ${extra}></div>`;
document.addEventListener("beforeinput", e => { if (e.target.matches?.("input[data-money]") && e.inputType === "insertText" && e.data && /[^\d.,]/.test(e.data)) e.preventDefault(); });
document.addEventListener("focusout", e => {
  const t = e.target; if (!t.matches) return;
  if (t.matches("input[data-money]")) { const n = parseMoney(t.value); if (n != null && !Number.isNaN(n)) t.value = moneyVal(n); }
  if (t.matches("input[type=email]") && t.id && t.closest(".field") && t.id !== "authEmail") { const v = t.value.trim(); fieldErr(t.id, v && !emailOk(v) ? "Enter a full email address, like name@example.com." : ""); }
});

// ---- status bar for confirmations and Undo: stays until your next action or until you dismiss it ----
// "Next action" = tapping another control, going to another screen, opening or closing a sheet, or another save
// (which shows its own bar). Scrolling or reading is not an action, so the bar (and its Undo) stays while you scroll.
// It never covers a control and never scrolls the page:
// - in a sheet it takes its own row above the sheet's buttons;
// - on a job screen it is an inline strip in the page, at the top of the Next Step card (in normal flow, so the
//   card's buttons simply sit below it);
// - on other screens it floats above the tab bar, and the page's bottom padding grows by its height so every control
//   can be scrolled clear of it. If, where it lands, it would sit over a filled (primary) button, it goes inline
//   instead, at the top of the screen under the title.
let toastAt = 0, toastHash = "";
let toastHold = null; // while set, toasts are collected and shown later (after a follow-up sheet closes)
// opts.jobId: the bar is about that job. Shown anywhere but that job's own screen, it also offers Open Job.
function toast(text, action, opts = {}) {
  if (toastHold) { toastHold.push([text, action, opts]); return; }
  const el = $("toast");
  const openJob = opts.jobId && jobById(opts.jobId) && location.hash !== "#job/" + opts.jobId && $("overlay").hidden;
  // "Undo Work Done": in the compact strip (in a job's Next Step card) only "Undo" shows; VoiceOver still hears it all
  const actLabel = a => /^Undo /.test(a) ? `Undo<span class="ulong"> ${esc(a.slice(5))}</span>` : esc(a);
  const acts = (action ? `<button class="linkbtn" type="button" id="toastAct">${icon("undo")}${actLabel(action.label)}</button>` : "") + (openJob ? `<button class="linkbtn" type="button" id="toastOpen">Open Job</button>` : "");
  const nx = String(text).match(/^(.*?\.)( Next, [^.]*\.)$/); // "Work done on …. Next, create the invoice."
  const txt = nx ? `${esc(nx[1])}<span class="tnext">${esc(nx[2])}</span>` : esc(text);
  el.innerHTML = (opts.ok ? `<span class="ok">${icon("check")}</span>` : "") + `<span class="txw"><span class="tx">${txt}</span>` + (acts ? ` <span class="tacts">${acts}</span>` : "") + `</span><button class="iconbtn" type="button" id="toastX" aria-label="Dismiss">${icon("close")}</button>`;
  if (action && !/^undo/i.test(action.label)) el.querySelector("#toastAct svg")?.remove();
  el.hidden = false; placeToast(); toastAt = Date.now();
  if (action) $("toastAct").onclick = () => { hideToast(); action.run(); };
  if (openJob) $("toastOpen").onclick = () => { hideToast(); go("job/" + opts.jobId); };
  $("toastX").onclick = hideToast;
  // inline on the screen: the control you used is usually gone (the screen was redrawn), so the keyboard lands on
  // the strip's first action, without moving the page
  const ae = document.activeElement;
  if (el.classList.contains("inline") && (!ae || ae === document.body || !ae.isConnected || ae === $("main"))) { const f = $("toastAct") || $("toastOpen"); if (f) { try { f.focus({ preventScroll: true }); } catch (e) { /* gone */ } } }
  settleFocus();
}
// what a toast calls a job: "Angela's Honda Accord" (the customer's first name and the car, no year)
function jobRef(j) {
  const first = (cust(j.customer_id)?.name || "").trim().split(/\s+/)[0];
  const v = j.vehicle || {}; const car = j.kind === "property" ? (j.property?.address || "building job") : ([v.make, v.model].filter(Boolean).join(" ") || vehicleText(j));
  return first ? `${first}'s ${car}` : `The ${car}`;
}
const firstName = j => (cust(j.customer_id)?.name || "").trim().split(/\s+/)[0] || "the customer";
// where an inline strip goes when the spot it wants is scrolled out of sight: before the first block of the screen
// that starts in view, so it is seen and nothing above it moves
function firstBlockInView(main) {
  const navB = $("navbar").getBoundingClientRect().bottom;
  return [...main.children].find(c => c !== $("toast") && c.offsetParent && c.getBoundingClientRect().top >= navB - 1) || null;
}
// scrolled down, where an inline strip can go so it is seen: just above the highest block (or a card or row inside a
// one-column group or list) whose top is in view with room for the whole strip under it
function spotInView(main, band, h) {
  const el = $("toast"); let best = null;
  const oneCol = p => { if (p === main) return true; const cs = getComputedStyle(p); return cs.display === "block" || (cs.display === "grid" && cs.gridTemplateColumns.trim().split(/\s+/).length === 1); };
  const walk = (parent, d) => {
    if (d > 4 || !oneCol(parent) || parent.matches("a,button,label,summary,p,h1,h2,h3,.row,.jrow,.task,.toast,details:not([open])")) return;
    for (const c of parent.children) {
      if (c === el || !c.offsetParent || c.matches("summary")) continue;
      const r = c.getBoundingClientRect(); if (!r.height || r.bottom <= band.top || r.top >= band.bottom) continue;
      if (r.top >= band.top - 1 && r.top + h <= band.bottom + 1) { if (!best || r.top < best.top) best = { c, parent, top: r.top }; }
      else if (r.top < band.top) walk(c, d + 1); // starts above the view: look inside it
    }
  };
  walk(main, 0); return best;
}
// the visible part of the screen: between the nav bar and the tab bar (no tab bar on a computer)
function viewBand(navB) {
  // (the bar is position: fixed, so it has no offsetParent even when shown: test its display and boxes instead)
  const tb = $("tabbar"); const tr = tb && getComputedStyle(tb).display !== "none" && tb.getClientRects().length ? tb.getBoundingClientRect() : null;
  return { top: navB, bottom: tr ? Math.min(tr.top, innerHeight) : innerHeight };
}
// the job screen: the strip always lands where it can be seen, between the nav bar and the tab bar, without moving
// anything you're looking at.
// 1. At the top of the Next Step card whenever any part of the card is in view. If the card's top edge is tucked a
//    little under the nav bar (the strip itself is in view), the page nudges just enough to show the card's top.
// 2. Otherwise before the first block that is fully in view, then before any block (or card row) whose top is in
//    view with room for the whole strip under it. Never under the tab bar.
// In the card the strip is compact (its Undo sits on the message's line), and the card's "Next Step" label and help
// sentence step aside while it shows, so the card's filled button stays on the first screen.
// 3. If the card is partly in view but its top isn't, the strip still goes in the card: before the first of its rows
//    whose top is in view, or at its end.
function placeOnJob(main, putInline, navB) {
  const el = $("toast"); const band = viewBand(navB);
  const fits = () => { const r = el.getBoundingClientRect(); return r.top >= band.top - 1 && r.bottom <= band.bottom + 1; };
  const card = main.querySelector(":scope > .nextcard");
  if (card) {
    const cr = card.getBoundingClientRect();
    if (cr.bottom > band.top && cr.top < band.bottom) {
      el.classList.add("cstrip"); card.classList.add("hasconf");
      putInline(card.firstElementChild, card);
      if (fits()) {
        const tuck = band.top + 8 - card.getBoundingClientRect().top;
        if (tuck > 0 && tuck <= 48) window.scrollBy(0, -tuck);
        fitTrackJob(); return;
      }
      const rows = [...card.children].filter(c => c !== el && c.offsetParent);
      for (const r of rows) { const rr = r.getBoundingClientRect(); if (rr.top >= band.top - 1 && rr.top < band.bottom) { putInline(r, card); if (fits()) { fitTrackJob(); return; } } }
      putInline(null, card); if (fits()) { fitTrackJob(); return; }
      el.classList.remove("cstrip"); card.classList.remove("hasconf");
    }
  }
  if (main.contains(el)) document.body.appendChild(el); // measure the screen as it is without the strip
  const R = new Map(); const rect = e => { if (!R.has(e)) R.set(e, e.getBoundingClientRect()); return R.get(e); };
  const blocks = [...main.children].filter(c => c !== el && c.offsetParent);
  const cardRows = card ? [...card.children].filter(c => c !== el && c.offsetParent) : [];
  const full = blocks.filter(c => { const r = rect(c); return r.top >= band.top - 1 && r.bottom <= band.bottom + 1; });
  const topIn = [...cardRows.map(c => [c, card]), ...blocks.map(c => [c, main])].filter(([c]) => { const r = rect(c); return r.top >= band.top - 1 && r.top < band.bottom; })
    .sort((a, b) => rect(a[0]).top - rect(b[0]).top);
  for (const [c, parent] of [...full.map(c => [c, main]), ...topIn]) { putInline(c, parent); if (fits()) return; }
  // nothing has room (a very short screen): the top of the first block that starts in view, as before
  putInline(firstBlockInView(main));
}
function placeToast() {
  const el = $("toast"), m = $("modal"), main = $("main");
  const inSheet = !$("overlay").hidden && !!m.querySelector(".mbody");
  el.classList.toggle("insheet", inSheet); el.classList.remove("inline", "cstrip"); unconf();
  let inline = false;
  if (inSheet) { const foot = m.querySelector(":scope > .modalfoot"); if (foot) m.insertBefore(el, foot); else m.appendChild(el); }
  else {
    const navB = $("navbar").getBoundingClientRect().bottom;
    const putInline = (before, parent = main) => { el.classList.add("inline"); if (before) parent.insertBefore(el, before); else parent.appendChild(el); inline = true; };
    const head = main.querySelector(":scope > .pagehead, :scope > .head");
    if (main.dataset.view === "job") { placeOnJob(main, putInline, navB); inline = true; }
    else {
      if (el.parentElement !== document.body) document.body.appendChild(el);
      // every other screen (the five tab screens, a customer, a lien case, Help): the same inline card under the large
      // title (or, scrolled down, above the first block in view), so a confirmation looks and sits the same everywhere
      // and never covers a row or button. It floats over the bottom of the screen only when there is no spot in view
      // to put it; the page's bottom padding grows by the bar's height then, so whatever it covers can be scrolled clear.
      if (head && head.getBoundingClientRect().bottom > navB && head.nextElementSibling) putInline(head.nextElementSibling);
      else { const sp = spotInView(main, viewBand(navB), el.offsetHeight + 8); if (sp) putInline(sp.c, sp.parent); }
    }
  }
  toastHash = location.hash;
  document.documentElement.style.setProperty("--toast-h", inSheet || inline ? "0px" : (el.offsetHeight + 12) + "px");
}
// the screen was redrawn (route) or resized: put the bar back where it belongs, keeping keyboard focus on it
function retoast() {
  const el = $("toast"); if (el.hidden || el.classList.contains("insheet") || !$("overlay").hidden || location.hash !== toastHash) return;
  const had = el.contains(document.activeElement) && document.activeElement;
  placeToast();
  if (had && had.isConnected) { try { had.focus({ preventScroll: true }); } catch (e) { /* gone */ } }
}
window.addEventListener("resize", () => { if (!$("toast").hidden && !$("toast").classList.contains("insheet")) retoast(); });
// after a sheet saves and closes, the keyboard lands on the bar's action (Undo) if there is one, otherwise back on
// the control that opened the sheet (found again when the screen was redrawn), the same as Esc
let saveFocus = null; // { until, key }
const openerKey = el => el && el.nodeType === 1 && el !== document.body ? { id: el.id, act: el.dataset?.act, did: el.dataset?.id, nav: el.dataset?.nav } : null;
function findOpener(k) {
  if (!k) return null;
  if (k.id && $(k.id)) return $(k.id);
  if (k.act) return [...document.querySelectorAll(`[data-act="${k.act}"]`)].find(e => (e.dataset.id || "") === (k.did || "") && e.offsetParent) || null;
  return null;
}
function settleFocus() {
  if (!saveFocus || Date.now() > saveFocus.until || !$("overlay").hidden || !$("confirmOverlay").hidden || !$("actionOverlay").hidden) return;
  const act = !$("toast").hidden && Date.now() - toastAt < 3000 && $("toastAct");
  if (act) { try { act.focus({ preventScroll: true }); } catch (e) { /* gone */ } saveFocus = null; return; }
  const ae = document.activeElement;
  if (ae && ae !== document.body && ae.isConnected) return;
  const el = findOpener(saveFocus.key) || $("main");
  try { el.focus({ preventScroll: true }); } catch (e) { /* gone */ }
}
// a sheet opening or closing is "your next action", so it dismisses the bar, except when the bar was just
// shown by the same step (Save shows "Work done. Undo" and then closes its sheet): then the bar moves with you
const toastFresh = () => !$("toast").hidden && Date.now() - toastAt < 1000;
const unconf = () => document.querySelectorAll(".nextcard.hasconf").forEach(c => c.classList.remove("hasconf"));
function hideToast() {
  const el = $("toast"); el.hidden = true; el.innerHTML = ""; el.classList.remove("insheet", "inline", "cstrip"); unconf();
  if (el.parentElement !== document.body) document.body.appendChild(el);
  document.documentElement.style.setProperty("--toast-h", "0px");
}
// only a tap on a control counts as your next action; a tap on empty space or on text leaves the bar where it is
document.addEventListener("click", e => { if ($("toast").hidden || e.target.closest("#toast") || Date.now() - toastAt < 400) return; if (!e.target.closest("button,a[href],input,select,textarea,label,summary,[data-href],[role=radio],[role=button]")) return; hideToast(); }, true);
window.addEventListener("hashchange", () => { if (!$("toast").hidden && location.hash !== toastHash) hideToast(); });
// scrolling never hides the bar. A floating bar's height is part of the page's bottom padding, so the last control
// can always be scrolled clear of it.

// a button that does slow work shows a spinner and "Saving…" (or its data-busy text) and can't be tapped twice
async function busy(btn, fn) {
  if (btn && (btn.disabled || btn.dataset.busyOn)) return;
  const old = btn ? btn.innerHTML : ""; const label = btn?.dataset.busy || "Saving…";
  if (btn) { btn.disabled = true; btn.dataset.busyOn = "1"; btn.setAttribute("aria-busy", "true"); btn.innerHTML = `<span class="spin" aria-hidden="true"></span>${esc(label)}`; }
  try { return await fn(); }
  finally { if (btn && btn.isConnected) { btn.disabled = false; delete btn.dataset.busyOn; btn.removeAttribute("aria-busy"); btn.innerHTML = old; if (modalGate && $("modal").contains(btn)) modalGate(); } }
}
const coarse = matchMedia("(pointer: coarse)").matches;
const FOCUSABLE = 'button:not([disabled]),a[href],input:not([type=hidden]):not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
let modalDirty = false, modalOnClose = null, modalOpener = null, modalOpenerKey = null, modalGate = null, modalOnDiscard = null;
function trapFocus(box, e) {
  if (e.key !== "Tab") return;
  const f = [...box.querySelectorAll(FOCUSABLE)].filter(x => x.offsetParent !== null);
  if (!f.length) { e.preventDefault(); return; } const first = f[0], last = f.at(-1);
  if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}
// Sheets: Cancel on the leading edge, the one primary action (filled) on the trailing edge.
// A view-only sheet gets a single Close on the trailing edge (Done only ever appears paired with Cancel). Swipe down on the top bar or press Esc to close.
function openModal(html, opts = {}) {
  const keepToast = toastFresh(); if (keepToast) document.body.appendChild($("toast")); else if (!$("toast").hidden) hideToast();
  if ($("overlay").hidden) { modalOpener = document.activeElement; modalOpenerKey = openerKey(modalOpener); }
  const m = $("modal");
  m.style.transform = ""; m.classList.toggle("medium", opts.size === "medium");
  m.innerHTML = `<header class="sheethead"><div class="sh-lead"></div><h2 id="mTitle"></h2><div class="sh-trail"></div></header><div class="mbody">${html}</div>`;
  const body = m.querySelector(".mbody"), lead = m.querySelector(".sh-lead"), trail = m.querySelector(".sh-trail");
  const h = body.querySelector("h2"); if (h) { $("mTitle").innerHTML = h.innerHTML; h.remove(); } else $("mTitle").textContent = opts.title || "";
  m.setAttribute("aria-labelledby", "mTitle");
  const foot = body.querySelector(".modalfoot"); let cancel = null;
  if (foot) {
    const form = foot.closest("form");
    if (form) { form.id = form.id || "mform"; foot.querySelectorAll("button[type=submit]").forEach(b => b.setAttribute("form", form.id)); }
    cancel = foot.querySelector('[data-act="close"]:not(.primary)');
    if (cancel) { cancel.className = "btn plain"; cancel.textContent = "Cancel"; lead.appendChild(cancel); }
    const subs = [...foot.querySelectorAll("button[type=submit]")];
    if (subs.length === 1 && !foot.hasAttribute("data-keep")) { const s = subs[0]; s.className = "btn primary"; trail.appendChild(s); }
    if (foot.children.length) m.appendChild(foot); else foot.remove();
  }
  // nothing to commit: a plain "Close" (Done is only ever paired with Cancel), or a leading Cancel when the caller asks
  if (!cancel && !trail.children.length) { if (opts.cancelOnly) lead.innerHTML = `<button class="btn plain" type="button" data-act="close">Cancel</button>`; else trail.innerHTML = `<button class="btn plain" type="button" data-act="close">Close</button>`; }
  { const mb = body; if (!mb.querySelector(FOCUSABLE)) { mb.tabIndex = 0; mb.setAttribute("role", "region"); mb.setAttribute("aria-label", $("mTitle").textContent || "Details"); } }
  sheetNet(); addClears(body); fitAllKv(body); netSends();
  $("overlay").hidden = false; if (keepToast) placeToast(); document.body.style.overflow = "hidden"; modalDirty = false; modalOnClose = opts.onClose || null; modalOnDiscard = opts.onDiscard || null; modalGate = null;
  body.scrollTop = 0;
  const f = m.querySelector("[autofocus]") || (!coarse && body.querySelector("input:not([type=hidden]):not([type=file]):not([readonly]),select,textarea"));
  setTimeout(() => { const el = f && f.isConnected ? f : (trail.querySelector("button") || lead.querySelector("button")); if (el && !$("overlay").hidden) el.focus(); }, 30);
  // swipe down on the top bar to close (asks first if something was typed)
  const head = m.querySelector(".sheethead"); let sy = null;
  head.addEventListener("touchstart", e => { if (e.target.closest("button")) return; sy = e.touches[0].clientY; }, { passive: true });
  head.addEventListener("touchmove", e => { if (sy == null) return; m.style.transform = `translateY(${Math.max(0, e.touches[0].clientY - sy)}px)`; }, { passive: true });
  head.addEventListener("touchend", e => { if (sy == null) return; const dy = e.changedTouches[0].clientY - sy; sy = null; m.style.transform = ""; if (dy > 90) closeModal(); });
}
// name and phone fields in sheets get a Clear (×) button while they have text (search fields already have one;
// money fields and notes don't get one)
const CLEAR_IDS = ["ajName", "ajPhone", "ajYear", "ajMake", "ajModel", "ejYear", "ejMake", "ejModel", "cuName", "cuPhone", "stName", "stPhone", "hpName", "hpPhone", "ejAdj", "ejAdjPh"];
function addClears(root) {
  CLEAR_IDS.forEach(id => {
    const inp = root.querySelector("#" + id); if (!inp || inp.closest(".clearable")) return;
    const w = document.createElement("div"); w.className = "clearable"; inp.before(w); w.appendChild(inp);
    const lab = root.querySelector(`label[for="${id}"]`); const what = lab ? lab.textContent.replace(/\(optional\)/i, "").trim().toLowerCase() : "text";
    const b = document.createElement("button"); b.type = "button"; b.className = "clearx"; b.setAttribute("aria-label", "Clear " + what); b.innerHTML = icon("xcircle"); w.appendChild(b);
    const sync = () => { b.hidden = !inp.value || inp.readOnly || inp.hidden; };
    inp.addEventListener("input", sync); inp.addEventListener("focus", sync); inp.addEventListener("change", sync); sync();
    b.addEventListener("click", () => { inp.value = ""; inp.dispatchEvent(new Event("input", { bubbles: true })); sync(); inp.focus(); });
  });
}
// offline while a sheet is open: the offline bar is behind the sheet, so the sheet says it too
function sheetNet() {
  const body = $("modal").querySelector(".mbody"); if (!body) return;
  let n = body.querySelector(":scope > .sheetoff");
  if (navigator.onLine) { if (n) n.remove(); return; }
  if (!n) { n = document.createElement("p"); n.className = "sheetoff"; n.setAttribute("role", "status"); body.prepend(n); }
  n.innerHTML = `${icon("offline")}<span><b>Offline.</b> Jobs, photos, payments and stage changes are saved on this device and upload later. Sending needs the internet.</span>`;
}
// offline, the buttons that send something (Send Estimate…, Send Invoice…, Send Reminder…, Email Invoice, and Text
// and Email in the send sheets) look unavailable and say "Needs internet" on them. They stay focusable and tappable:
// a tap explains, the same as before. They come back the moment the connection does. Copy Message still works.
const SEND_SEL = '[data-act="cust-link"],[data-act="remind"],[data-act="email-invoice"],[data-act="link-send"][data-how="sms"],[data-act="link-send"][data-how="email"],[data-remsend="sms"],[data-remsend="email"],#siForm [data-how="text"],#siForm [data-how="email"]';
const NEEDS_NET = "That needs the internet. While offline you can still add jobs, photos and payments and move jobs along.";
function netSends() {
  const off = !navigator.onLine;
  document.querySelectorAll(SEND_SEL).forEach(b => {
    const was = b.classList.contains("needsnet"); if (was === off) return;
    b.classList.toggle("needsnet", off);
    if (off) {
      b.setAttribute("aria-disabled", "true");
      const n = document.createElement("span"); n.className = "nnote"; n.textContent = "Needs internet";
      const host = b.matches(".row, .choice") ? (b.querySelector(".t, b") || b) : b; host.appendChild(n);
    } else { b.removeAttribute("aria-disabled"); b.querySelectorAll(".nnote").forEach(n => n.remove()); }
  });
}
// bring a field into view in the sheet and put the cursor in it (a group of choices gets its first choice focused)
function revealField(id) {
  const el = typeof id === "string" ? $(id) : id; if (!el) return;
  const target = el.matches("input,select,textarea,button") ? el : el.querySelector("input:not([type=hidden]),select,textarea,button") || el;
  const box = el.closest(".field") || el;
  box.scrollIntoView({ block: "center", behavior: "auto" });
  try { target.focus({ preventScroll: true }); } catch (e) { /* gone */ }
}
// a sheet's Save is always tappable. Tapping it with a required field still empty doesn't save: it scrolls to the
// first empty one, shows the reason under it and puts the cursor there. Each error clears as soon as it's fixed.
// rules: [{ id, ok: () => bool, msg, show?, clear? }]
function gateSave(rules) {
  const btn = $("modal").querySelector(".sh-trail button[type=submit]"); if (!btn || !btn.form) return;
  modalGate = () => rules.forEach(r => { if (r.shown && r.ok()) { if (r.clear) r.clear(); else fieldErr(r.id, ""); r.shown = false; } });
  btn.form.addEventListener("submit", e => {
    const bad = rules.filter(r => !r.ok()); if (!bad.length) return;
    e.preventDefault(); e.stopImmediatePropagation();
    bad.forEach(r => { if (r.show) r.show(); else fieldErr(r.id, r.msg); r.shown = true; });
    revealField(bad[0].focus || bad[0].id);
  }, true);
}
const pickDate = id => ({ id, ok: () => !!val(id), msg: "Pick a date." });
$("modal").addEventListener("input", () => modalGate && modalGate());
$("modal").addEventListener("click", () => { if (!modalGate) return; modalGate(); setTimeout(() => modalGate && modalGate(), 0); });
async function closeModal(force) {
  if ($("overlay").hidden) return;
  if (!force && modalDirty) {
    const save = $("modal").querySelector(".sh-trail button[type=submit]");
    const canSave = save && !save.disabled;
    const choice = await actionSheet({ title: "You have changes that aren't saved.", buttons: [{ label: "Discard Changes", value: "discard", destructive: true }, ...(canSave ? [{ label: "Save Changes", value: "save" }] : [])], cancel: "Keep Editing" });
    if (choice === "save") { if (save.isConnected && !save.disabled) { const fm = save.form; if (fm && fm.requestSubmit) fm.requestSubmit(save); else save.click(); } return; }
    if (choice !== "discard") return;
    if (modalOnDiscard) { try { modalOnDiscard(); } catch (e) { /* ignore */ } }
  }
  const keepToast = force && toastFresh(); if (keepToast) document.body.appendChild($("toast")); else if (!$("toast").hidden) hideToast();
  $("overlay").hidden = true; $("modal").innerHTML = ""; if (keepToast) placeToast(); modalDirty = false; modalGate = null; modalOnDiscard = null; document.body.style.overflow = "";
  const cb = modalOnClose; modalOnClose = null; if (cb) cb();
  if (modalOpener && modalOpener.isConnected) { try { modalOpener.focus({ preventScroll: true }); } catch (e) { /* gone */ } }
  // closed by its own step (Save, a send, a pick): the screen is usually redrawn next, so focus settles once it is
  if (force) { saveFocus = { until: Date.now() + 4000, key: modalOpenerKey }; setTimeout(settleFocus, 0); setTimeout(settleFocus, 400); }
  modalOpener = null;
  if (parseHash().view === "job") setTimeout(nudgeCardTop, 450);
}
// after a sheet closes on a job screen, the Next Step card is never left with its top tucked under the nav bar: when
// some of the card is in view, the page moves up just enough to show its top (a quarter of the screen at most), as long as the control you came back to
// (the focused row) stays in view. The same small card-top nudge the inline confirmation uses; nothing else scrolls.
function nudgeCardTop() {
  if (!$("overlay").hidden || parseHash().view !== "job") return;
  const t = $("toast"); if (!t.hidden && $("main").contains(t)) return; // placeOnJob already placed and nudged it
  const card = document.querySelector("#main > .nextcard"); if (!card) return;
  const navB = $("navbar").getBoundingClientRect().bottom; const band = viewBand(navB);
  const cr = card.getBoundingClientRect(); const tuck = band.top + 8 - cr.top;
  if (tuck <= 0 || tuck > (band.bottom - band.top) / 4 || cr.bottom <= band.top + 24) return; // small: a quarter screen at most
  const f = document.activeElement; const fr = f && f !== document.body && $("main").contains(f) ? f.getBoundingClientRect() : null;
  if (fr && fr.bottom + tuck > band.bottom) return;
  window.scrollBy(0, -tuck);
}
$("modal").addEventListener("input", e => { if (!e.target.closest("[data-nodirty]")) modalDirty = true; });
// message boxes grow to fit their whole message (no scrolling inside a box): CSS field-sizing where the browser has
// it, otherwise measured here when the sheet opens, on every change, and when the screen size changes
function growBox(t) {
  if (!t || !t.isConnected || getComputedStyle(t).fieldSizing === "content") return;
  t.style.height = "auto"; t.style.height = (t.scrollHeight + t.offsetHeight - t.clientHeight) + "px";
}
const growAll = () => document.querySelectorAll("#modal textarea.copybox").forEach(growBox);
$("modal").addEventListener("input", e => { if (e.target.matches("textarea.copybox")) growBox(e.target); });
onWidthChange(() => requestAnimationFrame(growAll));
$("modal").addEventListener("keydown", e => trapFocus($("modal"), e));
$("overlay").addEventListener("mousedown", e => { if (e.target.id === "overlay") closeModal(); });

// ---- alerts: specific title, verb buttons, Cancel leading (or last when stacked), destructive in red and never the default ----
let confirmResolve = null, confirmOpener = null, confirmButtons = [];
function alertBox({ title, body = "", buttons }) {
  if (confirmResolve) confirmDone(null);
  return new Promise(res => {
    confirmResolve = res; confirmOpener = document.activeElement;
    const cancelB = buttons.find(b => b.role === "cancel"); const others = buttons.filter(b => b !== cancelB);
    const stack = buttons.length > 2 || buttons.some(b => b.label.length > 13);
    confirmButtons = stack ? [...others, ...(cancelB ? [cancelB] : [])] : [...(cancelB ? [cancelB] : []), ...others];
    const hasDanger = buttons.some(b => b.role === "destructive");
    $("confirmBox").innerHTML = `<div class="abody"><h2 id="cTitle">${esc(title)}</h2>${body ? `<div class="atext" id="cText">${body}</div>` : ""}</div>
      <div class="abtns ${stack ? "stack" : ""}" style="--n:${confirmButtons.length}">${confirmButtons.map((b, i) => `<button type="button" data-cf="${i}" class="${b.role === "destructive" ? "destructive" : ""} ${(b.role === "default" && !hasDanger) || (b.role === "cancel" && hasDanger) ? "default" : ""}">${esc(b.label)}</button>`).join("")}</div>`;
    $("confirmBox").setAttribute("aria-labelledby", "cTitle");
    if (body) $("confirmBox").setAttribute("aria-describedby", "cText"); else $("confirmBox").removeAttribute("aria-describedby");
    $("confirmBox").tabIndex = -1;
    $("confirmOverlay").hidden = false;
    setTimeout(() => { if ($("confirmOverlay").hidden) return; const di = confirmButtons.findIndex(b => b.role === "default"); const el = !hasDanger && di >= 0 ? $("confirmBox").querySelector(`[data-cf="${di}"]`) : $("confirmBox"); el.focus(); }, 30);
  });
}
function confirmBox({ title, body = "", ok = "OK", cancel = "Cancel", danger = false }) {
  const b = []; if (cancel) b.push({ label: cancel, value: false, role: "cancel" }); b.push({ label: ok, value: true, role: danger ? "destructive" : "default" });
  return alertBox({ title, body, buttons: b });
}
function confirmDone(v) { $("confirmOverlay").hidden = true; const r = confirmResolve; confirmResolve = null; if (confirmOpener && confirmOpener.isConnected) { try { confirmOpener.focus({ preventScroll: true }); } catch (e) { /* gone */ } } if (r) r(v); }
$("confirmOverlay").addEventListener("click", e => { const b = e.target.closest("[data-cf]"); if (!b) return; confirmDone(confirmButtons[+b.dataset.cf].value); });
$("confirmBox").addEventListener("keydown", e => trapFocus($("confirmBox"), e));
// ---- action sheet: destructive at the top, Cancel at the bottom ----
let actionResolve = null, actionOpener = null, actionButtons = [];
function actionSheet({ title, buttons, cancel = "Cancel" }) {
  if (actionResolve) actionDone(null);
  return new Promise(res => {
    actionResolve = res; actionOpener = document.activeElement;
    actionButtons = [...buttons.filter(b => b.destructive), ...buttons.filter(b => !b.destructive)];
    $("actionBox").innerHTML = `<div class="agroup">${title ? `<div class="atitle" id="aTitle">${esc(title)}</div>` : ""}${actionButtons.map((b, i) => `<button type="button" data-as="${i}" class="${b.destructive ? "destructive" : ""}">${esc(b.label)}</button>`).join("")}</div>
      <div class="agroup"><button type="button" data-as="-1" class="cancel">${esc(cancel)}</button></div>`;
    if (title) $("actionBox").setAttribute("aria-labelledby", "aTitle"); else $("actionBox").setAttribute("aria-label", cancel);
    $("actionOverlay").hidden = false;
    setTimeout(() => { const el = $("actionBox").querySelector('[data-as="-1"]'); if (el && !$("actionOverlay").hidden) el.focus(); }, 30);
  });
}
function actionDone(v) { $("actionOverlay").hidden = true; const r = actionResolve; actionResolve = null; if (actionOpener && actionOpener.isConnected) { try { actionOpener.focus({ preventScroll: true }); } catch (e) { /* gone */ } } if (r) r(v); }
$("actionOverlay").addEventListener("click", e => { const b = e.target.closest("[data-as]"); if (!b && e.target.id !== "actionOverlay") return; actionDone(b && b.dataset.as !== "-1" ? actionButtons[+b.dataset.as].value : null); });
$("actionBox").addEventListener("keydown", e => trapFocus($("actionBox"), e));
document.addEventListener("keydown", e => {
  if (e.key === "/" && !$("appView").hidden && $("overlay").hidden && $("confirmOverlay").hidden && !e.target.closest("input,textarea,select")) { e.preventDefault(); openSearch(); return; }
  if (e.key !== "Escape") return;
  if (!$("confirmOverlay").hidden) { const c = confirmButtons.find(b => b.role === "cancel"); confirmDone(c ? c.value : null); return; }
  if (!$("actionOverlay").hidden) { actionDone(null); return; }
  if (!$("overlay").hidden) closeModal();
});
function fieldErr(id, msg) {
  const el = $(id); if (!el) return;
  const f = el.closest(".field"); if (!f) return;
  f.classList.toggle("invalid", !!msg);
  let m = f.querySelector(".fmsg") || document.getElementById(id + "-err"); if (!m) { m = document.createElement("div"); m.className = "fmsg"; m.id = id + "-err"; m.setAttribute("role", "alert"); f.appendChild(m); }
  m.innerHTML = msg ? `${icon("exclam")}<span>${esc(msg)}</span>` : "";
  const h = f.querySelector(".hint[id]");
  if (msg) { el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-describedby", m.id + (h ? " " + h.id : "")); } else { el.removeAttribute("aria-invalid"); if (h) el.setAttribute("aria-describedby", h.id); }
}
function fieldWarn(id, msg) {
  const el = $(id); if (!el) return; const f = el.closest(".field"); if (!f) return;
  let m = f.querySelector(".fwarn"); if (!m) { m = document.createElement("div"); m.className = "fwarn"; f.appendChild(m); }
  m.innerHTML = msg ? `${icon("warn")}<span>${esc(msg)}</span>` : "";
}
const val = id => ($(id)?.value ?? "").trim();
function dateMsg(id, { required = false, notFuture = true, min = null, minLabel = "" } = {}) {
  const v = val(id);
  if (!v) return required ? "Pick a date." : "";
  if (!K.D(v)) return "Enter a real date, like 3/14/2026.";
  if (v < "1990-01-01") return "Check the year. It looks like a typo.";
  if (notFuture && v > todayISO()) return "That date is in the future. Use today or earlier.";
  if (min && v < min) return `Pick a date on or after ${minLabel || K.fmt(K.D(min))}.`;
  return "";
}
// opts may be a function, for a limit that depends on another field (it's worked out again on every re-check)
const dateRule = (id, opts) => check(id, () => dateMsg(id, typeof opts === "function" ? opts() : opts));
// A check that runs on Save shows its error under the field. From then on that field re-checks itself whenever
// anything in the form is typed or picked, so the error updates or clears the moment the value is fixed, the same
// way a required-field error clears. fn returns the message, or "" when the value is fine.
function check(id, fn) { const el = $(id); if (el) el.__recheck = fn; const m = el ? fn() : ""; fieldErr(id, m); return !m; }
const recheckErrs = e => {
  const f = e.target.closest?.("form"); if (!f) return;
  f.querySelectorAll(".field.invalid").forEach(fd => fd.querySelectorAll("input,textarea,select").forEach(el => { if (el.__recheck && el.id) fieldErr(el.id, el.__recheck()); }));
};
document.addEventListener("input", recheckErrs); document.addEventListener("change", recheckErrs);
// sale times are stored as "10:00 AM" (what prints on letters); the time picker uses 24-hour "10:00"
const to24 = s => { const m = String(s || "").trim().match(/^(\d{1,2}):(\d{2})\s*([AP])\.?M?\.?$/i); if (!m) return /^\d{2}:\d{2}$/.test(s || "") ? s : ""; let h = +m[1] % 12; if (/p/i.test(m[3])) h += 12; return String(h).padStart(2, "0") + ":" + m[2]; };
const to12 = s => { const m = String(s || "").match(/^(\d{2}):(\d{2})/); if (!m) return s || ""; const h = +m[1]; return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`; };

// ================= state =================
// Word list (one word for each thing): job, customer, estimate, invoice, payment, receipt, lien case.
const S = { user: null, account: null, isOwner: false, isDale: false, customers: [], jobs: [], liens: [], payments: [], members: [], invites: [], photos: [], links: [], offlineSince: null };
const STAGES = [
  { k: "estimate", label: "Estimate" }, { k: "in_progress", label: "In Shop" }, { k: "done", label: "Work Done" },
  { k: "invoiced", label: "Invoiced" }, { k: "paid", label: "Paid" }];
const STAGE_LABEL = Object.fromEntries(STAGES.map(s => [s.k, s.label]));
// the stage names (Title Case) are labels; inside a sentence a job "is in the shop now", "is an estimate again"
const STAGE_IS = { estimate: "an estimate", in_progress: "in the shop", done: "done and ready to invoice", invoiced: "invoiced", paid: "paid" };
const METHODS = { cash: "Cash", card: "Card", check: "Check", insurance: "Insurance", other: "Other" };
const balance = j => Math.max(0, Math.round(((+j.amount || 0) - (+j.amount_paid || 0)) * 100) / 100);
const ageDays = j => daysSince(j.invoiced_on || j.completed_on);
// an invoice whose lien case was closed without payment is written off: kept as a record, not counted as owed
const writtenOff = j => j.status === "invoiced" && balance(j) > 0 && !S.liens.some(l => l.job_id === j.id && l.status === "open") && S.liens.some(l => l.job_id === j.id && l.status !== "open" && l.data?.writtenOff);
const owes = j => j.status === "invoiced" && (+j.amount || 0) > 0 && balance(j) > 0 && !writtenOff(j); // only invoiced work counts as owed
const unbilled = j => j.status === "done" && !j._pending;
const overdue = j => owes(j) && (ageDays(j) ?? 0) >= 30;
const cust = id => S.customers.find(c => c.id === id);
const jobById = id => S.jobs.find(j => j.id === id);
// a payment's note without the method repeated ("Check #1042" under "$1,000.00 · Check" shows as "#1042")
// a check's note that is just its number reads "Check #1187" (not a bare "1187")
const payNote = pm => { const n0 = String(pm.note || "").trim(); const m = METHODS[pm.method]; const n = m && n0.toLowerCase().startsWith(m.toLowerCase()) && !/^[a-z]/i.test(n0.slice(m.length)) ? n0.slice(m.length).replace(/^[\s:,.-]+/, "") : n0;
  const num = n.match(/^(?:no\.?\s*|#\s*)?(\d[\d-]*)$/i); return pm.method === "check" && num ? "Check #" + num[1] : n; };
const jobPays = j => S.payments.filter(p => p.job_id === j.id).sort((a, b) => (b.paid_on || "").localeCompare(a.paid_on || "") || (b.created_at || "").localeCompare(a.created_at || ""));
const openLien = jobId => S.liens.find(l => l.job_id === jobId && l.status === "open");
function vehicleText(j) {
  if (j.kind === "property") return j.property?.address || "Building job";
  const v = j.vehicle || {}; return [v.year, v.make, v.model].filter(Boolean).join(" ") || (j.kind === "equipment" ? "Equipment" : "Vehicle");
}
// the work description; older jobs saved with Work left blank got the placeholder title "Estimate", which isn't work
const workText = j => { const t = String(j.title || "").trim(); return t && !(t === "Estimate" && !String(j.description || "").trim()) ? t : ""; };
const jobName = j => `${cust(j.customer_id)?.name || "No customer"} · ${vehicleText(j)}`;
// one look for "overdue" everywhere (Money rows, Customers, Jobs), on the same age colours as the Money chips and bar:
// 30–60 days yellow, 60–90 deep amber, over 90 crimson, each with an icon
// the same words for an overdue invoice everywhere (Money, Customers, Jobs): "Overdue · 100 days", with the exact age;
// under 30 days the grey chip reads "Unpaid · 12 days"
const overdueText = age => `Overdue · ${plural(age, "day")}`;
const overdueChip = (age, text) => age > 90 ? `<span class="chip over">${icon("exclam")}${text}</span>` : age > 60 ? `<span class="chip age60">${icon("clock")}${text}</span>` : age >= 30 ? `<span class="chip age30">${icon("clock")}${text}</span>` : "";
function stageChip(j) {
  if (j.status === "paid") return `<span class="chip paid">${icon("check")}Paid</span>`;
  if (j.status === "done") return `<span class="chip soon">Not invoiced</span>`;
  if (writtenOff(j)) return `<span class="chip up">Written off</span>`;
  if (invUnsent(j)) return `<span class="chip wait">Invoice not sent</span>`;
  if (owes(j)) { const a = ageDays(j) ?? 0; return a >= 30 ? overdueChip(a, overdueText(a)) : `<span class="chip up">${a === 0 ? "Invoiced today" : `Unpaid · ${plural(a, "day")}`}</span>`; }
  return `<span class="chip up">${esc(STAGE_LABEL[j.status])}</span>`;
}

// ================= auth =================
let authMode = "signin", recovering = false, userSignedOut = false;
const wantsSetup = new URLSearchParams(location.search).get("setup") === "1";
function setAuthMode(m, keepMsg) {
  authMode = m;
  $("authTitle").textContent = { signin: "Sign In", signup: "Create Account", reset: "Set a New Password", forgot: "Reset Password" }[m];
  $("authSubmit").textContent = { signin: "Sign In with Password", signup: "Create Account", reset: "Save Password", forgot: "Email Me a Reset Link" }[m];
  $("authSubmit").dataset.busy = { signin: "Signing In…", signup: "Creating Account…", reset: "Saving…", forgot: "Sending…" }[m];
  $("authLead").textContent = { signin: "Track jobs, estimates, invoices and payments for Dale's Auto Body.", signup: "Use the email Dale added for you in Settings under Team.", reset: "Pick a new password you'll remember.", forgot: "Enter your email. A link to set a new password will be sent to it." }[m];
  $("authSwitchText").textContent = m === "signin" ? "New team member?" : m === "forgot" ? "Remembered it?" : "Already have an account?";
  $("authSwitch").textContent = m === "signin" ? "Create Account" : "Sign In";
  $("authPass").autocomplete = m === "signin" ? "current-password" : "new-password";
  $("authEmail").closest(".field").hidden = m === "reset";
  $("authPass").closest(".field").hidden = m === "forgot";
  $("authPassHint").hidden = !(m === "signup" || m === "reset");
  $("authForgotWrap").hidden = m !== "signin";
  $("authSwitchRow").hidden = m === "reset";
  if (!keepMsg) { $("authMsg").textContent = ""; $("authMsg").className = "msg"; }
  fieldErr("authEmail", ""); fieldErr("authPass", "");
}
["authEmail", "authPass"].forEach(id => $(id).addEventListener("input", () => { if ($(id).closest(".field").classList.contains("invalid")) fieldErr(id, ""); }));
$("authShow").addEventListener("click", () => { const p = $("authPass"); const show = p.type === "password"; p.type = show ? "text" : "password"; $("authShow").textContent = show ? "Hide" : "Show"; $("authShow").setAttribute("aria-label", show ? "Hide password" : "Show password"); $("authShow").setAttribute("aria-pressed", show); p.focus(); });
function showOnly(id) { ["authView", "setupView", "appView", "noShopView", "loadView"].forEach(v => $(v).hidden = v !== id); }
$("authSwitch").addEventListener("click", e => { e.preventDefault(); setAuthMode(authMode === "signin" ? "signup" : "signin"); });
const okMsg = html => { $("authMsg").className = "msg good"; $("authMsg").innerHTML = html; };
$("authForm").addEventListener("submit", async e => {
  e.preventDefault();
  const email = val("authEmail").toLowerCase(), password = $("authPass").value, msg = $("authMsg");
  const err = t => { msg.className = "msg err"; msg.innerHTML = `${icon("exclam")}<span>${esc(t)}</span>`; };
  // field problems show under the field (red border, icon, text), like every other form in the app
  const ferr = (id, t) => { msg.className = "msg"; msg.textContent = ""; fieldErr(id, t); $(id).focus(); };
  fieldErr("authEmail", ""); fieldErr("authPass", "");
  if (!email && authMode !== "reset") return ferr("authEmail", "Enter your email address.");
  if (authMode !== "reset" && !emailOk(email)) return ferr("authEmail", "Enter a full email address, like dale@gmail.com.");
  if (authMode === "forgot") {
    return busy($("authSubmit"), async () => {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      if (error) return err(friendly(error));
      okMsg(`<b>Check your email.</b> If ${esc(email)} has an account, a reset link is on its way. Open it on this phone or computer.`);
    });
  }
  if (password.length < 8) return ferr("authPass", authMode === "signin" ? "Passwords have at least 8 characters. Check what you typed." : "Use at least 8 characters for the password.");
  await busy($("authSubmit"), async () => {
    msg.className = "msg"; msg.textContent = "";
    try {
      if (authMode === "reset") {
        const { error } = await sb.auth.updateUser({ password }); if (error) throw error;
        recovering = false; history.replaceState(null, "", location.pathname); toast("Password saved.", null, { ok: true });
        const { data } = await sb.auth.getSession(); bootedFor = undefined; boot(data.session); return;
      }
      if (authMode === "signin") {
        const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error;
      } else {
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
        if (error) throw error;
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) { setAuthMode("signin"); return err("That email already has an account. Sign in, or tap Forgot Password."); }
        if (!data.session) { setAuthMode("signin", true); okMsg(`<b>Check your email.</b> A link was sent to ${esc(email)}. Tap it, then come back here and sign in.`); }
      }
    } catch (ex) { err(/invalid login/i.test(ex.message || "") ? "That email and password don't match. Check them, or tap Forgot Password." : friendly(ex)); }
  });
});
$("authForgot").addEventListener("click", e => { e.preventDefault(); setAuthMode("forgot"); $("authEmail").focus(); });
$("setupForm").addEventListener("submit", async e => {
  e.preventDefault();
  const row = { owner_id: S.user.id, name: val("sName"), address: val("sAddr"), phone: fmtPhone(val("sPhone")), industry: $("sInd").value };
  if (!row.name || !row.address) { $("setupMsg").className = "msg err"; $("setupMsg").textContent = "Enter the business name and address."; return; }
  if (!check("sPhone", () => !val("sPhone") ? "Enter the shop's phone number. It prints on every invoice, reminder and letter." : !phoneOk(val("sPhone")) ? "Enter a 10-digit phone number, like (913) 555-0100." : "")) { $("sPhone").focus(); return; }
  await busy(e.submitter, async () => {
    const { data, error } = await sb.from("shop_accounts").insert(row).select().single();
    if (error) { $("setupMsg").className = "msg err"; $("setupMsg").textContent = friendly(error); return; }
    history.replaceState(null, "", location.pathname); S.account = data; await startApp();
  });
});
$("noShopRetry").addEventListener("click", e => busy(e.currentTarget, async () => { bootedFor = undefined; const { data } = await sb.auth.getSession(); await boot(data.session); }));
$("noShopOut").addEventListener("click", () => { userSignedOut = true; sb.auth.signOut(); });
$("loadRetry").addEventListener("click", () => { bootedFor = undefined; sb.auth.getSession().then(({ data }) => boot(data.session)); });

let bootedFor;
const LAST_EMAIL_KEY = "dab.lastEmail";
async function boot(session) {
  const uid = session?.user?.id || null;
  if (uid === bootedFor) return;
  const wasSignedIn = !!bootedFor; bootedFor = uid;
  if (!session) {
    S.user = null; S.account = null; showOnly("authView"); setAuthMode(wantsSetup ? "signup" : "signin");
    // the email used last on this device is filled in (never the password)
    try { const le = localStorage.getItem(LAST_EMAIL_KEY); if (le && !$("authEmail").value) $("authEmail").value = le; } catch (e) { /* storage blocked */ }
    if (wasSignedIn && !userSignedOut) { $("authMsg").className = "msg err"; $("authMsg").textContent = "You were signed out. Sign in again to keep going."; }
    userSignedOut = false; return;
  }
  S.user = session.user; try { if (S.user.email) localStorage.setItem(LAST_EMAIL_KEY, S.user.email); } catch (e) { /* storage blocked */ }
  showOnly("loadView"); $("loadText").textContent = "Loading jobs and customers…"; $("loadMsg").textContent = ""; $("loadRetry").hidden = true;
  const snap = loadSnapshot(S.user.id);
  if (!navigator.onLine && snap) return startOffline(snap);
  try {
    await sb.rpc("shop_claim_invites");
    const { data, error } = await sb.from("shop_accounts").select("*").order("created_at");
    if (error) throw error;
    const mine = (data || []).find(a => a.owner_id === S.user.id) || (data || [])[0];
    if (!mine) {
      if (wantsSetup) { showOnly("setupView"); return; }
      $("noShopEmail").textContent = S.user.email; showOnly("noShopView"); return;
    }
    S.account = mine; await startApp();
  } catch (ex) {
    if (snap && isNetErr(ex)) return startOffline(snap);
    $("loadText").textContent = "Unable to load the shop."; $("loadMsg").className = "msg err"; $("loadMsg").textContent = friendly(ex); $("loadRetry").hidden = false;
  }
}
async function startApp() {
  S.isDale = S.account.owner_id === S.user.id;
  S.isOwner = S.isDale;
  await loadAll();
  S.isOwner = S.isDale || S.members.some(m => m.user_id === S.user.id && m.active && m.co_owner);
  if (S.isOwner && !S.isDale) await loadAll();
  showOnly("appView"); shellReady(); restoreRoute(); route(); flushQueue();
}
async function startOffline(snap) {
  Object.assign(S, { account: snap.account, isDale: snap.isDale, isOwner: snap.isOwner, customers: snap.customers, jobs: snap.jobs, liens: snap.liens, payments: snap.payments, members: snap.members, invites: snap.invites, photos: snap.photos || [], links: snap.links || [] });
  S.offlineSince = snap.at; await mergePending();
  showOnly("appView"); shellReady(); restoreRoute(); netState(); route();
}
const TABS = [{ k: "home", label: "Today", icon: "home" }, { k: "jobs", label: "Jobs", icon: "car" }, { k: "money", label: "Money", icon: "money" }, { k: "customers", label: "Customers", icon: "people" }, { k: "settings", label: "Settings", icon: "gear" }];
function shellReady() {
  const links = TABS.map(t => `<a href="#${t.k}" data-nav="${t.k}">${icon(t.icon, "icon ic-off")}${iconFill(t.icon, "icon ic-on")}<span class="lbl">${t.label}</span><span class="badgeslot" data-badge="${t.k}"></span></a>`).join("");
  $("tabbar").innerHTML = links; $("nav").innerHTML = links;
  fillIcons(document.querySelector(".side"));
  $("sideWho").innerHTML = `Signed in as <span class="selectable">${esc(S.user?.email || "")}</span>`;
}
// badge only for something critical: invoices unpaid 30+ days
function badges() {
  const n = S.jobs.filter(overdue).length;
  document.querySelectorAll('[data-badge="money"]').forEach(el => { el.innerHTML = n ? `<span class="badge" aria-hidden="true">${n}</span><span class="sr">, ${plural(n, "overdue invoice")}</span>` : ""; });
}
async function loadAll() {
  const a = S.account.id;
  const q = (t, order) => sb.from(t).select("*").eq("account_id", a).order(order[0], { ascending: order[1] });
  const res = await Promise.all([
    q("shop_customers", ["name", true]), q("shop_jobs", ["created_at", false]), q("shop_liens", ["created_at", false]),
    q("shop_payments", ["created_at", false]), q("shop_members", ["created_at", true]),
    S.isOwner ? q("shop_invites", ["created_at", true]) : Promise.resolve({ data: [] }),
    q("shop_job_photos", ["created_at", true]),
    q("shop_job_links", ["created_at", false]),
    sb.from("shop_accounts").select("*").eq("id", a).maybeSingle()
  ]);
  const bad = res.find(r => r.error); if (bad) throw bad.error;
  [S.customers, S.jobs, S.liens, S.payments, S.members, S.invites, S.photos, S.links] = res.slice(0, 8).map(r => r.data || []);
  if (res[8].data) S.account = res[8].data;
  S.offlineSince = null; saveSnapshot(); await mergePending();
}
async function reload() { try { await loadAll(); } catch (ex) { if (isNetErr(ex)) { await mergePending(); netState(); } else toast(friendly(ex)); } }

// ================= offline: snapshot + upload queue =================
const SNAP_KEY = "dab.snapshot.v1";
const isNetErr = e => /Failed to fetch|NetworkError|network|load failed|fetch|abort/i.test(String(e?.message || e || "")) || !navigator.onLine;
function saveSnapshot() {
  try { localStorage.setItem(SNAP_KEY, JSON.stringify({ at: Date.now(), uid: S.user.id, account: S.account, isDale: S.isDale, isOwner: S.isOwner, customers: S.customers, jobs: S.jobs.filter(j => !j._pending).map(j => j._orig ? { ...j, ...j._orig, _orig: undefined } : j), liens: S.liens, payments: S.payments, members: S.members, invites: S.invites, photos: S.photos.filter(p => !p._pending), links: S.links })); } catch (e) { /* storage full or blocked: offline view just won't have data */ }
}
function loadSnapshot(uid) { try { const s = JSON.parse(localStorage.getItem(SNAP_KEY) || "null"); return s && s.uid === uid ? s : null; } catch { return null; } }
const IDB = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open("dab-portal", 1); r.onupgradeneeded = () => r.result.createObjectStore("queue", { keyPath: "qid" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const run = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction("queue", mode); const req = fn(t.objectStore("queue")); t.oncomplete = () => res(req ? req.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error("Couldn't save on this device. Storage may be full.")); }); };
  return { all: () => run("readonly", st => st.getAll()), put: it => run("readwrite", st => st.put(it)), del: k => run("readwrite", st => st.delete(k)) };
})();
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)));
let queueCache = [];
async function mergePending() {
  try { queueCache = (await IDB.all()).filter(i => S.account && i.accountId === S.account.id).sort((a, b) => a.created - b.created); } catch { queueCache = []; }
  S.jobs = S.jobs.filter(j => !j._pending); S.customers = S.customers.filter(c => !c._pending); S.photos = (S.photos || []).filter(p => !p._pending);
  for (const it of queueCache) {
    if (it.type === "job") {
      if (it.customer && !S.customers.some(c => c.id === it.customer.id)) S.customers.push({ ...it.customer, _pending: true });
      if (!S.jobs.some(j => j.id === it.job.id)) S.jobs.unshift({ ...it.job, amount_paid: 0, created_at: new Date(it.created).toISOString(), _pending: true, _error: it.error || "" });
      (it.photos || []).forEach(p => S.photos.push({ id: p.pid, job_id: it.job.id, kind: p.kind, _pending: true, _blob: p.blob }));
    }
    if (it.type === "photo") S.photos.push({ id: it.pid, job_id: it.jobId, kind: it.kind, _pending: true, _blob: it.blob });
  }
  // queued stage changes and payments: show them as if they'd already happened (reversibly)
  S.jobs.forEach(jj => { if (jj._orig) { Object.assign(jj, jj._orig); delete jj._orig; } });
  S.payments = S.payments.filter(p => !p._pending);
  const keep = (jj, keys) => { jj._orig = jj._orig || {}; keys.forEach(k => { if (!(k in jj._orig)) jj._orig[k] = jj[k] ?? null; }); };
  for (const it of queueCache) {
    const jj = S.jobs.find(x => x.id === (it.jobId || it.row?.job_id));
    if (it.type === "update" && jj) { keep(jj, Object.keys(it.row)); Object.assign(jj, it.row); }
    if (it.type === "pay") {
      S.payments.unshift({ ...it.row, created_at: new Date(it.created).toISOString(), _pending: true });
      if (jj) { keep(jj, ["amount_paid", "status", "paid_on"]); jj.amount_paid = Math.round(((+jj.amount_paid || 0) + (+it.row.amount || 0)) * 100) / 100;
        if (+jj.amount > 0 && jj.amount_paid >= +jj.amount && ["done", "invoiced", "paid"].includes(jj.status)) { jj.status = "paid"; jj.paid_on = jj.paid_on || it.row.paid_on || todayISO(); } }
    }
  }
  // same rule as the server: a job touched offline is Paid once the work is done and it's fully paid
  S.jobs.forEach(jj => { if (jj._orig && +jj.amount > 0 && (+jj.amount_paid || 0) >= +jj.amount && ["done", "invoiced"].includes(jj.status)) { keep(jj, ["status", "paid_on"]); jj.status = "paid"; jj.paid_on = jj.paid_on || todayISO(); } });
  S.customers.sort((a, b) => a.name.localeCompare(b.name));
  pendingBar();
}
let uploadPaused = false, uploadProg = null;
// photo upload progress also shows inside the job's Photos box, right where the photos were added
const upProgHtml = () => uploadProg && uploadProg.total ? `${icon("upload")}<span>Uploading ${Math.min(uploadProg.done + 1, uploadProg.total)} of ${plural(uploadProg.total, "photo")}</span><progress max="${uploadProg.total}" value="${uploadProg.done}" aria-label="Photo upload progress"></progress><button class="linkbtn" type="button" data-act="pause-upload">Cancel</button>` : "";
function photoProg() { document.querySelectorAll("[data-upprog]").forEach(el => { const h = upProgHtml(); el.hidden = !h; if (el.innerHTML !== h) el.innerHTML = h; }); }
function pendingBar() {
  photoProg();
  const bar = $("pendbar"); if (!bar) return;
  const n = queueCache.length, bad = queueCache.filter(i => i.error);
  const nb = $("netbar"); const netShow = () => { nb.hidden = navigator.onLine || !nb.innerHTML; };
  if (!n) { bar.hidden = true; netShow(); return; }
  bar.hidden = false; netShow();
  bar.className = "statusline" + (bad.length ? " bad" : "");
  const jobs = new Set(queueCache.map(i => i.jobId || i.job?.id || i.row?.job_id)).size;
  if (bad.length) bar.innerHTML = `${icon("exclam")}<span>${plural(bad.length, "saved change")} couldn't upload: ${esc(bad[0].error)}</span><button class="linkbtn" type="button" data-act="retry-queue">Try Again</button><button class="linkbtn destructive" type="button" data-act="discard-queue">Delete Changes…</button>`;
  else if (uploadProg && uploadProg.total) bar.innerHTML = `${icon("upload")}<span>Uploading ${Math.min(uploadProg.done + 1, uploadProg.total)} of ${plural(uploadProg.total, "photo")}</span><progress max="${uploadProg.total}" value="${uploadProg.done}" aria-label="Photo upload progress"></progress><button class="linkbtn" type="button" data-act="pause-upload">Cancel</button>`;
  else if (uploadPaused) bar.innerHTML = `${icon("clock")}<span>Upload paused. Changes to ${plural(jobs, "job")} are saved on this device.</span><button class="linkbtn" type="button" data-act="resume-upload">Resume Upload</button>`;
  else if (queueCache.some(i => i.held)) bar.innerHTML = `${icon("clock")}<span>Changes to ${plural(jobs, "job")} are saved on this device. Some are waiting on an earlier change to the same job.</span>`;
  // offline with saved changes: one bar that says both, instead of an Offline bar plus a Changes Saved bar
  else if (!navigator.onLine) { nb.hidden = true; bar.innerHTML = `${icon("offline")}<span><b>Offline.</b> Changes to ${plural(jobs, "job")} are saved on this device. They upload when you're back online.</span>`; }
  else bar.innerHTML = `${icon(navigator.onLine ? "upload" : "clock")}<span>Changes to ${plural(jobs, "job")} are saved on this device. ${navigator.onLine ? "Uploading now." : "They upload when you're back online."}</span>`;
}
let flushing = false;
async function flushQueue() {
  if (flushing || !navigator.onLine || !S.account || uploadPaused) return;
  flushing = true; let did = 0; const doneItems = [];
  try {
    const items = (await IDB.all()).filter(i => i.accountId === S.account.id).sort((a, b) => a.created - b.created);
    const nPhotos = items.filter(i => !i.error).reduce((a, i) => a + (i.type === "photo" ? 1 : (i.photos || []).length), 0);
    uploadProg = nPhotos ? { done: 0, total: nPhotos } : null; if (uploadProg) pendingBar();
    const photoDone = () => { if (uploadProg) { uploadProg.done++; pendingBar(); } if (uploadPaused) throw new Error("PAUSED"); };
    const jobOf = i => i.jobId || i.job?.id || i.row?.job_id; const held = new Set();
    for (const it of items) {
      if (uploadPaused) break;
      if (it.type !== "pay" && held.has(jobOf(it))) { if (!it.held) { it.held = true; await IDB.put(it); } continue; }
      if (it.held) { delete it.held; await IDB.put(it); }
      if (it.error) { held.add(jobOf(it)); continue; }
      try {
        if (it.type === "job") {
          if (it.customer) { const { error } = await sb.from("shop_customers").upsert(it.customer, { onConflict: "id", ignoreDuplicates: true }); if (error) throw error; }
          const { error } = await sb.from("shop_jobs").upsert(it.job, { onConflict: "id", ignoreDuplicates: true }); if (error) throw error;
          for (const p of it.photos || []) { await uploadPhoto(it.job.id, p.blob, p.kind, p.pid); photoDone(); }
        } else if (it.type === "photo") { await uploadPhoto(it.jobId, it.blob, it.kind, it.pid); photoDone(); }
        else if (it.type === "update") {
          let q = sb.from("shop_jobs").update(it.row).eq("id", it.jobId); if (it.fromStatus) q = q.eq("status", it.fromStatus);
          const { data, error } = await q.select("id"); if (error) throw error;
          if (it.fromStatus && Array.isArray(data) && !data.length) {
            // an earlier try may have gone through just as it timed out: already at the new stage means it's done
            const { data: cur } = await sb.from("shop_jobs").select("status").eq("id", it.jobId).maybeSingle();
            if (cur && cur.status === it.row.status) { await IDB.del(it.qid); did++; continue; }
          }
          if (it.fromStatus && Array.isArray(data) && !data.length) throw new Error("Someone else changed this job while you were offline, so this change wasn't applied. Open the job to check it.");
        }
        else if (it.type === "pay") { const { error } = await sb.from("shop_payments").upsert(it.row, { onConflict: "id", ignoreDuplicates: true }); if (error) throw error; }
        await IDB.del(it.qid); did++; doneItems.push(it);
      } catch (ex) {
        if (ex && ex.message === "PAUSED") break; // Cancel tapped: everything stays saved on this device
        if (isNetErr(ex)) { if (it.live) { delete it.live; await IDB.put(it).catch(() => {}); } break; } // try again when back online; it becomes an offline catch-up
        it.error = friendly(ex); await IDB.put(it); held.add(jobOf(it)); // real problem: show it, don't loop
      }
    }
  } catch (ex) { /* device storage unavailable */ }
  finally { flushing = false; uploadProg = null; }
  if (did) {
    await reload(); route(true);
    // added just now while online: say what happened ("Photo added."); a new job's own sheet says "Job saved."
    // The "saved change uploaded" wording is only for catching up on changes made offline.
    const live = doneItems.length === did && doneItems.every(i => i.live);
    const photos = doneItems.filter(i => i.type === "photo").length;
    if (live && photos === did) toast(photos === 1 ? "Photo added." : `${photos} photos added.`, null, { ok: true });
    else if (!live) toast(did === 1 && doneItems.length === 1 ? uploadedText(doneItems[0]) : `${did} saved changes uploaded.`, null, { ok: true });
  }
  else { await mergePending(); }
}
// what one change made offline was, once it's uploaded: "Luis's $200.00 payment uploaded."
function uploadedText(it) {
  const j = jobById(it.jobId || it.job?.id || it.row?.job_id);
  const first = j ? (cust(j.customer_id)?.name || "").trim().split(/\s+/)[0] : (it.customer?.name || "").trim().split(/\s+/)[0];
  if (it.type === "pay") return `${first ? first + "'s " : ""}${money(+it.row?.amount || 0)} payment uploaded.`;
  if (it.type === "job") return `New job${first ? " for " + first : ""} uploaded.`;
  if (it.type === "photo") return `Photo for ${j ? jobRef(j) : "the job"} uploaded.`;
  if (it.type === "update" && j && it.row?.status && STAGE_LABEL[it.row.status]) return `Change to ${jobRef(j)} uploaded. It's now ${STAGE_IS[it.row.status]}.`;
  return j ? `Change to ${jobRef(j)} uploaded.` : "Saved change uploaded.";
}
async function uploadPhoto(jobId, blob, kind, pid) {
  const ext = /png/.test(blob.type) ? "png" : /webp/.test(blob.type) ? "webp" : /hei/.test(blob.type) ? "heic" : "jpg";
  const path = `${S.account.id}/${jobId}/${pid}.${ext}`;
  const up = await sb.storage.from("shop-photos").upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: false });
  if (up.error && !/exist|duplicate|409/i.test(up.error.message || String(up.error.statusCode))) throw up.error;
  const { error } = await sb.from("shop_job_photos").upsert({ id: pid, account_id: S.account.id, job_id: jobId, path, kind }, { onConflict: "id", ignoreDuplicates: true });
  if (error) throw error;
}
async function enqueue(item) {
  item.qid = item.qid || uuid(); item.created = Date.now(); item.accountId = S.account.id;
  await IDB.put(item); await mergePending();
}
async function shrinkImage(file) {
  const okType = /^image\//.test(file.type || "") || /\.(heic|heif|jpe?g|png|webp)$/i.test(file.name || "");
  if (!okType) throw new Error("That file isn't a photo. Pick a photo instead.");
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const sc = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const out = await new Promise(r => c.toBlob(r, "image/jpeg", 0.82));
    if (out && out.size > 0) return out;
  } catch (e) { /* browser can't read this format (e.g. HEIC on Windows): upload the original */ }
  if (file.size > 15 * 1024 * 1024) throw new Error("That photo is too big (over 15 MB). Take it again or pick a smaller one.");
  return file;
}
const signed = {};
async function photoSrc(p) {
  if (p._blob) return URL.createObjectURL(p._blob);
  if (signed[p.path] && signed[p.path].exp > Date.now()) return signed[p.path].url;
  if (!navigator.onLine) return "";
  const { data, error } = await sb.storage.from("shop-photos").createSignedUrl(p.path, 3600);
  if (error || !data) return "";
  signed[p.path] = { url: data.signedUrl, exp: Date.now() + 55 * 60e3 };
  return data.signedUrl;
}
async function fillPhotos(root) {
  const imgs = [...(root || document).querySelectorAll("img[data-photo]")];
  await Promise.all(imgs.map(async img => { const p = S.photos.find(x => x.id === img.dataset.photo); if (!p) return; const src = await photoSrc(p); if (src) img.src = src; else img.alt = "Photo shows when you're back online"; }));
}
const jobPhotos = j => (S.photos || []).filter(p => p.job_id === j.id).sort((a, b) => (a.kind === "estimate" ? 0 : 1) - (b.kind === "estimate" ? 0 : 1));
function netState() {
  const off = !navigator.onLine;
  $("netbar").hidden = !off;
  $("netbar").innerHTML = off ? `${icon("offline")}<span><b>Offline.</b> Showing jobs saved ${S.offlineSince ? new Date(S.offlineSince).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }) : "on this device"}. New jobs, photos, payments and stage changes upload when you're back online.</span>` : "";
  pendingBar();
}

// keep fresh when coming back to the tab (someone else may have changed something)
document.addEventListener("visibilitychange", async () => {
  if (document.visibilityState !== "visible") return;
  if (dayChanged()) return;
  if (!S.account || $("appView").hidden) return;
  if (!$("overlay").hidden || document.activeElement?.matches("input,textarea,select")) return;
  await reload(); route(true);
});
let curDay = new Date().toDateString();
function dayChanged() {
  if (new Date().toDateString() === curDay) return false;
  const oldISO = todayISO(); curDay = new Date().toDateString(); K.refreshToday(); const nowISO = todayISO();
  document.querySelectorAll('#modal input[type=date]').forEach(i => { if (i.max === oldISO) i.max = nowISO; if (i.value === oldISO && !modalDirty) i.value = nowISO; });
  if (modalDirty && document.querySelector("#modal input[type=date]")) toast("It's past midnight. Check the date before you save.");
  if (!$("appView").hidden && $("overlay").hidden) route(true);
  return false;
}
setInterval(dayChanged, 60000);
window.addEventListener("offline", () => { netState(); sheetNet(); netSends(); });
window.addEventListener("online", async () => { netState(); sheetNet(); netSends(); if (!S.account) return; toast("Back online. Updating jobs…"); await flushQueue(); await reload(); netState(); route(true); });
setInterval(() => { if (navigator.onLine && queueCache.length && !flushing && !uploadPaused) flushQueue(); }, 30000);
if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
let deferredInstall = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; const b = document.getElementById("installBtn"); if (b) b.hidden = false; });

// ================= routing =================
const LEGAL = `<p class="legal">Shop Portal is private to Dale's Auto Body. Lien letters are drafts for Dale to review and sign. This is not legal advice. Deadlines follow Kansas lien law as of November 2026.<span class="cite">Sources: K.S.A. 58-201 et seq., 8-1101 et seq., 60-1101 et seq. and Division of Vehicles forms.</span></p>`;
const TOP = ["home", "jobs", "money", "customers", "settings"];
const TAB_OF = { home: "home", jobs: "jobs", job: "jobs", money: "money", liens: "money", lien: "money", customers: "customers", customer: "customers", settings: "settings", help: "settings" };
const TITLES = { home: "Today", jobs: "Jobs", job: "Job", money: "Money Owed", customers: "Customers", customer: "Customer", liens: "Lien Cases", lien: "Lien Case", settings: "Settings", help: "Help" };
// large (Bebas) titles only on the five top-level tab screens; pushed screens (Lien Cases, Help) use the standard title
const LARGE = new Set(["home", "jobs", "money", "customers", "settings"]);
const ROUTE_KEY = "dab.route.v1";
let curTab = null, tabState = {}, navStack = [], lastHash = location.hash, restoring = null;
try { tabState = JSON.parse(localStorage.getItem("dab.tabs.v1") || "{}") || {}; } catch (e) { tabState = {}; }
// reopen where you left off: last screen and scroll position
// a screen's address: "#view/id", optionally with "?key=value" (Money's age filter "#money?age=b90", or
// "#jobs?show=in_progress" to scroll to a group). The query is part of the address, so Back and the tab bar keep it.
function parseHash(h = location.hash) {
  const raw = String(h || "").replace(/^#/, ""); const qi = raw.indexOf("?");
  const path = qi < 0 ? raw : raw.slice(0, qi); const [view, id] = (path || "home").split("/");
  return { view: view || "home", id, q: new URLSearchParams(qi < 0 ? "" : raw.slice(qi + 1)) };
}
// what a tab remembers: the address without a one-time "show" (scroll-to) hint
const tabMemo = h => { const { q } = parseHash(h); if (!q.has("show")) return h; q.delete("show"); const base = h.split("?")[0]; const rest = q.toString(); return rest ? base + "?" + rest : base; };
function restoreRoute() {
  if (location.hash && location.hash !== "#") return;
  try { const r = JSON.parse(localStorage.getItem(ROUTE_KEY) || "null"); if (r && r.hash && r.hash.length > 1 && !/access_token|type=recovery/.test(r.hash)) { history.replaceState(null, "", r.hash); lastHash = r.hash; restoring = r; } } catch (e) { /* storage blocked */ }
}
let scrollSaveT;
window.addEventListener("scroll", () => {
  const nb = $("navbar"); if (nb) { nb.classList.toggle("scrolled", window.scrollY > 40); nb.classList.toggle("under", window.scrollY > 0); }
  clearTimeout(scrollSaveT); scrollSaveT = setTimeout(() => { if ($("appView").hidden) return; try { localStorage.setItem(ROUTE_KEY, JSON.stringify({ hash: location.hash || "#home", y: Math.round(window.scrollY) })); } catch (e) { /* storage blocked */ } }, 300);
}, { passive: true });
window.addEventListener("hashchange", () => {
  if (!$("confirmOverlay").hidden) confirmDone(null);
  if (!$("actionOverlay").hidden) actionDone(null);
  if (!$("overlay").hidden) {
    if (modalDirty) { // Back with unsaved typing: stay put and ask first
      const want = location.hash; history.replaceState(null, "", lastHash || "#home");
      closeModal().then(() => { if ($("overlay").hidden) location.hash = want; });
      return;
    }
    closeModal(true);
  }
  const h = location.hash || "#home";
  if (navStack.length > 1 && navStack[navStack.length - 2] === h) navStack.pop(); else navStack.push(h);
  if (navStack.length > 50) navStack = navStack.slice(-50);
  lastHash = location.hash; route(false, true);
});
function parentOf(view) {
  if (view === "job" || view === "customer") return curTab && curTab !== TAB_OF[view] ? curTab : TAB_OF[view] === "jobs" ? "jobs" : "customers";
  return { lien: "liens", liens: "money", help: "settings" }[view] || "home";
}
function goBack() {
  const { view } = parseHash();
  if (navStack.length > 1) { history.back(); return; }
  go(parentOf(view));
}
function navBar(view, id) {
  const top = TOP.includes(view);
  $("navTitle").textContent = TITLES[view] || "Today";
  $("navbar").classList.toggle("hastitle-large", LARGE.has(view));
  $("navbar").classList.toggle("istop", top);
  $("navbar").classList.toggle("scrolled", window.scrollY > 40); $("navbar").classList.toggle("under", window.scrollY > 0);
  $("navLead").innerHTML = top ? "" : `<button class="iconbtn backbtn" type="button" data-act="back" aria-label="Back">${icon("back")}</button>`;
  let trail = "";
  // one search control per screen: Jobs and Customers already show the search field under the title
  const hasField = (view === "jobs" && S.jobs.length) || (view === "customers" && S.customers.length);
  if (top && !hasField) trail = `<button class="iconbtn only-compact" type="button" data-act="search" aria-label="Search">${icon("search")}</button>`;
  if (view === "job" && jobById(id) && !jobById(id)._pending) trail = `<button class="btn plain" type="button" data-act="edit-job" data-id="${esc(id)}">Edit</button>`;
  if (view === "customer" && cust(id)) trail = `<button class="btn plain" type="button" data-act="edit-customer" data-id="${esc(id)}">Edit</button>`;
  $("navTrail").innerHTML = trail;
}
function route(keepScroll, fromNav) {
  if ($("appView").hidden) return;
  if (/type=recovery|access_token/.test(location.hash)) return;
  const { view, id, q } = parseHash();
  if (TOP.includes(view)) curTab = view; else if (!curTab || !fromNav) curTab = curTab || TAB_OF[view] || "home";
  if (!navStack.length) navStack.push(location.hash || "#home");
  tabState[curTab] = tabMemo(location.hash || "#" + curTab);
  try { localStorage.setItem("dab.tabs.v1", JSON.stringify(tabState)); localStorage.setItem(ROUTE_KEY, JSON.stringify({ hash: location.hash || "#home", y: keepScroll ? Math.round(window.scrollY) : 0 })); } catch (e) { /* storage blocked */ }
  document.querySelectorAll("[data-nav]").forEach(a => { if (a.dataset.nav === curTab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  const views = { home: renderHome, jobs: renderJobs, job: () => renderJob(id), money: renderMoney, customers: renderCustomers, customer: () => renderCustomer(id), liens: renderLiens, lien: () => renderLien(id), settings: renderSettings, help: renderHelp };
  if (view !== "lien") currentLien = null;
  navBar(views[view] ? view : "home", id);
  $("main").dataset.view = views[view] ? view : "home"; $("navbar").dataset.view = $("main").dataset.view;
  { const tb = $("toast"); if ($("main").contains(tb)) document.body.appendChild(tb); } // the redraw would remove an inline bar
  (views[view] || renderHome)();
  fitAllKv($("main")); netSends();
  retoast();
  badges();
  document.title = `${TITLES[view] || "Today"} · Shop Portal`;
  if (restoring) { const y = restoring.y || 0; restoring = null; requestAnimationFrame(() => window.scrollTo(0, y)); return; }
  // "show": a row on Today named a group on this screen, so open the screen at that group
  const show = !keepScroll && q.get("show"); const target = show && { in_progress: "lane-in_progress", unbilled: "unbH" }[show] && $({ in_progress: "lane-in_progress", unbilled: "unbH" }[show]);
  if (target) { window.scrollTo(0, 0); target.tabIndex = -1; const sec = target.closest("section") || target; requestAnimationFrame(() => { sec.scrollIntoView({ block: "start", behavior: "auto" }); target.focus({ preventScroll: true }); }); return; }
  if (!keepScroll) { window.scrollTo(0, 0); retoast(); if (fromNav) $("main").focus({ preventScroll: true }); }
  settleFocus();
}
const go = h => { if (location.hash === "#" + h) route(); else location.hash = h; };
// tab bar: each tab remembers where you were; tapping the current tab goes back to its first screen
document.addEventListener("click", e => {
  const a = e.target.closest("a[data-nav]"); if (!a || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  const k = a.dataset.nav;
  if (k === curTab) { go(k); return; }
  curTab = k; const want = (tabState[k] || "#" + k).slice(1);
  go(want);
});

// ================= search (one search for everything) =================
const RECENT_KEY = "dab.recent.v1";
const recentGet = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]") || []; } catch (e) { return []; } };
const recentAdd = q => { q = q.trim(); if (q.length < 2) return; try { localStorage.setItem(RECENT_KEY, JSON.stringify([q, ...recentGet().filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 6))); } catch (e) { /* storage blocked */ } };
let searchHits = [], searchOn = 0, searchKbd = false;
function searchResults(q, from) {
  q = q.trim().toLowerCase();
  // opened from Customers: before you type, it lists customers (A to Z), not open jobs
  if (q.length < 2 && from === "customers" && S.customers.length) {
    const cs = [...S.customers].sort((a, b) => (a.name || "").localeCompare(b.name || "")).slice(0, 8);
    return { title: "Customers", hits: cs.map(c => ({ kind: "Customer", label: c.name, sub: c.phone || c.email || "", href: "customer/" + c.id })) };
  }
  if (q.length < 2) {
    const recent = S.jobs.filter(j => j.status !== "paid").slice(0, 6);
    return { title: recent.length ? "Open Jobs" : "", hits: recent.map(j => ({ kind: "Job", label: jobName(j), sub: [STAGE_LABEL[j.status], workText(j)].filter(Boolean).join(" · "), href: "job/" + j.id })) };
  }
  const digits = q.replace(/\D/g, ""); const hits = [];
  S.customers.forEach(c => {
    if (c.name.toLowerCase().includes(q) || (digits.length >= 3 && (c.phone || "").replace(/\D/g, "").includes(digits)) || (c.email || "").toLowerCase().includes(q))
      hits.push({ kind: "Customer", label: c.name, sub: c.phone || c.email || "", href: "customer/" + c.id });
  });
  S.jobs.forEach(j => {
    const v = j.vehicle || {}; const hay = [v.vin, v.plate, v.make, v.model, v.year, j.title, j.property?.address, j.insurance?.claim, j.insurance?.insurer].filter(Boolean).join(" ").toLowerCase();
    if (hay.includes(q)) hits.push({ kind: "Job", label: jobName(j), sub: [STAGE_LABEL[j.status], workText(j), v.vin, v.plate].filter(Boolean).join(" · "), href: "job/" + j.id });
  });
  S.liens.forEach(l => { if (lienLabel(l).toLowerCase().includes(q)) hits.push({ kind: "Lien Case", label: lienLabel(l), sub: l.status === "open" ? "Open" : "Closed", href: "lien/" + l.id }); });
  return { title: "Results", hits: hits.slice(0, 12) };
}
function openSearch() {
  searchKbd = false; const from = ["customers", "customer"].includes(parseHash().view) ? "customers" : "";
  openModal(`<h2>Search</h2>
    <div class="field"><label class="sr" for="sq">Search jobs, customers, cars and plates</label><div class="clearable searchbox">${icon("search", "icon sglyph")}<input id="sq" type="search" enterkeyhint="search" placeholder="Name, car, plate or VIN" autocomplete="off" autofocus data-nodirty role="combobox" aria-expanded="true" aria-controls="sqList" aria-autocomplete="list"><button class="clearx" type="button" id="sqClear" aria-label="Clear search text" hidden>${icon("xcircle")}</button></div></div>
    <div id="sqRecent"></div>
    <div id="sqList" class="srows" role="listbox" aria-label="Results"></div>`);
  const drawRecent = () => {
    const r = recentGet(); const q = val("sq");
    $("sqRecent").innerHTML = !q && r.length ? `<div class="srtitle"><span>Recent Searches</span><button class="linkbtn" type="button" id="sqClearRecent">Clear</button></div><div class="list">${r.map(x => `<button class="row" type="button" data-recent="${esc(x)}"><span class="lead">${icon("clock")}<span class="t" style="font-weight:500">${esc(x)}</span></span></button>`).join("")}</div>` : "";
    const cr = $("sqClearRecent"); if (cr) cr.onclick = () => { try { localStorage.removeItem(RECENT_KEY); } catch (e) { /* blocked */ } drawRecent(); $("sq").focus(); };
    $("sqRecent").querySelectorAll("[data-recent]").forEach(b => b.onclick = () => { $("sq").value = b.dataset.recent; draw(); $("sq").focus(); });
  };
  const draw = () => {
    const q = val("sq"); const r = searchResults(q, from); searchHits = r.hits; searchOn = 0;
    // the first result is marked as the Enter target only with a real keyboard (never on a touch screen's first look)
    const mark = !!q && (searchKbd || !coarse);
    $("sqClear").hidden = !$("sq").value;
    $("sqList").innerHTML = (r.title && searchHits.length ? `<div class="srtitle" role="presentation">${esc(r.title)}</div>` : "") + (searchHits.length
      ? `<div class="list">${searchHits.map((h, i) => `<a href="#${h.href}" class="srow ${i === 0 && mark ? "on" : ""}" role="option" id="sqo${i}" aria-selected="${i === 0 && mark}" data-act="close" data-q="1"><span style="min-width:0"><span class="k">${esc(h.kind)}</span><span style="display:block;font-weight:600">${esc(h.label)}</span>${h.sub ? `<span class="s">${esc(h.sub)}</span>` : ""}</span>${chev()}</a>`).join("")}</div>`
      : q.trim().length >= 2 ? `<div class="empty">No results for “${esc(q)}”. Try part of a name, the last 4 digits of a phone number, or the VIN.</div>` : "");
    $("sq").setAttribute("aria-activedescendant", searchHits.length && mark ? "sqo0" : "");
    drawRecent();
  };
  $("sq").addEventListener("input", draw);
  $("sqClear").addEventListener("click", () => { $("sq").value = ""; draw(); $("sq").focus(); });
  $("sqList").addEventListener("click", e => { if (e.target.closest("[data-q]")) recentAdd(val("sq")); }, true);
  $("sq").addEventListener("keydown", e => {
    if (e.key === "Enter" && searchHits[searchOn]) { e.preventDefault(); recentAdd(val("sq")); const h = searchHits[searchOn].href; closeModal(true).then(() => go(h)); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); searchKbd = true; if (!searchHits.length) return;
      searchOn = (searchOn + (e.key === "ArrowDown" ? 1 : -1) + searchHits.length) % searchHits.length;
      $("sqList").querySelectorAll(".srow").forEach((a, i) => { a.classList.toggle("on", i === searchOn); a.setAttribute("aria-selected", i === searchOn); });
      $("sq").setAttribute("aria-activedescendant", "sqo" + searchOn);
    }
  });
  draw();
  $("sq").focus({ preventScroll: true }); // during the tap, so the iPhone keyboard opens right away
}

// ================= TODAY: to-do list =================
const dollars = n => "$" + Math.round(+n || 0).toLocaleString("en-US");
function buildTasks() {
  const T = [];
  S.liens.filter(l => l.status === "open").forEach(l => {
    const c = lienData(l); const n = guidedNext(c); if (!n) return;
    const st = n.date ? K.status(c, n) : null; const days = n.date ? K.daysFrom(n.date) : null;
    T.push({ href: "lien/" + l.id, rank: days == null ? 50 : days < 0 ? 0 : days <= 7 ? 5 : 40, cls: days != null && days < 0 ? "urgent" : days != null && days <= 7 ? "soon" : "",
      t: `Lien case: ${n.title}`, s: `${lienLabel(l)}${n.date ? ` · due ${K.fmt(n.date)}` : ""}`, chip: st,
      // its button is the case's own next step, with the same label as the lien case screen's Next Step button: it
      // opens the case and runs that step there (a long label wraps evenly onto two lines on a narrow phone)
      acts: [{ label: lienActLabel(c, n.key), act: "lien-step", id: l.id, step: n.key, pick: lienNeedsSale(c, n.key) ? "sale" : "" }] });
  });
  S.jobs.forEach(j => {
    if (j._pending) return;
    const c = cust(j.customer_id); const who = c?.name || "No customer";
    // an invoice that was made but not sent yet stays a to-do until it goes out (like an estimate)
    if (invUnsent(j)) { const first = c?.name ? c.name.split(" ")[0] : ""; const a = ageDays(j) ?? 0; const st = sendState(j);
      T.push({ href: "job/" + j.id, rank: 12, cls: "", icon: "share", t: first ? `Send ${first}'s invoice` : "Send the invoice", s: `${vehicleText(j)} · ${money(balance(j))} · ${st.k === "made" ? "Link made, not opened yet. Send it if you haven't." : `invoiced ${a === 0 ? "today" : plural(a, "day") + " ago"}, not sent yet`}`,
        acts: [{ label: "Send Invoice…", act: "cust-link", id: j.id, busy: "Opening…" }, { label: "Add Payment…", act: "pay", id: j.id }] }); }
    else if (owes(j)) {
      const a = ageDays(j) ?? 0, lien = openLien(j.id), rem = daysSince(j.last_reminded_on);
      const remTxt = rem != null ? ` · last reminder ${rem === 0 ? "today" : plural(rem, "day") + " ago"}` : " · no reminder sent yet";
      // reminded in the last 7 days: the card stays (so you can see it went out) as a status, below the to-dos and not
      // counted in "things need you"; its button is the next thing you could do (Start Lien Case at 30+ days)
      if (a >= 14 && !lien && rem != null && rem >= 0 && rem < 7) T.push({ href: "job/" + j.id, rank: 90, status: true, cls: "", icon: "checkcircle", t: `${who} owes ${money(balance(j)).replace(/\s/g, " ")}`, s: `${vehicleText(j)} · ${plural(a, "day")} since the invoice`,
        chip: { cls: "done", txt: rem === 0 ? "Reminded today" : `Reminded ${plural(rem, "day")} ago` },
        acts: a >= 30 ? [{ label: "Start Lien Case…", act: "start-lien", id: j.id }, { label: "Add Payment…", act: "pay", id: j.id }] : [{ label: "Add Payment…", act: "pay", id: j.id }] });
      else if (a >= 30 && !lien) T.push({ href: "job/" + j.id, rank: 10, cls: "urgent", t: `${who} owes ${money(balance(j)).replace(/\s/g, " ")}`, s: `${vehicleText(j)} · ${plural(a, "day")} since the invoice${remTxt}`,
        acts: [{ label: "Send Reminder…", act: "remind", id: j.id }, { label: "Start Lien Case…", act: "start-lien", id: j.id }] });
      else if (a >= 14 && !lien && (rem == null || rem >= 7)) T.push({ href: "job/" + j.id, rank: 20, cls: "soon", t: `Remind ${who} about ${money(balance(j))}`, s: `${vehicleText(j)} · ${plural(a, "day")} unpaid${remTxt}`,
        acts: [{ label: "Send Reminder…", act: "remind", id: j.id }, { label: "Add Payment…", act: "pay", id: j.id }] });
    }
    if (j.status === "estimate" && j.approved_at) T.push({ href: "job/" + j.id, rank: 8, cls: "good", t: `${who} approved the estimate`, s: `${vehicleText(j)}${+j.amount ? " · " + money(j.amount) : ""} · approved ${K.fmt(new Date(j.approved_at))}. Call them to bring it in.`,
      acts: [...(c?.phone ? [{ label: `Call ${c.name.split(" ")[0]}`, tel: c.phone }] : []), { label: "Car's Here: Start Work", act: "stage-start", id: j.id }] });
    if (j.status === "done") T.push({ href: "job/" + j.id, rank: 15, cls: "", icon: "doc", t: `Invoice ${who}`, s: `${vehicleText(j)} · work done ${j.completed_on ? K.fmt(K.D(j.completed_on)) : ""}${+j.amount ? ` · ${money(j.amount)}` : " · no price entered yet"}`,
      acts: [{ label: "Create Invoice…", act: "stage-invoice", id: j.id }, { label: "Open Job", href: "job/" + j.id }] });
    // an estimate nobody has sent yet is a to-do from day one; once it has gone out, follow up 14 days after sending it
    if (j.status === "estimate" && !j.approved_at) {
      const st = sendState(j); const first = c?.name ? c.name.split(" ")[0] : "";
      const age = daysSince(j.created_at?.slice(0, 10)) ?? 0;
      // a link that was made but not (as far as this device knows) sent stays a to-do, and says so honestly
      if (st.k === "none" || st.k === "made") T.push({ href: "job/" + j.id, rank: 30, cls: "", icon: "share", t: first ? `Send ${first}'s estimate` : "Send the estimate", s: `${vehicleText(j)}${+j.amount ? " · " + money(j.amount) : " · no price yet"} · ${st.k === "made" ? "Link made, not opened yet. Send it if you haven't." : `${age === 0 ? "made today" : `made ${plural(age, "day")} ago`}, not sent yet`}`,
        acts: [{ label: "Send Estimate…", act: "cust-link", id: j.id, busy: "Opening…" }, { label: "Open Job", href: "job/" + j.id }] });
      else { const sent = daysSince(localISO(st.k === "sent" ? st.at : st.link.created_at)) ?? 0;
        if (sent >= 14) T.push({ href: "job/" + j.id, rank: 60, cls: "", t: `Follow up on ${who}'s estimate`, s: `${vehicleText(j)} · sent ${plural(sent, "day")} ago${st.k === "opened" ? ", opened" : ", not opened yet"}`,
          acts: [...(c?.phone ? [{ label: `Call ${first}`, tel: c.phone }] : []), { label: "Open Job", href: "job/" + j.id }] }); }
    }
  });
  return T.sort((a, b) => a.rank - b.rank);
}
// one meaning per colour: red = overdue, amber = due soon, green with a check = good news (approved).
// Plain to-dos are neutral: no coloured bar, a grey document or clock icon.
const TASK_ICON = { urgent: "exclam", soon: "clock", good: "checkcircle", "": "clock" };
function taskHtml(t) {
  const btn = a => a.href ? `<a class="btn sm" href="#${a.href}">${esc(a.label)}</a>` : a.tel ? `<a class="btn sm ${a.primary ? "tinted" : ""}" href="tel:${esc(a.tel.replace(/[^\d+]/g, ""))}">${icon("phone")}${esc(a.label)}</a>` : `<button class="btn sm" type="button" data-act="${a.act}" data-id="${a.id}" ${a.step ? `data-step="${esc(a.step)}"` : ""} ${a.pick ? `data-pick="${esc(a.pick)}"` : ""} ${a.busy ? `data-busy="${esc(a.busy)}"` : ""}>${esc(a.label)}</button>`;
  // every card opens the same way: its title row is the link (job or lien case), with a chevron, and the whole card is
  // its tap area; the action buttons sit above that area. "Open Job" buttons are folded into the title row.
  const acts = t.acts.filter(a => !(a.href && a.href === t.href));
  return `<div class="task ${t.cls} ${t.href ? "linked" : ""}">${t.href ? `<a class="t tlink" href="#${t.href}">` : `<div class="t">`}${icon(t.icon || TASK_ICON[t.cls] || "clock")}<span class="tt">${esc(t.t)}</span>${t.href ? `${chev()}</a>` : `</div>`}<div class="s">${esc(t.s)}${t.chip ? ` <span class="chip ${t.chip.cls}">${esc(t.chip.txt)}</span>` : ""}</div>
    ${acts.length ? `<div class="acts">${acts.map(btn).join("")}</div>` : ""}</div>`;
}
let showAllTasks = false;
let tipOff = false; try { tipOff = !!localStorage.getItem("dab.tipoff"); } catch (e) { /* private mode */ }
const DRAFT_KEY = "dab.draft.newjob.v1";
const draftGet = () => { try { const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); return d && d.accountId === S.account?.id ? d : null; } catch (e) { return null; } };
const draftClear = () => { try { localStorage.removeItem(DRAFT_KEY); } catch (e) { /* blocked */ } };
function renderHome() {
  const T = buildTasks(); const need = T.filter(t => !t.status).length; // a status card (reminded this week) isn't a to-do
  const inShop = S.jobs.filter(j => j.status === "in_progress").length;
  const owed = S.jobs.filter(owes); const owedTotal = owed.reduce((a, j) => a + balance(j), 0);
  const unb = S.jobs.filter(unbilled);
  const late = owed.filter(overdue); // 30+ days: the same count as the red number on the Money tab
  const big = document.documentElement.classList.contains("big");
  const draft = draftGet();
  const summary = [need ? plural(need, "thing") + (need === 1 ? " needs" : " need") + " you" : "Nothing needs you", plural(inShop, "car") + " in the shop"].join(" · ");
  $("main").innerHTML = `
    <div class="pagehead"><h1 class="large">Today</h1><p class="lede">${[K.longFmt ? K.longFmt(K.TODAY) : K.fmt(K.TODAY), ...summary.split(" · ")].map(x => `<span class="nowrap">${esc(x)}</span>`).join(" · ")}</p></div>
    ${S.jobs.length ? `<div class="quick">
      <button class="btn primary big" type="button" data-act="new-job">${icon("plus")}Add Job</button>
      ${payable().length ? `<button class="btn big" type="button" data-act="pay-pick">${icon("money")}Add Payment…</button>` : ""}
    </div>` : ""}
    ${draft ? `<div class="list"><button class="row" type="button" data-act="new-job"><span class="lead">${icon("pencil")}<span><span class="t">Unsaved new job</span><span class="s" style="display:block">${esc([draft.f?.ajName, draftCar(draft.f)].filter(Boolean).join(" · ") || "Started " + new Date(draft.at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }))}</span></span></span>${chev("Continue")}</button></div>` : ""}
    <div class="today">
      <section class="group" aria-labelledby="todoH"><h2 class="ghead" id="todoH">Needs You ${need ? `<span class="count">${need}</span>` : ""}</h2>
        <div class="todo">${T.length ? T.slice(0, showAllTasks ? T.length : 10).map(taskHtml).join("") : !S.jobs.length ? `<div class="allclear"><div class="ok"><span class="okbig neutral">${icon("car")}</span><span>No jobs yet.</span></div><div class="hint">When a car comes in, add it as a job. Anything you need to do appears here.</div><button class="btn primary big" type="button" data-act="new-job">${icon("plus")}Add Job</button></div>` : `<div class="allclear"><div class="ok"><span class="okbig">${icon("check")}</span><span>Nothing to do right now.</span></div><div class="hint">Nothing needs you right now.</div></div>`}</div>
        ${T.length > 10 ? `<div><button class="btn" type="button" data-act="all-tasks">${showAllTasks ? "Show Top 10" : `Show All ${T.length}`}</button></div>` : ""}</section>
      <div style="display:grid;gap:24px;align-content:start;min-width:0">
        <section class="group" aria-labelledby="glanceH"><h2 class="ghead" id="glanceH">At a Glance</h2>
          <div class="list glance">
            <a class="row" href="#jobs?show=in_progress"><span class="lead">${icon("car")}<span class="t">In the Shop</span></span>${chev(`<span class="v strong">${inShop}</span>`)}</a>
            <a class="row" href="#money"><span class="lead">${icon("money")}<span class="t">Owed to You</span></span>${chev(`<span class="v strong num">${money(owedTotal)}</span>`)}</a>
            <a class="row" href="#money?show=unbilled"><span class="lead">${icon("doc")}<span class="t">Not Invoiced Yet</span></span>${chev(`<span class="v strong">${unb.length}</span>`)}</a>
            <a class="row" href="#money?age=late"><span class="lead">${icon(late.length ? "exclam" : "clock")}<span class="t">Overdue (30+\u00a0Days)</span></span>${chev(`<span class="v strong" ${late.length ? 'style="color:var(--red)"' : ""}>${late.length}</span>`)}</a>
          </div></section>
        ${!big && !tipOff && !sysTextLarge() ? `<div class="tip"><div><div class="t">Text hard to read?</div><div class="hint">Larger Text makes the words and buttons on each screen bigger. It's also in Settings.</div></div><button class="iconbtn" type="button" data-act="tip-off" aria-label="Dismiss tip">${icon("close")}</button><div class="acts"><button class="btn sm" type="button" data-act="big-text">Turn On Larger Text</button></div></div>` : ""}
      </div>
    </div>`;
}

// ================= JOBS =================
const JOB_GROUPS = [
  { key: "estimate", title: "Estimates", hint: "Prices you've worked up. Work hasn't started.", f: j => j.status === "estimate" },
  { key: "in_progress", title: "In Shop", hint: "Being worked on now.", f: j => j.status === "in_progress" },
  { key: "done", title: "Work Done", hint: "Ready to invoice.", f: j => j.status === "done" },
  { key: "invoiced", title: "Invoiced", hint: "Waiting on payment.", f: j => j.status === "invoiced" }
];
// an estimate's row: not sent yet → Send Estimate…; approved → Car's Here: Start Work; sent and waiting → nothing
// extra (the row opens the job). Start Work has one name everywhere: Car's Here: Start Work.
const estState = j => { if (j.approved_at) return "approved"; const k = sendState(j).k; return k === "none" ? "unsent" : k === "made" ? "made" : "sent"; };
const EST_CHIP = { unsent: `<span class="chip wait">Not sent</span>`, made: `<span class="chip wait">Link made, not opened yet</span>`, sent: () => `<span class="chip up">${icon("clock")}Sent · waiting</span>`, approved: () => `<span class="chip done">${icon("check")}Approved</span>` };
const estChip = j => { const k = estState(j); return typeof EST_CHIP[k] === "string" ? EST_CHIP[k] : EST_CHIP[k](); };
const SEND_EST = { label: "Send Estimate…", act: "cust-link", busy: "Opening…" };
const ROW_EST_ACTION = { unsent: SEND_EST, made: SEND_EST, approved: { label: "Car's Here: Start Work", act: "stage-start" }, sent: null };
const SEND_INV = { label: "Send Invoice…", act: "cust-link", busy: "Opening…" };
const CARD_ACTION = {
  in_progress: { label: "Mark Work Done…", act: "stage-done" },
  done: { label: "Create Invoice…", act: "stage-invoice" },
  invoiced: { label: "Add Payment…", act: "pay" }
};
function jobCard(j, byCar) {
  const c = cust(j.customer_id); const ph = jobPhotos(j)[0]; const a = j.status === "estimate" ? ROW_EST_ACTION[estState(j)] : invUnsent(j) ? SEND_INV : CARD_ACTION[j.status];
  const work = workText(j);
  const amt = +j.amount ? `<span class="num">${j.status === "invoiced" ? money(balance(j)) + " owed" : money(j.amount)}</span>` : "";
  return `<div class="jrow" data-href="job/${j.id}">
    <div class="jthumb">${ph ? `<img data-photo="${ph.id}" alt="">` : icon("car")}</div>
    <div class="jmain" style="min-width:0"><a class="jname" href="#job/${j.id}">${esc(byCar ? vehicleText(j) : c?.name || "No customer")}</a><div class="jcar">${esc(byCar ? work || STAGE_LABEL[j.status] : vehicleText(j))}</div>${!byCar && work ? `<div class="jwork">${esc(work)}</div>` : ""}
      <div class="jmeta">${amt}${j._pending ? `<span class="chip ${j._error ? "over" : "soon"}">${j._error ? icon("exclam") + "Couldn't upload" : icon("clock") + "Waiting to upload"}</span>` : j.status === "estimate" ? estChip(j) : j.status === "invoiced" || j.status === "paid" ? stageChip(j) : ""}</div></div>
    ${chev()}
    ${a && !j._pending ? `<button class="btn sm jgo" type="button" data-act="${a.act}" data-id="${j.id}"${a.busy ? ` data-busy="${a.busy}"` : ""}>${a.label}</button>` : ""}
  </div>`;
}
function jobRows(list, empty, byCar) {
  if (!list.length) return empty ? `<div class="empty">${empty}</div>` : "";
  return `<div class="list">${list.map(j => jobCard(j, byCar)).join("")}</div>`;
}
function renderJobs() {
  const paid = S.jobs.filter(j => j.status === "paid");
  const wo = S.jobs.filter(writtenOff);
  const active = S.jobs.filter(j => j.status !== "paid" && !writtenOff(j));
  $("main").innerHTML = `
    <div class="pagehead"><h1 class="large">Jobs</h1>${S.jobs.length ? searchField() : ""}<p class="lede">${plural(active.length, "open job")}${paid.length ? ` · ${paid.length} paid` : ""}</p></div>
    <div class="quick"><button class="btn primary big addjob" type="button" data-act="new-job">${icon("plus")}Add Job</button></div>
    ${!S.jobs.length ? `<div class="allclear"><div class="ok"><span class="okbig neutral">${icon("car")}</span><span>No jobs yet.</span></div><div class="hint">Tap Add Job when a car comes in.</div></div>` : `
    <div class="board cols4">${JOB_GROUPS.map(g => { const list = active.filter(g.f);
      return `<section class="group lane" aria-labelledby="lane-${g.key}"><h2 class="ghead" id="lane-${g.key}">${esc(g.title)} <span class="count">${list.length}</span></h2><p class="gfoot">${esc(g.hint)}</p>
        ${list.length ? jobRows(list) : `<div class="list"><div class="empty">None right now.</div></div>`}</section>`; }).join("")}</div>`}
    ${wo.length ? `<details class="panel"><summary>Written Off · ${wo.length}</summary><div class="inner"><p class="hint" style="margin:0 0 10px">Invoices you stopped collecting (lien case closed without payment). To try again, open the job, open its lien case, then tap Reopen Case.</p>${jobRows(wo)}</div></details>` : ""}
    ${paid.length ? `<details class="panel"><summary>Paid Jobs · ${paid.length}</summary><div class="inner">${jobRows(paid.slice(0, 100))}${paid.length > 100 ? `<p class="hint" style="margin:10px 0 0">Showing the newest 100. Use Search to find older ones.</p>` : ""}</div></details>` : ""}`;
  fillPhotos($("main"));
}

// what happened to the customer link, from data that already exists (link created_at and viewed_at)
const activeLink = j => S.links.find(l => l.job_id === j.id && l.active);
// Making the link (opening Send Estimate, or Preview) is not sending it. It counts as sent only once Text, Email or
// Copy Message was tapped for that job on this device (kept here, per job and per document), or once the customer
// opened the link. A link made with no such sign (on another device, or a sheet closed without sending) says so.
const SENT_KEY = "dab.sent.v1";
let sentMarks = {}; try { sentMarks = JSON.parse(localStorage.getItem(SENT_KEY) || "{}") || {}; } catch (e) { sentMarks = {}; }
const sentDoc = j => j.status === "estimate" ? "estimate" : "invoice";
function markSent(j, on = true) {
  const k = sentDoc(j); const m = { ...(sentMarks[j.id] || {}) };
  if (on) m[k] = new Date().toISOString(); else delete m[k];
  if (Object.keys(m).length) sentMarks[j.id] = m; else delete sentMarks[j.id];
  try { localStorage.setItem(SENT_KEY, JSON.stringify(sentMarks)); } catch (e) { /* storage blocked: it stays marked until the app reloads */ }
}
// "none": no link; "made": a link, but no sign it went out; "sent": sent from this device; "opened": the customer opened it
function sendState(j) {
  const l = activeLink(j); const k = sentDoc(j); const mark = sentMarks[j.id]?.[k];
  // an invoice counts as opened only if the link was opened after the invoice date (before that it was the estimate)
  if (l && l.viewed_at && (k === "estimate" || !j.invoiced_on || (localISO(l.viewed_at) || "") >= j.invoiced_on)) return { k: "opened", at: l.viewed_at, link: l };
  if (mark && (l || k === "invoice")) return { k: "sent", at: mark, link: l };
  // links made before this version first ran here predate send tracking: assume they went out
  if (l && !mark && sinceDay && (localISO(l.created_at) || "") < sinceDay) return { k: "sent", at: l.created_at, link: l };
  if (l) return { k: "made", at: l.created_at, link: l };
  return { k: "none" };
}
const wasSent = j => ["sent", "opened"].includes(sendState(j).k);
// an invoice that was created but (as far as anything shows) never went out: no Text, Email or Copy tapped for it
// (or Already Given to Them, Print, Email when it was created), and the customer hasn't opened the link since the
// invoice date. A payment, a logged reminder or a lien case all mean they have it, so those count as sent too.
// Invoices made before this version first ran on this phone predate send tracking, so they count as already sent
// (otherwise every older open invoice would suddenly ask to be sent again).
const SINCE_KEY = "dab.since.v1";
let sinceDay = ""; try { sinceDay = localStorage.getItem(SINCE_KEY) || ""; if (!sinceDay) { sinceDay = todayISO(); localStorage.setItem(SINCE_KEY, sinceDay); } } catch (e) { sinceDay = todayISO(); }
const invUnsent = j => owes(j) && (j.invoiced_on || todayISO()) >= sinceDay && !wasSent(j) && !(+j.amount_paid > 0) && !j.last_reminded_on && !S.liens.some(l => l.job_id === j.id);
const shortDay = x => { const d = new Date(x); if (Number.isNaN(+d)) return ""; return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(d.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) }); };
function linkStatus(j) {
  const st = sendState(j); if (!st.link) return null;
  if (st.k === "opened") return { seen: true, text: `Opened by customer ${shortDay(st.at)}` };
  if (st.k === "sent") return { seen: false, text: `Sent ${shortDay(st.at)} · Not opened yet` };
  return { seen: false, text: "Link made, not opened yet. Send it if you haven't." };
}
const linkStatusHtml = j => { const ls = linkStatus(j); return ls ? `<div class="linkstat ${ls.seen ? "seen" : ""}">${icon(ls.seen ? "checkcircle" : "link")}<span>${esc(ls.text)}</span></div>` : ""; };
function nextJobAction(j) {
  // until it has really gone out (see sendState), the step is sending it; after that, they're the ones who act
  if (j.status === "estimate" && !j.approved_at) { const sent = wasSent(j); return { title: sent ? "Waiting on the customer" : "Send the estimate", label: sent ? "Send Estimate Again…" : "Send Estimate…", act: "cust-link", busy: "Opening…", second: { label: "Car's Here: Start Work", act: "stage-start" }, help: sent ? "They can approve it from the link. When the car is here and you're starting on it, tap Car's Here: Start Work." : "Send the estimate so they can approve it. When the car is here and you're starting on it, tap Car's Here: Start Work." }; }
  // approved: same advice as Today. Call them to bring it in, then Start Work once the car is here
  if (j.status === "estimate") { const c = cust(j.customer_id); return c?.phone
    ? { title: "Call them to bring it in", label: `Call ${c.name.split(" ")[0]}`, tel: c.phone, second: { label: "Car's Here: Start Work", act: "stage-start" }, help: "When the car is here, tap Car's Here: Start Work." }
    : { title: "Set a day to bring it in", label: "Car's Here: Start Work", act: "stage-start", help: "There's no phone number saved for them. When the car is here and you're starting on it, tap Car's Here: Start Work." }; }
  if (j.status === "in_progress") return { title: "Work in progress", label: "Mark Work Done…", act: "stage-done", help: "Tap when the repair is finished and the car is ready to go." };
  if (j.status === "done") return { title: "Ready to invoice", label: "Create Invoice…", act: "stage-invoice", help: +j.amount ? `Price so far: ${money(j.amount)}. Check the price, then print, text or email the invoice.` : "Enter the price, then print, text or email the invoice." };
  if (writtenOff(j)) return { title: "Written off", label: "Add Payment…", act: "pay", help: `You closed the lien case without payment, so this ${money(balance(j))} isn't counted in Money Owed. If they pay, add the payment. To try collecting again, open the lien case and tap Reopen Case.` };
  // when it says a reminder helps, the card offers it (second, not filled); Add Payment stays the one filled button
  // created but not sent yet: sending it is the step (like an estimate); they could still pay in person
  if (invUnsent(j)) return { title: "Send the invoice", label: "Send Invoice…", act: "cust-link", busy: "Opening…", second: { label: "Add Payment…", act: "pay" }, help: "Send it so they know what they owe. If they pay in person, tap Add Payment." };
  if (j.status === "invoiced") { const late = (ageDays(j) ?? 0) >= 14 && owes(j); const lien = openLien(j.id);
    // an open lien case is how it's being collected now: no reminder (its letters do that); the card points to the case
    if (lien && owes(j)) return { title: "Waiting on payment", label: "Add Payment…", act: "pay", second: { label: "Open Lien Case", href: "lien/" + lien.id }, help: `Invoiced ${plural(ageDays(j) ?? 0, "day")} ago. A lien case is open for this job.` };
    return { title: "Waiting on payment", label: "Add Payment…", act: "pay", ...(late ? { second: { label: "Send Reminder…", act: "remind" } } : {}), help: late ? `Invoiced ${plural(ageDays(j) ?? 0, "day")} ago. A reminder usually helps.${j.last_reminded_on ? ` Last reminder: ${K.fmt(K.D(j.last_reminded_on))}.` : " No reminder sent yet."}` : "Add a payment when they pay, even part of it." }; }
  return null;
}
function trackHtml(j) {
  const idx = STAGES.findIndex(s => s.k === j.status);
  return `<div class="trackwrap"><ol class="track" aria-label="Job progress">${STAGES.map((s, i) => `<li class="${i < idx || j.status === "paid" ? "done" : i === idx ? "now" : ""}" ${i === idx ? 'aria-current="step"' : ""}><span class="dot" aria-hidden="true">${i < idx || j.status === "paid" ? "✓" : i + 1}</span><span class="tl">${s.label.split(" ").map(w => `<span class="w">${w}</span>`).join(" ")}</span>${i < idx || j.status === "paid" ? '<span class="sr">(done)</span>' : ""}</li>`).join("")}</ol><p class="trackcap" aria-hidden="true">${j.status === "paid" ? `<b>Paid</b><span>All ${STAGES.length} steps done</span>` : `<b>${esc(STAGES[idx].label)}</b><span>Step ${idx + 1} of ${STAGES.length}</span>`}</p></div>`;
}
const telHref = p => "tel:" + String(p || "").replace(/[^\d+]/g, "");
// one label/value row: the value stays on the label's line (trailing) when it fits there (fitKv measures); a long
// free-text one (opts.long, or text over 24 characters unless opts.long is false) always goes under the label
const kvRow = (label, html, opts = {}) => { const long = opts.long ?? String(opts.text || "").length > 24; return `<dt${long ? ' class="long"' : ""}>${esc(label)}</dt><dd${long ? ' class="long"' : ""}>${html}</dd>`; };
// label/value rows: each row keeps its value beside the label only when the value fits there on one line; otherwise
// the row stacks (value under the label). Measured after every redraw and whenever a list's width changes (rotation,
// text size, Larger Text), so it works at any text size and width without a fixed breakpoint. All rows share the
// label column, so the column is as wide as the widest label of the rows that stay side by side.
const textW = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
function fitKv(dl) {
  if (!dl.isConnected || !dl.clientWidth) return;
  const rows = [...dl.querySelectorAll("dt")].filter(dt => dt.closest(".kv") === dl && !dt.classList.contains("long")).map(dt => ({ dt, dd: dt.nextElementSibling }));
  if (!rows.length) return;
  dl.classList.add("kvmeasure");
  rows.forEach(r => { r.dt.classList.remove("stack"); r.dd?.classList.remove("stack"); });
  const W = dl.clientWidth; const pad = parseFloat(getComputedStyle(rows[0].dt).paddingInlineEnd) || 16;
  rows.forEach(r => { r.lw = textW(r.dt); r.vw = r.dd ? textW(r.dd) : 0; });
  dl.classList.remove("kvmeasure");
  // VIN and Plate go together: both beside their labels, or both stacked
  const pairOf = r => r.dt.classList.contains("vin") ? rows.filter(x => x.dt.classList.contains("vin")) : [r];
  let side = rows.slice();
  for (let guard = 0; guard < rows.length; guard++) {
    const L = Math.max(...side.map(r => r.lw)) + pad;
    const bad = side.filter(r => r.vw > W - L + 0.5); if (!bad.length) break;
    const out = new Set(bad.flatMap(pairOf)); side = side.filter(r => !out.has(r)); if (!side.length) break;
  }
  rows.forEach(r => { const st = !side.includes(r); r.dt.classList.toggle("stack", st); r.dd?.classList.toggle("stack", st); });
}
// only a change of width (or text size) refits a list, so stacking a row (which changes its height) never loops
const kvW = new WeakMap();
const kvKey = dl => dl.clientWidth + "/" + getComputedStyle(dl).fontSize;
const kvObs = typeof ResizeObserver === "function" ? new ResizeObserver(es => es.forEach(e => { const k = kvKey(e.target); if (kvW.get(e.target) !== k) { kvW.set(e.target, k); fitKv(e.target); } })) : null;
function fitAllKv(root = document) {
  root.querySelectorAll(".kv").forEach(dl => { kvW.set(dl, kvKey(dl)); fitKv(dl); if (kvObs) kvObs.observe(dl); });
}
onWidthChange(() => requestAnimationFrame(() => fitAllKv()));
function renderJob(id) {
  const j = jobById(id);
  if (!j) { $("main").innerHTML = `<div class="allclear"><div class="ok"><span>This job isn't here anymore.</span></div><div class="hint">It may have been deleted on another device.</div><a class="btn" href="#jobs">Show All Jobs</a></div>`; return; }
  if (j._pending) {
    const c0 = cust(j.customer_id);
    $("main").innerHTML = `
      <div class="head"><p class="eyebrow">${esc(c0?.name || "No customer")}</p><h1 class="title1">${esc(vehicleText(j))}</h1><div class="small">${esc(workText(j))}</div></div>
      <div class="notice ${j._error ? "bad" : ""}"><div class="ni">${icon(j._error ? "exclam" : "clock")}<span>${j._error ? `This job couldn't upload: ${esc(j._error)}` : `Saved on this device. ${navigator.onLine ? "Uploading now." : "It uploads when you're back online."} You can change it after it uploads.`}</span></div>${j._error ? `<div><button class="btn sm" type="button" data-act="retry-queue">Try Again</button></div>` : ""}</div>
      ${photoBox(j, true)}`;
    fillPhotos($("main")); return;
  }
  const c = cust(j.customer_id); const idx = STAGES.findIndex(s => s.k === j.status);
  const nx = nextJobAction(j); const lien = openLien(j.id); const anyLien = S.liens.find(l => l.job_id === j.id);
  const pays = jobPays(j); const a = ageDays(j);
  const v = j.vehicle || {}, p = j.property || {};
  const isEst = j.status === "estimate"; const kind = docKind(j);
  const billed = ["invoiced", "paid"].includes(j.status);
  const amtLabel = !+j.amount ? "" : j.status === "paid" ? "Paid in full" : writtenOff(j) ? "Written off" : billed ? "Still owed" : isEst ? "Estimate total" : "Price";
  const amtVal = !+j.amount ? "No price yet" : j.status === "paid" ? money(j.amount) : billed ? money(balance(j)) : money(j.amount);
  const work = workText(j);
  // Send Estimate is already the Next Step's button; the list only offers what the Next Step doesn't
  // (an approved estimate needs no sending: the customer already said yes)
  const sendRow = nx?.act === "cust-link" ? null : isEst ? (j.approved_at ? null : { label: "Send Estimate…" }) : j.status === "invoiced" ? { label: "Send Invoice…" } : null;
  const unsentInv = invUnsent(j);
  $("main").innerHTML = `
    <div class="head"><p class="eyebrow">${c ? esc(c.name) : "No customer"}</p><h1 class="title1">${esc(vehicleText(j))}</h1>${work ? `<div class="small">${esc(work)}</div>` : `<div class="small placeholder"><span>Work not described yet</span><button class="linkbtn" type="button" data-act="edit-job" data-focus="ejTitle" data-id="${j.id}">Add Work</button></div>`}
      <div class="amountline ${+j.amount ? "" : "none"}" style="margin-top:8px"><span class="n">${amtVal}</span>${amtLabel ? `<span class="l">${amtLabel}</span>` : `<button class="linkbtn" type="button" data-act="edit-job" data-focus="ejAmt" data-id="${j.id}">Add Price</button>`}</div></div>
    ${trackHtml(j)}
    ${nx ? `<div class="nextcard ${j.status === "invoiced" && (a ?? 0) >= 30 ? "urgent" : ""}">${j.approved_at && isEst ? `<p class="approvedline">${icon("checkcircle")}<span>${esc(j.approved_name || "The customer")} approved the estimate on ${esc(shortDay(j.approved_at))}.</span></p>` : ""}<p class="eyebrow">Next Step</p><div class="title3">${esc(nx.title)}</div><div class="hint">${esc(nx.help)}</div>
      ${(isEst && !j.approved_at) || j.status === "invoiced" ? linkStatusHtml(j) : ""}
      <div class="row2">${nx.tel ? `<a class="btn primary big" href="${esc(telHref(nx.tel))}">${icon("phone")}${esc(nx.label)}</a>` : `<button class="btn primary big" type="button" data-act="${nx.act}" data-id="${j.id}" ${nx.busy ? `data-busy="${nx.busy}"` : ""}>${esc(nx.label)}</button>`}${nx.second ? nx.second.href ? `<a class="btn big" href="#${esc(nx.second.href)}">${esc(nx.second.label)}</a>` : `<button class="btn big" type="button" data-act="${nx.second.act}" data-id="${j.id}">${esc(nx.second.label)}</button>` : ""}</div>
      ${idx > 0 ? `<div class="backlink"><button class="linkbtn" type="button" data-act="stage-back" data-id="${j.id}">${icon("undo")}Move Back to ${STAGE_LABEL[STAGES[idx - 1].k]}</button></div>` : ""}</div>`
    : `<div class="nextcard good"><p class="eyebrow">${icon("checkcircle")}All Done</p><div class="title3">Paid in full${j.paid_on ? " on " + esc(K.fmt(K.D(j.paid_on))) : ""}</div><div class="hint">Nothing left to do on this job.${anyLien ? " Its lien case is closed. Print the release from the lien case and give it to them." : ""} Marked paid by mistake? Void the payment below.</div></div>`}
    <div class="list" aria-label="Job actions">
      ${isDraftDoc(j) && !+j.amount ? "" : `<button class="row" type="button" data-act="invoice" data-id="${j.id}"><span class="lead">${icon("doc", "icon tint")}<span class="t">${isDraftDoc(j) ? "Preview Invoice (Not Sent)" : "View / Print " + kind}</span></span>${chev()}</button>`}
      ${sendRow ? `<button class="row" type="button" data-act="cust-link" data-id="${j.id}" data-busy="Opening…"><span class="lead">${icon("share", "icon tint")}<span class="t">${sendRow.label}</span></span>${chev()}</button>` : ""}
      ${owes(j) && !unsentInv && !lien && nx?.second?.act !== "remind" ? `<button class="row" type="button" data-act="remind" data-id="${j.id}"><span class="lead">${icon("message", "icon tint")}<span style="min-width:0"><span class="t">Send Reminder…</span><span class="s" style="display:block">${j.last_reminded_on ? "Last sent " + esc(K.fmt(K.D(j.last_reminded_on))) : "No reminder sent yet"}</span></span></span>${chev()}</button>` : ""}
      ${c?.phone && !nx?.tel ? `<a class="row" href="${esc(telHref(c.phone))}"><span class="lead">${icon("phone", "icon tint")}<span style="min-width:0"><span class="t">Call ${esc(c.name.split(" ")[0])}</span><span class="s selectable" style="display:block">${esc(c.phone)}</span></span></span>${chev()}</a>` : ""}
      ${lien ? `<a class="row" href="#lien/${lien.id}"><span class="lead">${icon("scale", "icon tint")}<span class="t">Lien Case</span></span>${chev(`<span class="chip lientag">${icon("scale")}Open</span>`)}</a>` : anyLien ? `<a class="row" href="#lien/${anyLien.id}"><span class="lead">${icon("scale", "icon tint")}<span class="t">Lien Case</span></span>${chev('<span class="chip done">Closed</span>')}</a>` : ""}
      ${overdue(j) && !lien ? `<button class="row" type="button" data-act="start-lien" data-id="${j.id}"><span class="lead">${icon("scale", "icon tint")}<span class="t">Start Lien Case…</span></span>${chev()}</button>` : ""}
    </div>
    <div class="twocol">
      <section class="group" aria-labelledby="moneyH"><h2 class="ghead" id="moneyH">Money</h2>
        <div class="box">
          <dl class="kv"><dt>${isEst ? "Estimate total" : "Price"}</dt><dd class="num">${+j.amount ? money(j.amount) : `<button class="linkbtn" type="button" data-act="edit-job" data-id="${j.id}">Add Price</button>`}</dd>
            <dt>Paid</dt><dd class="num">${money(j.amount_paid)}</dd>${billed ? `<dt>Still owed</dt><dd class="num"><b>${money(balance(j))}</b></dd>` : ""}</dl>
          <div>${pays.length ? pays.map(pm => `<div class="pay ${pm.voided ? "void" : ""}"><div><b class="num">${money(pm.amount)}</b>${METHODS[pm.method] ? " · " + esc(METHODS[pm.method]) : ""}<div class="small">${esc([K.fmt(K.D(pm.paid_on)), payNote(pm), pm.voided ? "Voided" : ""].filter(Boolean).join(" · "))}</div></div>
            ${pm.voided ? "" : pm._pending ? `<span class="chip soon">${icon("clock")}Waiting to upload</span>` : `<button class="btn sm destructive" type="button" data-act="void-pay" data-id="${pm.id}">Void…</button>`}</div>`).join("") : `<div class="hint">No payments yet.</div>`}</div>
          ${j.last_reminded_on && !owes(j) ? `<div class="hint">Last reminder sent ${esc(K.fmt(K.D(j.last_reminded_on)))}.</div>` : ""}
          ${j.status !== "paid" && nx?.act !== "pay" && nx?.second?.act !== "pay" ? `<div><button class="btn" type="button" data-act="pay" data-id="${j.id}">${icon("plus")}Add Payment…</button></div>` : ""}
        </div></section>
      <section class="group" aria-labelledby="detH"><h2 class="ghead" id="detH">Details</h2>
        <div class="box"><dl class="kv">
          ${c ? `<div class="kvrow"><dt>Customer</dt><dd><a class="kvgo" href="#customer/${c.id}">${esc(c.name)}${icon("chev", "icon kvchev")}</a></dd></div>` : `<dt>Customer</dt><dd>None</dd>`}
          ${j.kind === "property" ? `${kvRow("Address", esc(p.address || "—"), { long: !!p.address })}<dt>County</dt><dd>${esc(p.county || "—")}</dd>`
          : `${kvRow(j.kind === "equipment" ? "Equipment" : "Car", esc([v.year, v.make, v.model].filter(Boolean).join(" ") || "—"), { long: false })}<dt class="vin">${j.kind === "equipment" ? "Serial" : "VIN"}</dt><dd class="mono vin">${esc(v.vin || "—")}</dd><dt class="vin">Plate</dt><dd class="vin">${esc(v.plate || "—")}</dd>`}
          <dt class="long">Work</dt><dd class="long">${work ? esc(work) : `<span style="color:var(--label-2)">Not described yet</span>`}${j.description ? `<div class="small">${esc(j.description)}</div>` : ""}</dd>
          ${j.insurance && (j.insurance.insurer || j.insurance.claim) ? `<dt class="long">Insurance</dt><dd class="long">${esc([j.insurance.insurer, j.insurance.claim && "Claim #" + j.insurance.claim].filter(Boolean).join(" · "))}${j.insurance.adjuster ? `<div class="small">Adjuster: ${esc([j.insurance.adjuster, j.insurance.adjuster_phone].filter(Boolean).join(" · "))}</div>` : ""}${+j.insurance.deductible ? `<div class="small">Deductible: ${money(j.insurance.deductible)}</div>` : ""}</dd>` : ""}
          ${j.completed_on ? `<dt>Work done</dt><dd>${esc(K.fmt(K.D(j.completed_on)))}</dd>` : ""}${j.invoiced_on ? `<dt>Invoiced</dt><dd>${esc(K.fmt(K.D(j.invoiced_on)))}</dd>` : ""}
        </dl><div><button class="btn" type="button" data-act="edit-job" data-id="${j.id}">${icon("pencil")}Edit Details…</button></div></div></section>
    </div>
    ${photoBox(j, false)}
    ${lien ? `<div class="list"><div class="row"><span class="lead">${icon("trash")}<span><span class="t" style="color:var(--label-2)">Delete Job</span><span class="s" style="display:block">This job has an open lien case. Close the lien case first, then you can delete the job.</span></span></span></div></div>`
    : `<details class="dangerzone"><summary>${icon("trash")}Delete Job…</summary><div style="display:grid;gap:12px"><div class="hint">Only if it was added by mistake. Payments on it are deleted too. This can't be undone.</div><div><button class="btn destructive" type="button" data-act="del-job" data-id="${j.id}">${icon("trash")}Delete Job</button></div></div></details>`}`;
  fillPhotos($("main")); fitTrack(); fitTrackLater();
}
// the job's stage tracker is five columns when the labels fit. When they don't (narrow phone or large text) it becomes
// a stacked list. Either way, if the tracker would push the Next Step card's first button under the tab bar on the
// first screen (stacked list, large text, or a short landscape screen), it is the compact row instead (five circles
// and the current stage's name beside them), so the next action is in sight.
function fitTrack() {
  const w = document.querySelector("#main .trackwrap"); if (!w) return;
  // compact also leaves the card's "Next Step" label to VoiceOver (its title says what it is)
  const eb = document.querySelector("#main > .nextcard > p.eyebrow");
  const set = on => { w.classList.toggle("compact", on); if (eb) eb.classList.toggle("sr", on); };
  set(false);
  const card = document.querySelector("#main > .nextcard"); const btn = card && card.querySelector(".row2 > .btn");
  // a confirmation strip in the card counts too: if the button is still under the tab bar with the compact tracker,
  // the strip drops its "Next, …" sentence (the card's title right under it says the same)
  const strip = card && card.querySelector(":scope > .toast.cstrip"); if (strip) strip.classList.remove("tshort");
  if (!btn) return;
  const band = viewBand(0); const under = () => btn.getBoundingClientRect().bottom + window.scrollY > band.bottom;
  if (under()) set(true);
  if (strip && under()) strip.classList.add("tshort");
}
// measured again once layout has settled: on the next frame, and when the web fonts finish loading (a fallback font
// is narrower, so the first measure can be short); and after a resize or a turn of the phone
const fitTrackJob = () => { if (parseHash().view === "job" && !scrollY) fitTrack(); };
function fitTrackLater() {
  requestAnimationFrame(() => requestAnimationFrame(fitTrackJob));
  if (document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(fitTrackJob);
}
{ let ft; onWidthChange(() => { clearTimeout(ft); ft = setTimeout(fitTrackJob, 120); }); }

// ---- add a job: one simple sheet; what you type is kept as a draft until you save or discard it ----
const WORK_CHIPS = ["Collision repair", "Paint", "Dent repair", "Bumper", "Rust repair", "Frame", "Upholstery", "Interior"];
// common-work chips under a "Work needed" field: each is a toggle. On adds the word (never twice, any case), a
// second tap takes it out again; the field stays free to type in, and the chips follow whatever it says
const reEsc = x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const workHas = (text, w) => new RegExp(`(^|[^a-z])${reEsc(w)}(?![a-z])`, "i").test(text || "");
function workToggle(text, w) {
  text = text || "";
  if (!workHas(text, w)) { const t = text.replace(/[\s,;]+$/, ""); return t ? t + ", " + w.toLowerCase() : w; }
  const cap = /^[A-Z]/.test(text.trim());
  const parts = text.split(/\s*[,;]\s*/);
  let out;
  if (parts.some(x => x.trim().toLowerCase() === w.toLowerCase())) out = parts.filter(x => x.trim() && x.trim().toLowerCase() !== w.toLowerCase()).join(", ");
  else out = text.replace(new RegExp(`(\\s+(?:and|&)\\s+)?(^|[^a-z])${reEsc(w)}(?![a-z])(\\s+(?:and|&)\\s+)?`, "i"), (m, a, pre, b) => pre + (a && b ? " and " : ""))
    .replace(/\s+([,;])/g, "$1").replace(/([,;]\s*){2,}/g, ", ").replace(/\s{2,}/g, " ").replace(/^[\s,;]+|[\s,;]+$/g, "").replace(/^(and|&)\s+|\s+(and|&)$/i, "");
  out = out.trim();
  return cap && out ? out[0].toUpperCase() + out.slice(1) : out;
}
const workChipsHtml = (forId, text) => `<div class="chips workchips" role="group" aria-label="Common work" data-chipsfor="${forId}">${WORK_CHIPS.map(w => `<button type="button" class="chipbtn" data-ajchip="${esc(w)}" data-for="${forId}" aria-pressed="${workHas(text, w)}"><span class="ck">${icon("check")}</span><span class="pl">${icon("plus")}</span>${esc(titleCase(w))}</button>`).join("")}</div>`;
function syncWorkChips(forId) { const el = $(forId); if (!el) return; document.querySelectorAll(`[data-chipsfor="${forId}"] [data-ajchip]`).forEach(b => b.setAttribute("aria-pressed", workHas(el.value, b.dataset.ajchip))); }
document.addEventListener("input", e => { const id = e.target?.id; if (id && document.querySelector(`[data-chipsfor="${id}"]`)) syncWorkChips(id); });
// the car is Year, Make and Model, the same three fields as Edit Job (saved as vehicle.year/make/model, as before)
const AJ_FIELDS = ["ajName", "ajPhone", "ajYear", "ajMake", "ajModel", "ajWork", "ajAmt", "ajVin", "ajPlate", "ajEmail", "ajAddr", "ajIns", "ajClaim", "ajNotes"];
const AJ_MORE = ["ajVin", "ajPlate", "ajEmail", "ajAddr", "ajIns", "ajClaim", "ajNotes"];
// a draft saved before the car had three fields kept it as one "Car" line: split it the old way
const draftCarParts = f => f && f.ajCar && !(f.ajYear || f.ajMake || f.ajModel) ? parseCar(f.ajCar) : { year: f?.ajYear || "", make: f?.ajMake || "", model: f?.ajModel || "" };
const draftCar = f => { const c = draftCarParts(f); return [c.year, c.make, c.model].filter(Boolean).join(" "); };
let AJ = null;
function parseCar(s) {
  s = String(s || "").trim().replace(/\s+/g, " ");
  let m = s.match(/^((?:19|20)\d{2})\s+(\S+)\s*(.*)$/); if (m) return { year: m[1], make: m[2], model: m[3] };
  m = s.match(/^(\S+)\s*(.*?)\s+((?:19|20)\d{2})$/); if (m) return { year: m[3], make: m[1], model: m[2] };
  m = s.match(/^(\S+)\s*(.*)$/); return m ? { year: "", make: m[1], model: m[2] } : { year: "", make: "", model: "" };
}
function saveDraft() {
  if (!AJ || !$("ajForm")) return;
  const f = {}; AJ_FIELDS.forEach(k => { if ($(k)) f[k] = $(k).value; });
  const any = AJ_FIELDS.some(k => (f[k] || "").trim()) || AJ.start;
  try { if (any) localStorage.setItem(DRAFT_KEY, JSON.stringify({ at: Date.now(), accountId: S.account.id, f, start: AJ.start, customerId: AJ.customerId })); } catch (e) { /* storage full or blocked */ }
}
function newJob(preCustomerId) {
  const draft = !preCustomerId ? draftGet() : null;
  AJ = { customerId: preCustomerId || draft?.customerId || null, photos: [], start: draft?.start || null };
  if (AJ.customerId && !cust(AJ.customerId)) AJ.customerId = null;
  const pc = AJ.customerId ? cust(AJ.customerId) : null;
  const sv = k => esc(draft?.f?.[k] || "");
  const dc = draftCarParts(draft?.f);
  openModal(`<form id="ajForm" novalidate><div style="display:grid;gap:18px">
    <h2>New Job</h2>
    ${draft ? `<div class="notice"><div class="ni">${icon("pencil")}<span>Your unsaved job from ${esc(new Date(draft.at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" }))} is filled in below.</span></div><div><button class="btn sm" type="button" id="ajFresh">Start Over</button></div></div>` : ""}
    <div class="field"><span class="flabel req" id="ajHereL">Stage</span>
      <div class="choices two" role="radiogroup" aria-labelledby="ajHereL" id="ajHere">
        <button type="button" class="choice" role="radio" data-ajstart="estimate" aria-pressed="${AJ.start === "estimate"}" aria-checked="${AJ.start === "estimate"}"><b>Estimate</b><span>Not started. You'll give them a price first.</span></button>
        <button type="button" class="choice" role="radio" data-ajstart="in_progress" aria-pressed="${AJ.start === "in_progress"}" aria-checked="${AJ.start === "in_progress"}"><b>In Shop</b><span>You're starting the work now.</span></button></div></div>
    <div class="field" id="ajCustField"><label class="req" for="ajName">Customer name</label>
      <input id="ajName" autocomplete="off" autocapitalize="words" enterkeyhint="next" value="${pc ? esc(pc.name) : sv("ajName")}" ${pc ? "readonly hidden" : ""} placeholder="First and last name">
      <div class="sugg" id="ajSugg" hidden></div>
      <div id="ajPicked">${pc ? ajPickedHtml(pc) : ""}</div></div>
    <div class="field" id="ajPhoneField" ${pc ? "hidden" : ""}><label for="ajPhone">Phone <span class="opt">(optional)</span></label><input id="ajPhone" type="tel" inputmode="tel" autocomplete="tel" enterkeyhint="next" value="${sv("ajPhone")}" placeholder="e.g. (913) 555-0100"></div>
    <fieldset class="fgroup carfields" id="ajCarF"><legend class="grouplabel" id="ajCarL">Car</legend>
      <div class="grid three"><div class="field"><label for="ajYear">Year <span class="opt">(optional)</span></label><input id="ajYear" inputmode="numeric" maxlength="4" autocomplete="off" enterkeyhint="next" value="${esc(dc.year)}" placeholder="e.g. 2014"></div>
        <div class="field"><label class="req" for="ajMake">Make</label><input id="ajMake" autocomplete="off" autocapitalize="words" enterkeyhint="next" aria-required="true" value="${esc(dc.make)}" placeholder="e.g. Ford"></div>
        <div class="field"><label class="req" for="ajModel">Model</label><input id="ajModel" autocomplete="off" autocapitalize="words" enterkeyhint="next" aria-required="true" value="${esc(dc.model)}" placeholder="e.g. F-150"></div></div></fieldset>
    <div class="field"><label for="ajWork">Work needed <span class="opt">(optional)</span></label><input id="ajWork" placeholder="e.g. rear bumper and paint" enterkeyhint="next" value="${sv("ajWork")}">
      ${workChipsHtml("ajWork", draft?.f?.ajWork || "")}</div>
    <div class="field"><label for="ajAmt">Price <span class="opt">(optional)</span></label>${moneyInput("ajAmt", draft?.f?.ajAmt ? parseMoney(draft.f.ajAmt) : "")}<div class="hint">Leave it blank if you don't know yet.</div></div>
    <div class="field"><span class="flabel">Photos <span class="opt">(optional)</span></span>
      <div class="hint">Photos you take are attached to this job.</div>
      <div class="photobtns">${coarse ? `<button type="button" class="btn" data-pickfile>${icon("camera")}Take Photo</button><input type="file" accept="image/*" capture="environment" id="ajCam" hidden>
        <button type="button" class="btn" data-pickfile>${icon("photo")}Choose Photos</button><input type="file" accept="image/*" multiple id="ajPick" hidden>`
      : `<button type="button" class="btn" data-pickfile>${icon("photo")}Add Photos…</button><input type="file" accept="image/*" multiple id="ajPick" hidden><input type="file" id="ajCam" hidden>`}</div>
      <div class="thumbs" id="ajThumbs"></div></div>
    <details class="more" ${AJ_MORE.some(k => draft?.f?.[k]) ? "open" : ""}><summary>More Details</summary><div class="grid" style="padding-top:12px">
      <div class="field wide"><label for="ajVin">VIN <span class="opt">(optional)</span></label><input id="ajVin" autocapitalize="characters" spellcheck="false" autocomplete="off" value="${sv("ajVin")}" placeholder="17 characters" aria-describedby="ajVin-hint"><div class="hint" id="ajVin-hint">On the dash or the driver's door.</div></div>
      <div class="field"><label for="ajPlate">Plate <span class="opt">(optional)</span></label><input id="ajPlate" autocapitalize="characters" autocomplete="off" value="${sv("ajPlate")}"></div>
      <div class="field"><label for="ajEmail">Customer email <span class="opt">(optional)</span></label><input id="ajEmail" type="email" inputmode="email" autocomplete="email" autocapitalize="off" value="${sv("ajEmail")}" placeholder="e.g. name@example.com"></div>
      <div class="field wide"><label for="ajAddr">Customer mailing address <span class="opt">(optional)</span></label><input id="ajAddr" autocomplete="street-address" value="${sv("ajAddr")}" placeholder="Street, city, state ZIP"><div class="hint">Needed only for lien letters.</div></div>
      <div class="field"><label for="ajIns">Insurance company <span class="opt">(optional)</span></label><input id="ajIns" value="${sv("ajIns")}" placeholder="If it's an insurance job"></div>
      <div class="field"><label for="ajClaim">Claim number <span class="opt">(optional)</span></label><input id="ajClaim" value="${sv("ajClaim")}"></div>
      <div class="field wide"><label for="ajNotes">Notes <span class="opt">(optional)</span></label><textarea id="ajNotes" rows="2">${sv("ajNotes")}</textarea></div></div></details>
    <div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit" data-busy="Saving…">Save</button></div>
  </div></form>`, { onDiscard: draftClear });
  if (draft) modalDirty = true;
  gateSave([{ id: "ajHere", ok: () => !!AJ.start, msg: "Pick Estimate or In Shop." }, { id: "ajName", ok: () => !!val("ajName"), msg: "Enter the customer's name." }, { id: "ajMake", ok: () => !!val("ajMake"), msg: "Enter the car's make, like Ford." }, { id: "ajModel", ok: () => !!val("ajModel"), msg: "Enter the car's model, like F-150." }]);
  const name = $("ajName"), sugg = $("ajSugg");
  name.addEventListener("input", () => {
    if (AJ.customerId) return;
    const q = name.value.trim().toLowerCase(); if (q.length < 2) { sugg.hidden = true; return; }
    const hits = S.customers.filter(c => c.name.toLowerCase().includes(q)).slice(0, 5);
    sugg.innerHTML = hits.map(c => `<button type="button" data-ajpick="${c.id}">${esc(c.name)} <span>${esc(c.phone || "")}</span></button>`).join("");
    sugg.hidden = !hits.length;
  });
  $("ajVin").addEventListener("input", () => { const r = vinCheck(val("ajVin")); fieldErr("ajVin", r.ok ? "" : r.msg); fieldWarn("ajVin", r.ok ? r.warn || "" : ""); });
  $("ajForm").addEventListener("input", saveDraft);
  if ($("ajFresh")) $("ajFresh").addEventListener("click", async () => { draftClear(); modalDirty = false; await closeModal(true); newJob(); });
  const onFiles = async files => {
    for (const f of [...files]) {
      if (AJ.photos.length >= 8) { toast("That's 8 photos. Add more from the job screen after you save."); break; }
      try { AJ.photos.push({ pid: uuid(), kind: "estimate", blob: await shrinkImage(f) }); } catch (ex) { toast(ex.message); }
    }
    modalDirty = true; ajThumbs();
  };
  $("ajCam").addEventListener("change", e => { onFiles(e.target.files); e.target.value = ""; });
  $("ajPick").addEventListener("change", e => { onFiles(e.target.files); e.target.value = ""; });
  $("ajForm").addEventListener("submit", e => { e.preventDefault(); saveNewJob(e.submitter || $("modal").querySelector(".sh-trail button[type=submit]")); });
}
// the picked customer: the whole name (it wraps, never clipped), then "Existing customer · phone", Change at the end
const pickedRow = (c, act, extra = "") => `<div class="picked"><span class="pk-main"><span class="pk-name">${esc(c.name)}</span><span class="pk-sub">${c.id ? "Existing customer" : ""}${c.phone ? " · " + esc(c.phone) : ""}</span></span><button class="linkbtn" type="button" data-act="${act}" ${extra}>Change</button></div>`;
const ajPickedHtml = c => pickedRow(c, "aj-unpick", 'aria-label="Change customer"');
function ajThumbs() {
  $("ajThumbs").innerHTML = AJ.photos.map((p, i) => `<div class="thumb"><img src="${URL.createObjectURL(p.blob)}" alt="Photo ${i + 1}"><button type="button" class="x" data-ajrm="${i}" aria-label="Remove photo ${i + 1}"><span>${icon("close")}</span></button></div>`).join("");
}
function ajPick(id) {
  const c = cust(id); if (!c) return; AJ.customerId = id;
  $("ajName").value = c.name; $("ajName").readOnly = true; $("ajName").hidden = true; $("ajSugg").hidden = true; $("ajPhoneField").hidden = true;
  $("ajPicked").innerHTML = ajPickedHtml(c);
  fieldErr("ajName", ""); saveDraft(); if (modalGate) modalGate(); if (!coarse) $("ajYear").focus(); else { const ch = $("ajPicked").querySelector("button"); if (ch) ch.focus({ preventScroll: true }); }
}
function ajUnpick() { AJ.customerId = null; $("ajName").readOnly = false; $("ajName").hidden = false; $("ajName").value = ""; $("ajPicked").innerHTML = ""; $("ajPhoneField").hidden = false; saveDraft(); if (modalGate) modalGate(); $("ajName").focus(); }
async function saveNewJob(btn) {
  let ok = true;
  const nm = val("ajName"), phone = val("ajPhone"), car = { year: val("ajYear"), make: val("ajMake"), model: val("ajModel") }, vin = vinCheck(val("ajVin")), amt = parseMoney(val("ajAmt")), email = val("ajEmail").toLowerCase();
  if (!AJ.start) { fieldErr("ajHere", "Pick Estimate or In Shop."); ok = false; } else fieldErr("ajHere", "");
  ok = check("ajName", () => val("ajName") ? "" : "Enter the customer's name.") && ok;
  ok = check("ajPhone", () => AJ.customerId || phoneOk(val("ajPhone")) ? "" : "Enter a 10-digit phone number, or leave it blank.") && ok;
  ok = check("ajMake", () => val("ajMake") ? "" : "Enter the car's make, like Ford.") && ok;
  ok = check("ajModel", () => val("ajModel") ? "" : "Enter the car's model, like F-150.") && ok;
  ok = check("ajYear", () => yearMsg(val("ajYear"))) && ok;
  ok = check("ajAmt", () => Number.isNaN(parseMoney(val("ajAmt"))) ? "Enter a dollar amount like 1250 or 1250.50, or leave it blank." : "") && ok;
  if (!vin.ok) { $("modal").querySelector("details.more").open = true; fieldErr("ajVin", vin.msg); ok = false; }
  if (!check("ajEmail", () => emailOk(val("ajEmail").toLowerCase()) ? "" : "Enter a full email address, like name@example.com.")) { $("modal").querySelector("details.more").open = true; ok = false; }
  if (!ok) { const bad = $("modal").querySelector(".field.invalid input:not([hidden]), .field.invalid button"); if (bad) revealField(bad); return; }
  // same name as an existing customer? ask instead of making a duplicate
  if (!AJ.customerId) {
    const d = phone.replace(/\D/g, "").slice(-10);
    const m = S.customers.find(c => c.name.toLowerCase() === nm.toLowerCase() || (d.length === 10 && (c.phone || "").replace(/\D/g, "").endsWith(d)));
    if (m) {
      const nameMatch = m.name.toLowerCase() === nm.toLowerCase(); const who = `${esc(m.name)}${m.phone ? " · " + esc(m.phone) : ""}`;
      const same = nameMatch
        ? await alertBox({ title: `Is this ${m.name}?`, body: `${who} is already a customer.`, buttons: [{ label: `Use ${m.name.split(" ")[0]}`, value: "same", role: "default" }, { label: "Add New Customer", value: "new" }, { label: "Cancel", value: null, role: "cancel" }] })
        // only the phone matches: the name you typed wins by default, as a new customer
        : await alertBox({ title: `This phone number belongs to ${m.name}`, body: `${who} is already a customer. Is ${esc(nm)} someone new, or the same person?`, buttons: [{ label: `Add ${nm.split(" ")[0]} as New`, value: "new", role: "default" }, { label: `Use ${m.name.split(" ")[0]}`, value: "same" }, { label: "Cancel", value: null, role: "cancel" }] });
      if (same === null) return;
      if (same === "same") { AJ.customerId = m.id; if (phone && !m.phone && navigator.onLine) await sb.from("shop_customers").update({ phone: fmtPhone(phone) }).eq("id", m.id); }
    }
  }
  await busy(btn, async () => {
    const jobId = uuid(); let customer = null; let customerId = AJ.customerId;
    if (!customerId) { customerId = uuid(); customer = { id: customerId, account_id: S.account.id, name: nm, phone: fmtPhone(phone), email, address: val("ajAddr"), notes: "" }; }
    const job = { id: jobId, account_id: S.account.id, customer_id: customerId, kind: "vehicle", title: val("ajWork"), description: val("ajNotes"),
      vehicle: { year: car.year, make: car.make, model: car.model, vin: vin.value || "", plate: val("ajPlate") }, property: {}, amount: amt, status: AJ.start,
      insurance: (val("ajIns") || val("ajClaim")) ? { insurer: val("ajIns"), claim: val("ajClaim") } : {} };
    try { await enqueue({ type: "job", customer, job, photos: AJ.photos, live: navigator.onLine }); }
    catch (ex) { toast("Unable to save on this device: " + friendly(ex)); return; }
    draftClear();
    await closeModal(true); go("job/" + jobId);
    const who = customer ? customer.name : cust(customerId)?.name || "";
    if (navigator.onLine) { await flushQueue(); route(true); if (jobById(jobId) && !jobById(jobId)._pending) toast(who ? `Job saved for ${who}.` : "Job saved.", null, { ok: true, jobId }); }
    else toast(`Job${who ? " for " + who : ""} saved on this device. It uploads when you're back online.`, null, { ok: true, jobId });
  });
}
function addPhotoToJob(j, files) {
  (async () => {
    let n = 0;
    for (const f of [...files]) {
      try { await enqueue({ type: "photo", jobId: j.id, kind: "estimate", pid: uuid(), blob: await shrinkImage(f), live: navigator.onLine }); n++; } catch (ex) { toast(ex.message); }
    }
    if (!n) return;
    route(true);
    if (navigator.onLine) { await flushQueue(); route(true); } else toast(n === 1 ? "Photo saved on this device. It uploads when you're back online." : `${n} photos saved on this device. They upload when you're back online.`);
  })();
}
async function viewPhoto(p) {
  const src = await photoSrc(p);
  openModal(`<div style="display:grid;gap:16px"><h2>${p.kind === "estimate" ? "Photo" : "Photo"}</h2>
    ${src ? `<img class="bigphoto" src="${esc(src)}" alt="Job photo">` : `<div class="notice"><div class="ni">${icon("offline")}<span>This photo shows when you're back online.</span></div></div>`}
    ${p._pending ? `<div class="hint">${icon("clock")} Waiting to upload.</div>` : ""}
    <div class="list">
      ${src ? `<a class="row" href="${esc(src)}" target="_blank" rel="noopener"><span class="lead">${icon("expand", "icon tint")}<span class="t">Open Full Size</span></span>${chev()}</a>` : ""}
      ${!p._pending ? `<button class="row danger" type="button" data-act="del-photo" data-id="${p.id}"><span class="lead">${icon("trash")}<span class="t">Delete Photo…</span></span></button>` : ""}
    </div></div>`);
}
async function deletePhoto(p) {
  if (!(await confirmBox({ title: "Delete This Photo?", body: "It's permanently removed from the job.", ok: "Delete Photo", danger: true }))) return;
  const { error } = await sb.from("shop_job_photos").delete().eq("id", p.id);
  if (error) return toast(friendly(error));
  sb.storage.from("shop-photos").remove([p.path]); // best effort; the record is already gone
  await closeModal(true); await reload(); route(true); toast("Photo deleted.");
}

function photoBox(j, pending) {
  const ps = jobPhotos(j);
  const pick = coarse
    ? `<div class="photobtns"><button type="button" class="btn" data-pickfile>${icon("camera")}Take Photo</button><input type="file" accept="image/*" capture="environment" data-addphoto="${j.id}" hidden>
       <button type="button" class="btn" data-pickfile>${icon("photo")}Choose Photos</button><input type="file" accept="image/*" multiple data-addphoto="${j.id}" hidden></div>`
    : `<div class="photobtns dropzone" data-drop="${j.id}"><button type="button" class="btn" data-pickfile>${icon("photo")}Add Photos…</button><input type="file" accept="image/*" multiple data-addphoto="${j.id}" hidden></div><div class="hint">Or drag photos from your computer onto this button.</div>`;
  const up = upProgHtml();
  return `<section class="group" aria-labelledby="photoH"><h2 class="ghead" id="photoH">Photos ${ps.length ? `<span class="count">${ps.length}</span>` : ""}</h2><div class="box">
    <div class="statusline upprog" data-upprog role="status" ${up ? "" : "hidden"}>${up}</div>
    ${ps.length ? `<div class="thumbs">${ps.map((p, i) => `<button type="button" class="thumb" data-viewphoto="${p.id}" aria-label="Open photo ${i + 1}"><img data-photo="${p.id}" alt="">${p._pending ? `<span class="tag">Uploading</span>` : ""}</button>`).join("")}</div>` : `<div class="hint">No photos yet.</div>`}
    ${pending ? "" : `<div class="hint">Photos you take are attached to this job.</div>${pick}`}</div></section>`;
}

// ---- edit job ----
function editJob(j, focusId) {
  const v = j.vehicle || {}, p = j.property || {};
  const carReq = j.kind !== "property" && j.kind !== "equipment"; // a car needs its make and model, the same as New Job
  const O = '<span class="opt">(optional)</span>';
  openModal(`<form id="ejForm" novalidate><div style="display:grid;gap:18px"><h2>Edit Job</h2>
    <div class="grid">
      <div class="field wide" id="ejCustF"><span class="flabel" id="ejCustL">Customer</span><input type="hidden" id="ejCust" value="${esc(j.customer_id || "")}"><div id="ejCustRow"></div>
        <div id="ejCustPick" hidden><div class="clearable searchbox">${icon("search", "icon sglyph")}<input id="ejCustQ" type="search" placeholder="Name or phone" autocomplete="off" aria-label="Find a customer" data-nodirty><button class="clearx" type="button" id="ejCustClr" aria-label="Clear search text" hidden>${icon("xcircle")}</button></div>
          <div class="pickl" id="ejCustList" role="listbox" aria-labelledby="ejCustL" style="margin-top:8px"></div><div class="empty" id="ejCustNone" hidden>No customers match. Try part of the name or the last 4 digits of the phone number.</div>
          <div><button class="linkbtn" type="button" id="ejCustKeep">Keep ${esc(cust(j.customer_id)?.name || "No customer")}</button></div></div></div>
      ${j.kind !== "property" ? `<fieldset class="fgroup carfields field wide"><legend class="grouplabel">${j.kind === "equipment" ? "Equipment" : "Car"}</legend>
        <div class="grid three"><div class="field"><label for="ejYear">Year ${O}</label><input id="ejYear" inputmode="numeric" maxlength="4" autocomplete="off" value="${esc(v.year || "")}" placeholder="e.g. 2014"></div>
        <div class="field"><label ${carReq ? 'class="req"' : ""} for="ejMake">Make${carReq ? "" : " " + O}</label><input id="ejMake" autocapitalize="words" autocomplete="off" ${carReq ? 'aria-required="true"' : ""} value="${esc(v.make || "")}" placeholder="e.g. Ford"></div>
        <div class="field"><label ${carReq ? 'class="req"' : ""} for="ejModel">Model${carReq ? "" : " " + O}</label><input id="ejModel" autocapitalize="words" autocomplete="off" ${carReq ? 'aria-required="true"' : ""} value="${esc(v.model || "")}" placeholder="e.g. F-150"></div></div></fieldset>
        <div class="field wide"><label for="ejVin">${j.kind === "equipment" ? "Serial number" : "VIN"} ${O}</label><input id="ejVin" value="${esc(v.vin || "")}" autocapitalize="characters" spellcheck="false" autocomplete="off"></div>
        <div class="field"><label for="ejPlate">Plate ${O}</label><input id="ejPlate" autocapitalize="characters" value="${esc(v.plate || "")}"></div>`
      : `<div class="field wide"><label class="req" for="ejAddr">Property address</label><input id="ejAddr" autocomplete="street-address" value="${esc(p.address || "")}"></div>
        <div class="field"><label for="ejCounty">County ${O}</label><input id="ejCounty" value="${esc(p.county || "")}"></div>
        <div class="field check"><input type="checkbox" id="ejRes" ${p.residential ? "checked" : ""}><label for="ejRes">Someone's home (residential)</label></div>`}
      <div class="grouplabel">Work</div>
      <div class="field wide"><label for="ejTitle">Work needed ${O}</label><input id="ejTitle" placeholder="e.g. rear bumper and paint" value="${esc(workText(j))}">${workChipsHtml("ejTitle", workText(j))}</div>
      <div class="field wide"><label for="ejDesc">Notes ${O}</label><textarea id="ejDesc" rows="2">${esc(j.description || "")}</textarea></div>
      <div class="field"><label for="ejAmt">Price ${["invoiced", "paid"].includes(j.status) ? "" : O}</label>${moneyInput("ejAmt", j.amount ?? "")}${+j.amount_paid ? `<div class="hint">${money(j.amount_paid)} has been paid, so the price can't go below that.</div>` : ""}</div>
      ${["done", "invoiced", "paid"].includes(j.status) ? `<div class="field"><label class="req" for="ejDone">Work done on</label><input id="ejDone" type="date" max="${todayISO()}" value="${esc(j.completed_on || "")}"></div>` : ""}
      ${["invoiced", "paid"].includes(j.status) && j.invoiced_on ? `<div class="field"><label class="req" for="ejInv">Invoiced on</label><input id="ejInv" type="date" max="${todayISO()}" value="${esc(j.invoiced_on || "")}"></div>` : ""}
      <div class="grouplabel">Insurance</div>
      <div class="field"><label for="ejIns">Insurance company ${O}</label><input id="ejIns" value="${esc(j.insurance?.insurer || "")}"></div>
      <div class="field"><label for="ejClaim">Claim number ${O}</label><input id="ejClaim" value="${esc(j.insurance?.claim || "")}"></div>
      <div class="field"><label for="ejAdj">Adjuster ${O}</label><input id="ejAdj" autocapitalize="words" value="${esc(j.insurance?.adjuster || "")}"></div>
      <div class="field"><label for="ejAdjPh">Adjuster phone ${O}</label><input id="ejAdjPh" type="tel" inputmode="tel" value="${esc(j.insurance?.adjuster_phone || "")}"></div>
      <div class="field"><label for="ejDed">Deductible ${O}</label>${moneyInput("ejDed", j.insurance?.deductible ?? "")}</div>
    </div>
    <div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit">Save</button></div></div></form>`);
  gateSave([{ id: "ejAddr", ok: () => !$("ejAddr") || !!val("ejAddr"), msg: "Enter the property address." },
    { id: "ejMake", ok: () => !carReq || !!val("ejMake"), msg: "Enter the car's make, like Ford." }, { id: "ejModel", ok: () => !carReq || !!val("ejModel"), msg: "Enter the car's model, like F-150." }]);
  // customer: a row with the picked name (wraps) and Change; Change opens a searchable list right here in the sheet
  const custRow = () => { const c = cust($("ejCust").value); $("ejCustRow").innerHTML = c ? pickedRow(c, "ej-cust-change", 'aria-label="Change customer"') : `<div class="picked"><span class="pk-main"><span class="pk-name" style="color:var(--label-2)">No customer</span></span><button class="linkbtn" type="button" data-act="ej-cust-change">Pick</button></div>`; };
  const custList = () => { const q = val("ejCustQ").toLowerCase(), d = q.replace(/\D/g, ""); $("ejCustClr").hidden = !q;
    const hits = S.customers.filter(c => !q || c.name.toLowerCase().includes(q) || (d.length >= 3 && (c.phone || "").replace(/\D/g, "").includes(d)));
    $("ejCustList").innerHTML = hits.map(c => `<button type="button" role="option" aria-selected="${c.id === $("ejCust").value}" data-ejcust="${c.id}"><span>${esc(c.name)}</span><span class="num">${esc(c.phone || "No phone")}</span>${c.id === $("ejCust").value ? `<span class="chev" style="color:var(--link)">${icon("check")}</span>` : chev()}</button>`).join("");
    $("ejCustNone").hidden = !!hits.length; };
  const custOpen = on => { $("ejCustPick").hidden = !on; $("ejCustRow").hidden = on; if (on) { $("ejCustKeep").textContent = `Keep ${cust($("ejCust").value)?.name || "No Customer"}`; $("ejCustQ").value = ""; custList(); $("ejCustQ").focus({ preventScroll: true }); } else { custRow(); const b = $("ejCustRow").querySelector("button"); if (b) b.focus({ preventScroll: true }); } };
  custRow();
  $("ejCustF").addEventListener("click", e => {
    if (e.target.closest('[data-act="ej-cust-change"]')) { e.stopPropagation(); custOpen(true); return; }
    const pick = e.target.closest("[data-ejcust]"); if (pick) { $("ejCust").value = pick.dataset.ejcust; modalDirty = true; custOpen(false); return; }
    if (e.target.closest("#ejCustKeep")) { custOpen(false); return; }
    if (e.target.closest("#ejCustClr")) { $("ejCustQ").value = ""; custList(); $("ejCustQ").focus(); }
  });
  $("ejCustQ").addEventListener("input", custList);
  if (focusId) setTimeout(() => { const el = $(focusId); if (!el || $("overlay").hidden) return; if (coarse) el.scrollIntoView({ block: "center" }); else el.focus(); }, 60);
  if ($("ejVin")) $("ejVin").addEventListener("input", () => { const r = vinCheck(val("ejVin")); fieldErr("ejVin", r.ok ? "" : r.msg); fieldWarn("ejVin", r.ok ? r.warn || "" : ""); });
  $("ejForm").addEventListener("submit", async e => {
    e.preventDefault(); let ok = true;
    const amt = parseMoney(val("ejAmt"));
    ok = check("ejAmt", () => { const a = parseMoney(val("ejAmt"));
      return Number.isNaN(a) ? "Enter a dollar amount like 1250 or 1250.50."
        : ["invoiced", "paid"].includes(j.status) && !(a > 0) ? "An invoiced job needs a price. To take the invoice back, tap Move Back on the job screen."
        : +j.amount_paid > 0 && (a == null || a < +j.amount_paid) ? `They've already paid ${money(j.amount_paid)}. To lower the price more, void a payment first.` : ""; }) && ok;
    let vin = "";
    if ($("ejVin")) { const r = vinCheck(val("ejVin")); if (!r.ok) { fieldErr("ejVin", r.msg); ok = false; } vin = r.value || ""; }
    if ($("ejYear")) ok = check("ejYear", () => yearMsg(val("ejYear"))) && ok;
    if ($("ejAddr")) ok = check("ejAddr", () => val("ejAddr") ? "" : "Enter the property address.") && ok;
    if (carReq) { ok = check("ejMake", () => val("ejMake") ? "" : "Enter the car's make, like Ford.") && ok; ok = check("ejModel", () => val("ejModel") ? "" : "Enter the car's model, like F-150.") && ok; }
    ok = check("ejDed", () => Number.isNaN(parseMoney(val("ejDed"))) ? "Enter a dollar amount like 500, or leave it blank." : "") && ok;
    ok = check("ejAdjPh", () => phoneOk(val("ejAdjPh")) ? "" : "Enter a 10-digit phone number, or leave it blank.") && ok;
    if ($("ejDone") && !dateRule("ejDone", { required: true })) ok = false;
    if ($("ejInv") && !dateRule("ejInv", () => ({ required: true, min: val("ejDone") || null, minLabel: "the day the work was done" }))) ok = false;
    if (!ok) return;
    const row = { customer_id: $("ejCust").value || null, title: val("ejTitle"), description: val("ejDesc"), amount: amt,
      insurance: { insurer: val("ejIns"), claim: val("ejClaim"), adjuster: val("ejAdj"), adjuster_phone: fmtPhone(val("ejAdjPh")), deductible: parseMoney(val("ejDed")) ?? "" } };
    if (j.kind !== "property") row.vehicle = { year: val("ejYear"), make: val("ejMake"), model: val("ejModel"), plate: val("ejPlate"), vin };
    else row.property = { ...p, address: val("ejAddr"), county: val("ejCounty"), residential: $("ejRes").checked };
    if ($("ejDone")) row.completed_on = val("ejDone"); if ($("ejInv")) row.invoiced_on = val("ejInv");
    await busy(e.submitter, async () => {
      const { error } = await sb.from("shop_jobs").update(row).eq("id", j.id);
      if (error) return toast(friendly(error));
      await reload(); await closeModal(true); route(true);
    });
  });
}

// ---- stage changes ----
// save a change to a job; with no internet it's saved on this device and uploads later
async function jobUpdate(j, row) {
  const queue = async () => { try { const it = { type: "update", jobId: j.id, row, fromStatus: row.status ? j.status : null }; await enqueue(it); saveSnapshot(); return { queued: true, qid: it.qid }; } catch (ex) { return { error: ex }; } };
  if (!navigator.onLine || j._pending) return queue();
  const { error } = await sb.from("shop_jobs").update(row).eq("id", j.id);
  if (error && isNetErr(error)) return queue();
  return { error };
}
async function unqueue(qid, ifUploaded) {
  if (flushing) toast("Undoing…");
  while (flushing) await new Promise(r => setTimeout(r, 100));
  flushing = true; let still = false;
  try {
    try { still = (await IDB.all()).some(i => i.qid === qid); } catch (e) { /* storage blocked */ }
    if (still) { try { await IDB.del(qid); } catch (e) { /* already gone */ } }
  } finally { flushing = false; }
  if (!still) { if (ifUploaded) return ifUploaded(); toast("It already uploaded, so it can't be undone here. Open the job to change it."); return; }
  await mergePending(); saveSnapshot(); route(true); toast("Undone.");
}
async function setStage(j, row, msg, undoRow, undoLabel = "Undo") {
  const before = { status: j.status, updated_at: j.updated_at };
  const r = await jobUpdate(j, row);
  if (r.error) { toast(friendly(r.error)); return false; }
  const onlineUndo = async () => {
    if (navigator.onLine) await reload();
    const now = jobById(j.id);
    if (!now || (now.status !== row.status && !(now.status === "paid" && ["done", "invoiced"].includes(row.status)))) { toast("That job has changed since, so there's nothing to undo."); return; }
    const r2 = await jobUpdate(now, undoRow);
    if (r2.error) return toast(friendly(r2.error));
    if (!r2.queued) await reload(); route(true); toast(`Undone. ${jobRef(now)} is ${STAGE_IS[before.status]} again.`, null, { jobId: j.id });
  };
  if (r.queued) { route(true); if (row.status !== "paid" && jobById(j.id)?.status === "paid") msg = msg.replace(/\..*$/, ".") + " It was already paid in full, so it's marked paid."; toast(msg + " It uploads when you're online.", { label: undoLabel, run: () => unqueue(r.qid, undoRow ? onlineUndo : null) }, { ok: true, jobId: j.id }); return true; }
  await reload(); route(true);
  if (row.status !== "paid" && jobById(j.id)?.status === "paid") msg = msg.replace(/\..*$/, ".") + " It was already paid in full, so it's marked paid.";
  toast(msg, undoRow ? { label: undoLabel, run: onlineUndo } : null, { ok: true, jobId: j.id });
  return true;
}
function stageDone(j) {
  openModal(`<form id="sdForm" novalidate><div style="display:grid;gap:18px"><h2>Mark Work Done</h2><div class="mtitle-sub">${esc(jobName(j))}</div>
    <div class="field"><label class="req" for="sdDate">Finished on</label><input id="sdDate" type="date" max="${todayISO()}" value="${todayISO()}"></div>
    <div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit">Save</button></div></div></form>`, { size: "medium" });
  gateSave([pickDate("sdDate")]);
  $("sdForm").addEventListener("submit", async e => {
    e.preventDefault(); if (!dateRule("sdDate", { required: true })) return;
    await busy(e.submitter, async () => { if (await setStage(j, { status: "done", completed_on: val("sdDate") }, `Work done on ${jobRef(j)}. Next, create the invoice.`, { status: "in_progress", completed_on: null }, "Undo Work Done")) closeModal(true); });
  });
}
function stageInvoice(j) {
  const needAmt = !(+j.amount > 0); const c = cust(j.customer_id) || {};
  openModal(`<form id="siForm" novalidate><div style="display:grid;gap:18px"><h2>Create Invoice</h2><div class="mtitle-sub">${esc(jobName(j))}</div>
    <div class="grid"><div class="field"><label class="req" for="siAmt">Invoice total</label>${moneyInput("siAmt", +j.amount ? j.amount : "", needAmt ? "autofocus" : "")}</div>
      <div class="field"><label class="req" for="siDate">Invoice date</label><input id="siDate" type="date" max="${todayISO()}" min="${esc(j.completed_on || "")}" value="${todayISO()}"></div></div>
    <div class="field"><span class="flabel">How are you giving it to them?</span>
      <div class="choices">
        <button type="submit" class="choice doit" data-how="done" data-busy="Saving…"><b>Already Given to Them</b><span>Mark it as invoiced only</span></button>
        <button type="submit" class="choice doit" data-how="print" data-busy="Saving…"><b>Print Invoice</b><span>Opens the invoice to print or hand over</span></button>
        ${c.phone && coarse && navigator.onLine ? `<button type="submit" class="choice doit" data-how="text" data-busy="Saving…"><b>Text Invoice…</b><span>Next you check the message with the invoice link, then tap Text to send it to ${esc(c.phone)}</span></button>` : ""}
        ${c.email && navigator.onLine ? `<button type="submit" class="choice doit" data-how="email" data-busy="${emailOff() ? "Opening Mail…" : "Sending…"}"><b>Email Invoice</b><span>${emailOff() ? `Opens Mail with the invoice, addressed to ${esc(c.email)}` : `To ${esc(c.email)}`}</span></button>` : ""}
      </div></div>
    <div class="hint">The job is marked invoiced and shows in Money Owed until it's paid.</div>
    <div class="modalfoot" data-keep><button class="btn" type="button" data-act="close">Cancel</button></div></div></form>`);
  $("siAmt").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("siDate").focus(); } });
  $("siForm").addEventListener("submit", async e => {
    e.preventDefault();
    const how = e.submitter?.dataset.how || "done";
    if (!navigator.onLine && (how === "text" || how === "email")) { toast(NEEDS_NET); return; }
    const pw = how === "print" ? window.open("", "_blank") : null; // open now, while it still counts as a tap, so it isn't blocked
    const amt = parseMoney(val("siAmt"));
    if (!check("siAmt", () => { const a = parseMoney(val("siAmt")); return a == null || Number.isNaN(a) || a <= 0 ? "Enter the invoice total, like 1250 or 1250.50." : a < +j.amount_paid ? `They've already paid ${money(j.amount_paid)}, so the total can't be less than that.` : ""; })) { if (pw) pw.close(); $("siAmt").focus(); return; }
    if (!dateRule("siDate", { required: true, min: j.completed_on, minLabel: "the day the work was done" })) { if (pw) pw.close(); return; }
    $("modal").querySelectorAll(".choice").forEach(b => { if (b !== e.submitter) b.disabled = true; });
    await busy(e.submitter, async () => {
      const row = { status: "invoiced", amount: amt, invoiced_on: val("siDate"), completed_on: j.completed_on || val("siDate") };
      // Text Invoice opens the Send Invoice sheet next; its "Invoice … / Undo" bar waits until that sheet closes, and
      // then says whether it went out (Text, Email or Copy tapped in that sheet) or not
      if (how === "text") toastHold = [];
      // a new invoice starts unsent (an old mark from an undone invoice doesn't count). Already Given to Them, Print
      // and Email are themselves the giving, so those mark it sent; Text waits for Text, Email or Copy in the sheet.
      const asInv = { ...j, status: "invoiced" }; markSent(asInv, how !== "text");
      const saved = await setStage(j, row, `Invoice created for ${jobRef(j)}. It's in Money Owed until it's paid.`, { status: "done", invoiced_on: null, amount: j.amount ?? null }, "Undo Invoice");
      const held = toastHold || []; toastHold = null;
      const flush = () => held.forEach(a => { const now = jobById(j.id); toast(now && invUnsent(now) ? String(a[0]).replace(/^Invoice created for .*?until it's paid\./, "Invoice made, not sent yet.") : a[0], a[1], a[2]); });
      if (!saved) { markSent(asInv, false); flush(); if (pw) pw.close(); $("modal").querySelectorAll(".choice").forEach(b => b.disabled = false); return; }
      await closeModal(true);
      const nj = jobById(j.id) || { ...j, ...row };
      if (how === "print") printHtml("Invoice - " + (c.name || ""), invoiceHtml(nj), INV_CSS, pw);
      if (how === "text") { if (!(await customerLink(nj, { onClose: flush }))) flush(); }
      if (how === "email") emailOrMailto(c.email, `Your invoice from ${S.account.name}: ${vehicleText(nj)}`, invoiceText(nj));
    });
  });
}
async function stageBack(j) {
  const idx = STAGES.findIndex(s => s.k === j.status); if (idx <= 0 || j.status === "paid") return;
  const prev = STAGES[idx - 1].k;
  const row = { status: prev }; if (j.status === "done") row.completed_on = null; if (j.status === "invoiced") row.invoiced_on = null;
  const fwd = { status: j.status }; if (j.status === "done") fwd.completed_on = j.completed_on; if (j.status === "invoiced") fwd.invoiced_on = j.invoiced_on;
  await setStage(j, row, `${jobRef(j)} is ${STAGE_IS[prev]} again.`, fwd, "Undo Move Back");
}
async function deleteJob(j) {
  if (openLien(j.id)) { await confirmBox({ title: "Close the Lien Case First", body: "This job has an open lien case. Open the lien case and tap Close Case, then you can delete the job.", ok: "OK", cancel: "" }); return; }
  const pays = jobPays(j).filter(p => !p.voided).length; const lien = S.liens.find(l => l.job_id === j.id);
  const extra = [pays ? `${plural(pays, "payment")} on it will be deleted too.` : "", lien ? "Its lien case is kept, but no longer linked to a job." : ""].filter(Boolean).join(" ");
  if (!(await confirmBox({ title: "Delete This Job?", body: `${esc(jobName(j))}. ${esc(extra)} This can't be undone.`, ok: "Delete Job", danger: true }))) return;
  const paths = jobPhotos(j).filter(p => p.path).map(p => p.path);
  const { error } = await sb.from("shop_jobs").delete().eq("id", j.id);
  if (error) return toast(friendly(error));
  if (paths.length) sb.storage.from("shop-photos").remove(paths);
  await reload(); go("jobs"); toast("Job deleted.");
}

// ================= PAYMENTS =================
// jobs a payment can go on: anything not paid yet (a job with no price gets its price asked first)
const payable = () => S.jobs.filter(j => j.status !== "paid" && (!(+j.amount > 0) || balance(j) > 0));
function payPick() {
  // invoiced jobs (money actually owed) first, oldest first; then finished work, cars in the shop, and estimates last
  const ORDER = { invoiced: 0, done: 1, in_progress: 2, estimate: 3 };
  const list = payable().sort((a, b) => (ORDER[a.status] ?? 9) - (ORDER[b.status] ?? 9) || (ageDays(b) ?? -1) - (ageDays(a) ?? -1));
  // only an invoice is "owed"; anything else says where the job stands
  const state = j => j.status === "invoiced" ? "owed" : j.status === "done" ? "work done · not invoiced" : j.status === "in_progress" ? "in shop" : j.approved_at ? "estimate · approved" : "estimate · not approved";
  const pickLabel = j => !(+j.amount > 0) ? `No price yet · ${state(j).replace(/^owed$/, "invoiced")}` : `${money(balance(j))} ${state(j)}`;
  if (!list.length) { toast(S.jobs.length ? "Every job is paid in full, so there's nothing to add a payment to." : "No invoices yet. Add a job first."); return; }
  openModal(`<h2>Add Payment</h2><div class="field"><label for="ppSearch">Which job is the payment for?</label><div class="clearable searchbox">${icon("search", "icon sglyph")}<input id="ppSearch" type="search" placeholder="Name, car or phone" autocomplete="off" data-nodirty><button class="clearx" type="button" id="ppClear" aria-label="Clear search text" hidden>${icon("xcircle")}</button></div></div>
    <div class="pickl" id="ppList">${list.map(j => `<button type="button" data-paypick="${j.id}" data-hay="${esc(jobName(j).toLowerCase() + " " + (cust(j.customer_id)?.phone || "").replace(/\D/g, ""))}"><span style="color:var(--label)">${esc(jobName(j))}</span><span class="num">${esc(pickLabel(j))}</span>${chev()}</button>`).join("")}</div>
    <div class="empty" id="ppNone" hidden>No jobs match. Try part of the name or the last 4 digits of the phone number.</div>`, { cancelOnly: true });
  const filt = () => { const q = val("ppSearch").toLowerCase(); const d = q.replace(/\D/g, ""); let n = 0; $("ppClear").hidden = !q;
    $("ppList").querySelectorAll("button").forEach(b => { const show = !q || b.dataset.hay.includes(q) || (d.length >= 3 && b.dataset.hay.includes(d)); b.hidden = !show; n += show; }); $("ppNone").hidden = n > 0; };
  $("ppSearch").addEventListener("input", filt);
  $("ppClear").addEventListener("click", () => { $("ppSearch").value = ""; filt(); $("ppSearch").focus(); });
}
// picked from the Add Payment list: Back (leading) returns to the list instead of Cancel; Esc or a swipe still cancels
function payBack() {
  const lead = $("modal").querySelector(".sh-lead"); if (!lead) return;
  lead.innerHTML = `<button class="btn plain shback" type="button" data-act="pay-back">${icon("back")}Back</button>`;
  lead.firstElementChild.setAttribute("aria-label", "Back to the job list");
}
function payModal(j, opts = {}) {
  const deposit = ["estimate", "in_progress"].includes(j.status);
  if (!(+j.amount > 0)) {
    openModal(`<form id="pfAmtForm" novalidate><div style="display:grid;gap:18px"><h2>Add Price</h2><div class="mtitle-sub">${esc(jobName(j))}</div><div class="hint">Enter the full price of the job first, so the app knows what's left to pay.</div>
      <div class="field"><label class="req" for="pfTotal">Price of the job</label>${moneyInput("pfTotal")}</div>
      <div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit">Next</button></div></div></form>`);
    if (opts.fromPick) payBack();
    gateSave([{ id: "pfTotal", ok: () => !!val("pfTotal"), msg: "Enter the price, like 1250 or 1250.50." }]);
    $("pfAmtForm").addEventListener("submit", async e => {
      e.preventDefault(); const t = parseMoney(val("pfTotal"));
      if (!check("pfTotal", () => { const x = parseMoney(val("pfTotal")); return x == null || Number.isNaN(x) || x <= 0 ? "Enter the price, like 1250 or 1250.50." : ""; })) return;
      await busy(e.submitter, async () => { const r = await jobUpdate(j, { amount: t }); if (r.error) return toast(friendly(r.error)); if (!r.queued) await reload(); await closeModal(true); payModal(jobById(j.id), opts); });
    });
    return;
  }
  const bal = balance(j); let method = "";
  // after a part payment the button fills in what's still owed, and says so
  const fillLabel = +j.amount_paid > 0 && bal < +j.amount ? "Fill In Amount Owed" : "Fill In Full Amount";
  openModal(`<form id="pfForm" novalidate><div style="display:grid;gap:18px"><h2>Add Payment</h2>
    <div class="mtitle-sub">${esc(jobName(j))} · ${deposit ? `<b class="num">${money(bal)}</b> owed on the price of <span class="num">${money(j.amount)}</span>. Not invoiced yet, so a payment now counts as a deposit.` : `<b class="num">${money(bal)}</b> still owed (total <span class="num">${money(j.amount)}</span>)`}</div>
    <div class="field"><label class="req" for="pfAmt">Amount paid</label>
      <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start"><div style="flex:1 1 10rem;display:grid;gap:6px;min-width:0">${moneyInput("pfAmt", "", 'aria-describedby="pfLeft"')}<div class="fmsg" id="pfAmt-err" role="alert"></div><div class="hint" id="pfLeft" aria-live="polite"></div></div><button class="btn" type="button" id="pfAll"><span class="tok nowrap">${fillLabel}</span> · ${money(bal)}</button></div></div>
    <div class="field"><span class="flabel req" id="pfHowL">Paid with</span><div class="chips" role="radiogroup" aria-labelledby="pfHowL" id="pfHow">${Object.entries(METHODS).map(([k, t]) => `<button type="button" class="chipbtn" role="radio" data-method="${k}" aria-checked="false"><span class="ck">${icon("check")}</span>${t}</button>`).join("")}</div><div class="fmsg" id="pfHowMsg" role="alert"></div></div>
    <div class="grid"><div class="field"><label class="req" for="pfDate">Paid on</label><input id="pfDate" type="date" max="${todayISO()}" value="${todayISO()}"></div>
      <div class="field"><label for="pfNote">Note <span class="opt">(optional)</span></label><input id="pfNote" placeholder="Check # or claim #"></div></div>
    <div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit">Save</button></div></div></form>`);
  if (opts.fromPick) payBack();
  gateSave([{ id: "pfAmt", ok: () => !!val("pfAmt"), msg: `Enter the amount paid, like 250 or 250.50, or tap ${fillLabel}.` },
    { id: "pfHow", focus: "pfHow", ok: () => !!method, show: () => { $("pfHowMsg").innerHTML = `${icon("exclam")}<span>Pick how they paid: cash, card, check, insurance or other.</span>`; $("pfHow").closest(".field").classList.add("invalid"); }, clear: () => { $("pfHowMsg").textContent = ""; $("pfHow").closest(".field").classList.remove("invalid"); } },
    pickDate("pfDate")]);
  // under the amount, as you type: what's left after this payment, or that it pays the job in full
  const upd = () => { const a = parseMoney(val("pfAmt")); const el = $("pfLeft");
    el.innerHTML = !(a > 0) || Number.isNaN(a) || a > bal + 0.005 ? "" : Math.abs(a - bal) < 0.005
      ? `${icon("checkcircle")}<span>${deposit ? "Covers the full price. The job is marked paid once the work is done." : "Pays the job in full. It's marked paid."}</span>`
      : `<span><b class="num">${money(Math.round((bal - a) * 100) / 100)}</b> will still be owed</span>`;
    el.classList.toggle("full", Math.abs((a || 0) - bal) < 0.005); };
  $("pfAmt").addEventListener("input", upd);
  $("pfAll").addEventListener("click", () => { $("pfAmt").value = moneyVal(bal); fieldErr("pfAmt", ""); modalDirty = true; upd(); });
  $("modal").querySelectorAll("[data-method]").forEach(b => b.addEventListener("click", () => { method = b.dataset.method; $("pfHowMsg").textContent = ""; b.closest(".field").classList.remove("invalid"); modalDirty = true; $("modal").querySelectorAll("[data-method]").forEach(x => x.setAttribute("aria-checked", x === b)); }));
  $("pfForm").addEventListener("submit", async e => {
    e.preventDefault(); let ok = true;
    const a = parseMoney(val("pfAmt"));
    ok = check("pfAmt", () => { const x = parseMoney(val("pfAmt"));
      return x == null || Number.isNaN(x) || x <= 0 ? `Enter the amount paid, like 250 or 250.50, or tap ${fillLabel}.`
        : x > bal ? `That's more than the ${money(bal)} owed. If the price went up, edit the job's price first.` : ""; }) && ok;
    if (!method) { $("pfHowMsg").innerHTML = `${icon("exclam")}<span>Pick how they paid: cash, card, check, insurance or other.</span>`; ok = false; }
    if (!dateRule("pfDate", { required: true })) ok = false;
    if (!ok) return;
    await busy(e.submitter, async () => {
      const wasLien = !!openLien(j.id);
      const row = { id: uuid(), job_id: j.id, account_id: S.account.id, amount: a, paid_on: val("pfDate"), method, note: val("pfNote") };
      let queued = !navigator.onLine || j._pending;
      if (!queued) { const { error } = await sb.from("shop_payments").insert(row); if (error && !isNetErr(error)) return toast(friendly(error)); if (error) queued = true; }
      let qid = null;
      if (queued) { try { const it = { type: "pay", row }; await enqueue(it); qid = it.qid; saveSnapshot(); } catch (ex) { return toast("Unable to save on this device: " + friendly(ex)); } }
      else await reload();
      await closeModal(true); route(true);
      const nj = jobById(j.id);
      const left = nj ? balance(nj) : 0;
      const from = `${money(a)} from ${firstName(j)} saved.`;
      toast((nj?.status === "paid" ? (wasLien && !queued ? `${from} Paid in full, so the lien case closed. Print the release from the lien case.` : `${from} ${jobRef(j)} is paid in full.`) : `${from} ${money(left)} still owed.`) + (queued ? " It uploads when you're online." : ""),
        { label: "Undo Payment", run: () => queued ? unqueue(qid, async () => { await reload(); return voidPayment(row.id, true); }) : voidPayment(row.id, true) }, { ok: true, jobId: j.id });
    });
  });
}
async function voidPayment(id, skipConfirm) {
  const pm = S.payments.find(p => p.id === id); if (!pm) return;
  if (!skipConfirm && !(await confirmBox({ title: `Void ${money(pm.amount)} Payment?`, body: "It stays in the history, crossed out, and the amount is owed again.", ok: "Void Payment", danger: true }))) return;
  const { error } = await sb.from("shop_payments").update({ voided: true }).eq("id", id);
  if (error) return toast(friendly(error));
  await reload(); route(true);
  if (skipConfirm) return toast("Payment undone.");
  const vj = jobById(pm.job_id);
  toast(`Payment from ${vj ? firstName(vj) : "them"} voided. To enter the right amount, tap Add Payment.`, vj && vj.status !== "paid" && balance(vj) > 0 ? { label: "Add Payment…", run: () => payModal(vj) } : null, { jobId: pm.job_id });
}

// ---- email (Resend via the shop-email function; falls back to the phone's mail app) ----
// once the shop's email turns out not to be set up, buttons say they open the Mail app (remembered on this device)
const EMAIL_OFF_KEY = "dab.emailoff";
const emailOff = () => { try { return localStorage.getItem(EMAIL_OFF_KEY) === "1"; } catch (e) { return false; } };
const setEmailOff = on => { try { if (on) localStorage.setItem(EMAIL_OFF_KEY, "1"); else localStorage.removeItem(EMAIL_OFF_KEY); } catch (e) { /* blocked */ } };
async function sendEmail(to, subject, text) {
  const { error } = await sb.functions.invoke("shop-email", { body: { to, subject, text } });
  if (!error) { setEmailOff(false); return { ok: true }; }
  let msg = error.message || "";
  try { const b = await error.context?.json?.(); if (b?.error) msg = b.error; } catch (e) { /* not JSON */ }
  if (/not_configured/.test(msg) || /404|not found/i.test(msg)) { setEmailOff(true); return { notConfigured: true }; }
  throw new Error(msg);
}
async function emailOrMailto(to, subject, text) {
  try { const r = await sendEmail(to, subject, text); if (r.ok) { toast(`Emailed to ${to}.`, null, { ok: true }); return true; } }
  catch (ex) { toast(friendly(ex) + " Opening your email app instead."); }
  location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  return false;
}

// ---- estimate / invoice / receipt ----
const docKind = j => j.status === "estimate" ? "Estimate" : j.status === "paid" ? "Receipt" : "Invoice";
// an "invoice" for work that hasn't been invoiced yet is only a preview: marked DRAFT, never dated or numbered
const isDraftDoc = j => ["in_progress", "done"].includes(j.status);
// the date printed on a document comes from the job, so a reprint or the emailed copy always shows the same day:
// estimates from when the job was made, invoices from the invoice date, receipts from the day it was paid in full
const localDay = x => { const d = new Date(x); if (Number.isNaN(+d)) return null; return K.D(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`); };
function docDate(j) {
  const day = x => !x ? null : /^\d{4}-\d{2}-\d{2}$/.test(String(x)) ? K.D(String(x)) : localDay(x);
  let d = null;
  if (j.status === "estimate") d = day(j.created_at);
  else if (j.status === "paid") d = day(j.paid_on) || day(jobPays(j).filter(p => !p.voided && p.paid_on).map(p => p.paid_on).sort().at(-1));
  else if (j.status === "invoiced") d = day(j.invoiced_on);
  return d || K.TODAY;
}
// the document number stays the job's ID slice: there is no stored sequence, and a number derived from dates or order
// could change after an undo or a same-day edit, which would no longer match copies already handed out
const docNo = j => isDraftDoc(j) ? "" : String(j.id).slice(0, 8).toUpperCase();
// an estimate's price holds for 30 days from the estimate date; the customer page states the same date
const estGoodUntil = j => K.addDays(docDate(j), 30);
const estTerms = j => `${j.approved_at ? `Approved${j.approved_name ? " by " + j.approved_name : ""} on ${K.longFmt(localDay(j.approved_at))}.` : `This price is good until ${K.longFmt(estGoodUntil(j))}.`} If we find hidden damage during the repair, we'll call you before doing anything extra.`;
function invoiceText(j) {
  const c = cust(j.customer_id) || {}; const v = j.vehicle || {}; const ins = j.insurance || {}; const a = S.account;
  const isEst = j.status === "estimate"; const pays = jobPays(j).filter(p => !p.voided);
  const L = [];
  L.push(a.name.toUpperCase(), a.address, a.phone, "", isDraftDoc(j) ? "DRAFT INVOICE  ·  not sent yet" : `${docKind(j).toUpperCase()}  ·  ${K.longFmt(docDate(j))}${docNo(j) ? "  ·  No. " + docNo(j) : ""}`, "");
  L.push("Customer:  " + (c.name || "—")); if (c.address) L.push("           " + c.address); if (c.phone) L.push("           " + c.phone);
  L.push("", "Vehicle:   " + (vehicleText(j) || "—")); if (v.vin) L.push("VIN:       " + v.vin); if (v.plate) L.push("Plate:     " + v.plate);
  if (ins.insurer || ins.claim) L.push("", "Insurance: " + [ins.insurer, ins.claim && "Claim #" + ins.claim].filter(Boolean).join(" · "));
  L.push("", "Work:      " + (workText(j) || "—")); if (j.description) L.push(j.description);
  L.push("", "—".repeat(36));
  L.push(`${isEst ? "Estimate total" : "Total"}:  ${+j.amount ? money(j.amount) : "to be determined"}`);
  if (pays.length) pays.forEach(p => L.push(`Paid ${K.fmt(K.D(p.paid_on))} (${METHODS[p.method]}):  ${money(p.amount)}`));
  if (!isEst && +j.amount) L.push(`${isDraftDoc(j) ? "Balance" : "BALANCE DUE"}:  ${money(balance(j))}`);
  L.push("—".repeat(36), "", isEst ? estTerms(j) : (balance(j) > 0 ? `Please pay at the shop or call ${a.phone}.` : "Paid in full. Thank you."), "", "Thank you for choosing " + a.name + ".");
  return L.join("\n");
}
function invoiceHtml(j) {
  const c = cust(j.customer_id) || {}; const v = j.vehicle || {}; const ins = j.insurance || {}; const a = S.account;
  const isEst = j.status === "estimate"; const pays = jobPays(j).filter(p => !p.voided);
  // a claim number or phone number never splits across lines on the printed page either ({ nb: text } stays whole)
  const lines = (...xs) => xs.filter(Boolean).map(x => x.nb ? `<span class="nw">${esc(x.nb)}</span>` : esc(x)).join("<br>");
  const nb = t => t ? { nb: t } : "";
  return `<div class="inv">
    <div class="ihead"><div><div class="ibrand">${esc(a.name.toUpperCase())}</div><div>${lines(a.address, nb(a.phone))}</div></div>
      <div class="imeta">${isDraftDoc(j) ? `<div class="ikind">DRAFT INVOICE</div><div style="color:#545D69">Not sent yet</div>` : `<div class="ikind">${docKind(j).toUpperCase()}</div><div>${esc(K.longFmt(docDate(j)))}</div>${docNo(j) ? `<div style="color:#545D69">No. ${esc(docNo(j))}</div>` : ""}`}</div></div>
    <div class="icols">
      <div><div class="ilbl">${isEst ? "Prepared for" : "Customer"}</div>${lines(c.name || "—", c.address, nb(c.phone), c.email)}</div>
      <div><div class="ilbl">Vehicle</div>${lines(vehicleText(j), v.vin && "VIN " + v.vin, v.plate && "Plate " + v.plate)}</div>
      ${ins.insurer || ins.claim ? `<div><div class="ilbl">Insurance</div>${lines(ins.insurer, ins.claim && nb("Claim #" + ins.claim), ins.adjuster && "Adjuster " + ins.adjuster)}</div>` : ""}
    </div>
    <table><thead><tr><th>Work</th><th class="r">Amount</th></tr></thead>
      <tbody><tr><td><b>${esc(workText(j) || "Repair")}</b>${j.description ? `<div style="color:#4B5563">${esc(j.description)}</div>` : ""}</td><td class="r">${+j.amount ? money(j.amount) : "To be determined"}</td></tr></tbody></table>
    <div class="itot"><div><span>${isEst ? "Estimate total" : "Total"}</span><span>${+j.amount ? money(j.amount) : "To be determined"}</span></div>
      ${pays.map(p => `<div style="color:#4B5563"><span>Paid ${esc(K.fmt(K.D(p.paid_on)))} · ${esc(METHODS[p.method] || "")}</span><span>−${money(p.amount)}</span></div>`).join("")}
      ${!isEst && +j.amount ? `<div class="idue"><span>${isDraftDoc(j) ? "Balance" : balance(j) > 0 ? "Balance due" : "Paid in full"}</span><span>${money(balance(j))}</span></div>` : ""}</div>
    <div class="inote">${esc(isDraftDoc(j) ? "Draft. This becomes the invoice when you tap Create Invoice and pick the invoice date." : isEst ? estTerms(j) : balance(j) > 0 ? `Please pay at the shop or call ${a.phone}. Thank you for choosing ${a.name}.` : `Paid in full. Thank you for choosing ${a.name}.`)}</div>
  </div>`;
}
const INV_CSS = `.nw{white-space:nowrap}body{margin:0;font:.875rem/1.5 "Work Sans",system-ui,-apple-system,Arial,sans-serif;color:#1a1f26}.inv{max-width:7.2in;margin:0 auto;padding:.2in 0;border-top:6px solid #0F2740}.ihead{display:flex;justify-content:space-between;gap:16px;padding-top:14px}.ibrand{font:400 1.75rem/1 "Bebas Neue",Impact,sans-serif;letter-spacing:.06em;color:#0f2740}.imeta{text-align:right}.ikind{font:400 1.75rem/1 "Bebas Neue",Impact,sans-serif;letter-spacing:.05em;color:#545D69}.icols{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin:22px 0}.ilbl{font-size:.6875rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#545D69;margin-bottom:2px}table{width:100%;border-collapse:collapse;margin:6px 0 14px}th{text-align:left;font-size:.6875rem;letter-spacing:.1em;text-transform:uppercase;color:#545D69;border-bottom:2px solid #1a1f26;padding:6px 0}td{padding:10px 0;border-bottom:1px solid #e3e6ea;vertical-align:top}.r{text-align:right;white-space:nowrap;padding-left:16px}.inv{overflow-wrap:break-word}.itot{margin-left:auto;width:300px;display:grid;gap:4px}.itot div{display:flex;justify-content:space-between;gap:16px}.idue{border-top:2px solid #1a1f26;padding-top:8px;margin-top:4px;font-size:1.2rem;font-weight:700}.inote{margin-top:22px;color:#4b5563;font-size:.8125rem}@page{margin:.6in}`;
// every print window: sized for the phone, and on screen only a Close button at the top (the app opened the window,
// so it can close it). The button is hidden on paper, so the printout is unchanged.
const PW_VIEWPORT = `<meta name="viewport" content="width=device-width, initial-scale=1">`;
const PW_CLOSE = `<div class="pw-close" style="white-space:normal"><button type="button" onclick="window.close()">Close</button></div>`;
const PW_CLOSE_CSS = `.pw-close{position:sticky;top:0;z-index:9;display:flex;justify-content:flex-end;padding:8px;margin:0 0 8px}.pw-close button{font:600 17px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;min-height:44px;min-width:88px;padding:10px 18px;border-radius:12px;border:1px solid #c7c7cc;background:#fff;color:#111;cursor:pointer}@media print{.pw-close{display:none!important}}`;
function printHtml(title, body, css, win) {
  const w = win || window.open("", "_blank");
  if (!w) { toast("The print window was blocked. Allow pop-ups for daleskc.com, then try again."); return; }
  { const d = document.createElement("div"); d.innerHTML = body; keepTokens(d); body = d.innerHTML; } // numbers, money and dates stay on one line on paper too
  w.document.write(`<!doctype html><html><head><meta charset="utf-8">${PW_VIEWPORT}<title>${esc(title)}</title><style>@font-face{font-family:"Bebas Neue";src:url("${new URL("fonts/bebas-neue.woff2", location.href).href}") format("woff2");font-display:swap}@font-face{font-family:"Work Sans";src:url("${new URL("fonts/work-sans.woff2", location.href).href}") format("woff2");font-weight:400 700;font-display:swap}.nowrap{white-space:nowrap}${css}${PW_CLOSE_CSS}</style></head><body>${PW_CLOSE}${body}</body></html>`);
  w.document.close(); w.focus();
  // print once the brand fonts have loaded, so the heading isn't printed in a fallback font
  let done = false; const go = () => { if (done) return; done = true; try { w.print(); } catch (e) { /* window closed */ } };
  const whenFonts = () => { try { (w.document.fonts ? w.document.fonts.ready : Promise.resolve()).then(() => setTimeout(go, 150)); } catch (e) { go(); } };
  if (w.document.readyState === "complete") whenFonts(); else w.addEventListener("load", whenFonts);
  setTimeout(go, 3000);
}
const LETTER_CSS = `body{font:1rem/1.6 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#111;max-width:7in;margin:0.8in auto;white-space:pre-wrap}@page{margin:0.7in}@media print{body{margin:0}}.kvl{display:grid;grid-template-columns:max-content minmax(0,1fr);column-gap:1em;white-space:normal}.kvl .v{white-space:pre-wrap}.nb{white-space:nowrap}`;
// a letter's label/value lines ("Claimant:          Dale's Auto Body", "To: name" with lines indented under it) are
// lined up with spaces in the plain text (for Copy Text). On screen and on paper they are a two-column grid instead,
// so the values line up in any font. The wording is the letter's own; only the spacing changes.
function letterHtml(text, phHtml) {
  const lines = String(text).split("\n"); const items = [];
  const kvRe = /^([A-Z][A-Za-z .'/]{0,24}:)( +)(\S.*)$/; const cont = l => /^ {3,}\S/.test(l || "");
  for (let i = 0; i < lines.length;) {
    const m = lines[i].match(kvRe);
    if (m && (m[2].length >= 2 || cont(lines[i + 1]))) {
      const rows = [];
      while (i < lines.length) {
        const mm = lines[i].match(kvRe);
        if (mm && (mm[2].length >= 2 || cont(lines[i + 1]) || rows.length)) { rows.push([mm[1], [mm[3]]]); i++; }
        else if (rows.length && cont(lines[i])) { rows[rows.length - 1][1].push(lines[i].trim()); i++; }
        else break;
      }
      items.push(rows);
    } else items.push(lines[i++]);
  }
  // phone numbers stay whole on paper too
  const f = t => phHtml(esc(t)).replace(/\(\d{3}\) \d{3}-\d{4}/g, m => `<span class="nb">${m}</span>`);
  return items.map((it, k) => typeof it === "string" ? f(it) + (k < items.length - 1 ? "\n" : "")
    : `<div class="kvl">${it.map(([l, v]) => `<span class="k">${f(l)}</span><span class="v">${f(v.join("\n"))}</span>`).join("")}</div>`).join("");
}
function printText(title, text) { printHtml(title, esc(text), LETTER_CSS); }
function invoiceModal(j) {
  const c = cust(j.customer_id) || {}; const draft = isDraftDoc(j); const kind = draft ? "Draft" : docKind(j);
  openModal(`<h2>${draft ? "Preview Invoice" : kind}</h2>
    ${draft ? `<div class="notice"><div class="ni">${icon("doc")}<span>This is a preview. Nothing has been sent. It becomes the invoice when you tap Create Invoice.</span></div></div>` : ""}
    ${!+j.amount ? `<div class="notice"><div class="ni">${icon("warn")}<span>This job has no price yet.</span></div><div><button class="btn sm" type="button" data-act="edit-job" data-id="${j.id}">Add Price…</button></div></div>` : ""}
    <div class="invwrap">${invoiceHtml(j)}</div>
    ${c.email || draft ? "" : `<div class="hint">To email it, add ${esc(c.name ? c.name.split(" ")[0] + "'s" : "the customer's")} email on ${c.id ? `<a href="#customer/${esc(c.id)}" data-act="close">their customer screen</a>` : "their customer screen"}.</div>`}
    <div class="modalfoot">
      ${c.email && !draft ? `<button class="btn" type="button" data-act="email-invoice" data-id="${j.id}" data-busy="${emailOff() ? "Opening Mail…" : "Sending…"}">${icon("mail")}${emailOff() ? `Email ${kind} in Mail` : `Email ${kind}`}</button>` : ""}
      <button class="btn primary" type="button" data-act="print-invoice" data-id="${j.id}">${icon("print")}Print ${kind}</button></div>`);
}

// ---- backups ----
function csvDownload(name, rows) {
  const cell = v => { const t = v == null ? "" : String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const text = "﻿" + rows.map(r => r.map(cell).join(",")).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function backup(kind) {
  const d = todayISO();
  if (kind === "jobs") csvDownload(`dales-jobs-${d}.csv`, [["Customer", "Phone", "Year", "Make", "Model", "VIN", "Plate", "Work", "Stage", "Total", "Paid", "Owed", "Work done", "Invoiced", "Paid in full", "Insurer", "Claim #", "Created"],
    ...S.jobs.filter(j => !j._pending).map(j => { const c = cust(j.customer_id) || {}; const v = j.vehicle || {}; const i = j.insurance || {};
      return [c.name, c.phone, v.year, v.make, v.model, v.vin, v.plate, j.title, STAGE_LABEL[j.status], j.amount, j.amount_paid, balance(j), j.completed_on, j.invoiced_on, j.paid_on, i.insurer, i.claim, (j.created_at || "").slice(0, 10)]; })]);
  if (kind === "customers") csvDownload(`dales-customers-${d}.csv`, [["Name", "Phone", "Email", "Address", "Notes", "Jobs", "Owes"],
    ...S.customers.filter(c => !c._pending).map(c => { const js = S.jobs.filter(j => j.customer_id === c.id); return [c.name, c.phone, c.email, c.address, c.notes, js.length, js.filter(owes).reduce((a, j) => a + balance(j), 0)]; })]);
  if (kind === "payments") csvDownload(`dales-payments-${d}.csv`, [["Date", "Customer", "Car", "Amount", "How", "Note", "Undone"],
    ...S.payments.map(p => { const j = jobById(p.job_id) || {}; return [p.paid_on, cust(j.customer_id)?.name, j.id ? vehicleText(j) : "", p.amount, METHODS[p.method], p.note, p.voided ? "yes" : ""]; })]);
  toast("Downloading. Open it with Excel, Numbers or Google Sheets.");
}

// ---- customer link (view the estimate or invoice, approve the estimate) ----
const linkUrl = tok => `${location.origin}${location.pathname.replace(/[^/]*$/, "")}estimate.html?t=${tok}`;
async function customerLink(j, opts = {}) {
  let link = S.links.find(l => l.job_id === j.id && l.active);
  const hadLink = !!link; // Turn Off Link is offered only for a link that existed before this sheet opened
  if (!link) {
    const b = new Uint8Array(24); crypto.getRandomValues(b);
    const token = [...b].map(x => x.toString(16).padStart(2, "0")).join("");
    const { data, error } = await sb.from("shop_job_links").insert({ token, account_id: S.account.id, job_id: j.id }).select().single();
    if (error) { toast(friendly(error)); return false; }
    S.links.unshift(data); link = data;
    route(true); // the job screen underneath now says "Link made …"
  }
  const c = cust(j.customer_id) || {}; const url = linkUrl(link.token); const isEst = j.status === "estimate";
  const msg = `Hi ${(c.name || "").split(" ")[0] || "there"}, this is ${S.account.name}. Here's ${isEst ? "the estimate" : "your invoice"} for your ${vehicleText(j)}: ${url}`;
  const word = isEst ? "Estimate" : "Invoice";
  const canText = c.phone && coarse;
  // one layout for every send sheet (Send Estimate, Send Invoice, Send Reminder): the message, then the ways to send
  // under it, best first (Text, filled), then Email, then Copy Message. Here Preview Customer Page comes just above
  // them, since you look before you send; a small Turn Off Link (only for a link that was already out) is last.
  openModal(`<div style="display:grid;gap:16px"><h2>Send ${word}</h2>
    <div class="hint">${isEst ? "They can see the estimate and photos, and tap Approve." : "They can see the work and what they still owe."} Only people with this link can open it.</div>
    <div class="field"><label for="lnkText">Message <span class="opt">(you can change it)</span></label><textarea class="copybox" id="lnkText">${esc(msg)}</textarea></div>
    ${hadLink ? linkStatusHtml(j) : ""}
    <div class="sendbtns">
      <div class="preview"><a class="linkbtn" href="${esc(url)}&amp;preview=1" target="_blank" rel="noopener" data-act="link-preview" data-id="${j.id}">${icon("eye")}Preview Customer Page</a><div class="hint">Opens the page your customer sees. Previewing doesn't count as them opening it.</div></div>
      ${sendButtons({ phone: canText && c.phone, email: c.email, attr: `data-act="link-send" data-id="${j.id}"`, how: "data-how" })}</div>
    ${hadLink ? `<div class="linkoff"><button class="linkbtn destructive" type="button" data-act="link-off" data-id="${j.id}">Turn Off Link…</button><span class="hint">The link stops working. You can send a new one anytime.</span></div>` : ""}</div>`, { onClose: opts.onClose });
  growAll(); requestAnimationFrame(growAll);
  return true;
}
// the send buttons shared by every send sheet: Text (with the number) first, then Email, then Copy Message.
// The first one shown is the filled button.
function sendButtons({ phone, email, attr, how }) {
  const b = [phone && [`sms`, `${icon("message")}Text ${esc(phone)}`, ""], email && [`email`, `${icon("mail")}${emailOff() ? "Open in Mail" : "Email"}`, ` data-busy="Sending…"`], [`copy`, `Copy Message`, ""]].filter(Boolean);
  return b.map(([k, label, extra], i) => `<button class="btn ${i === 0 ? "primary" : ""}" type="button" ${attr} ${how}="${k}"${extra}>${label}</button>`).join("");
}
// what the customer page shows, built from what's on this device, so a preview doesn't call the server
// (which would mark the link as opened by the customer)
// (no document number: the live page doesn't show one, so the preview matches it exactly)
async function previewPayload(j) {
  const c = cust(j.customer_id) || {}; const a = S.account || {}; const ins = j.insurance || {};
  const photos = []; for (const p of jobPhotos(j)) { const u = await photoSrc(p).catch(() => ""); if (u) photos.push(u); }
  return { preview: true, at: Date.now(), job: { status: j.status, car: vehicleText(j), vin: j.vehicle?.vin || "", title: j.title || "", description: j.description || "", amount: +j.amount || 0,
      paid: +j.amount_paid || 0, balance: balance(j), created_at: j.created_at, invoiced_on: j.invoiced_on, paid_on: j.paid_on, approved_at: j.approved_at, approved_name: j.approved_name, insurer: ins.insurer || "", claim: ins.claim || "" },
    customer: { first: (c.name || "").split(" ")[0] }, shop: { name: a.name, phone: a.phone, address: a.address }, photos };
}
// the tab is opened during the tap (so it isn't blocked as a pop-up), then pointed at the page once the preview is ready
async function linkPreview(j, a) {
  const href = a.href; const tok = new URL(href).searchParams.get("t");
  const w = window.open("", "_blank");
  try { const d = await previewPayload(j); Object.keys(localStorage).filter(k => k.startsWith("dab.preview.")).forEach(k => localStorage.removeItem(k)); localStorage.setItem("dab.preview." + tok, JSON.stringify(d)); } catch (ex) { /* storage blocked: the page loads from the server instead */ }
  if (w) { try { w.opener = null; } catch (ex) { /* fine */ } w.location.href = href; }
  else toast("The preview tab was blocked. Allow pop-ups for daleskc.com, then try again.");
}
async function linkSend(how, j, btn) {
  const c = cust(j.customer_id) || {}; const text = plainText($("lnkText").value); modalDirty = false;
  // tapping Text, Email or Copy Message is what counts as sending it (the job screen and Today change now)
  if (["sms", "email", "copy"].includes(how)) { markSent(j); route(true); }
  if (how === "copy") { try { await navigator.clipboard.writeText(text); toast("Message copied. Paste it into a text or email.", null, { ok: true }); } catch { $("lnkText").select(); toast((coarse ? "Message selected. Tap Copy in the menu that appears." : "Message selected. Copy it with Ctrl+C or Command-C.")); } }
  if (how === "sms") location.href = `sms:${(c.phone || "").replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(text)}`;
  if (how === "email") await busy(btn, () => emailOrMailto(c.email, `${j.status === "estimate" ? "Your estimate" : "Your invoice"} from ${S.account.name}`, text));
}
async function linkOff(j) {
  if (!(await confirmBox({ title: "Turn Off This Link?", body: "Anyone who has it won't be able to open it anymore. You can send a new link anytime.", ok: "Turn Off", danger: true }))) return;
  const { error } = await sb.from("shop_job_links").update({ active: false }).eq("job_id", j.id).eq("active", true);
  if (error) return toast(friendly(error));
  markSent(j, false); await closeModal(true); await reload(); route(true); toast("Link turned off.");
}

// ---- help ----
const HELP = [
  ["A car comes in", "Tap Add Job. Pick Estimate or In Shop, type the customer's name and the car, take a photo if you like, and tap Save."],
  ["You finish the work", "Open the job and tap Mark Work Done."],
  ["You give them the invoice", "Tap Create Invoice. Check the total, then pick Print Invoice, Text Invoice, Email Invoice or Already Given to Them."],
  ["They pay", "Tap Add Payment, type what they paid (or tap Fill In Full Amount), pick cash, card or check, and tap Save. When it's all paid, the job is marked paid by itself."],
  ["Send the estimate to a customer", "Open the job and tap Send Estimate. They can see it with the photos and tap Approve on their phone."],
  ["Someone hasn't paid", "Today reminds you. Tap Send Reminder, then Text, Email or Copy Message. That logs the reminder, so Today waits a week before reminding you again. If they still haven't paid after 30 days, open the job and tap Start Lien Case. It shows you each step, one at a time."],
  ["You made a mistake", "After most changes, a note with an Undo button appears right where you made the change. On a job, tap Edit to fix the name, the car or the price. Payments can be voided."],
  ["No internet", "You can still add jobs and photos, add payments, and move jobs along. A note at the top says they're saved on this device. They upload when the internet is back."],
  ["Find someone fast", "Tap the search box at the top of Jobs or Customers (or the magnifying glass, or press / on a computer) and type a name, phone number, car, plate or VIN."],
  ["Make the text bigger", "Go to Settings and turn on Larger Text. The iPhone's own text size (Settings, Display & Brightness, Text Size) works too."],
  ["Where are lien cases?", "Tap Money at the bottom of the screen, then Lien Cases."]
];
const helpWho = () => ({ name: S.account?.help_name || "Dale Jr.", phone: S.account?.help_phone || "" });
function renderHelp() {
  const h = helpWho(); const tel = h.phone.replace(/[^\d+]/g, "");
  $("main").innerHTML = `<div class="pagehead"><h1 class="sr">Help</h1><p class="lede">How to use Shop Portal.</p></div>
    <div class="nextcard"><p class="eyebrow">Who to Call for Help</p><div class="title3">Call or text ${esc(h.name)}</div>
      ${tel ? `<div class="row2"><a class="btn primary big" href="tel:${esc(tel)}">${icon("phone")}Call ${esc(h.name.split(" ")[0])}</a><a class="btn big" href="sms:${esc(tel)}">${icon("message")}Text ${esc(h.name.split(" ")[0])}</a></div><div class="hint selectable">${esc(h.phone)}</div>` : `<div class="hint">${esc(h.name)} set this up and can help with anything.</div>${S.isOwner ? `<div><button class="btn" type="button" data-act="edit-help">Add Phone Number…</button></div>` : ""}`}</div>
    <section class="group"><h2 class="ghead">How To</h2><div class="todo">${HELP.map(([t, d]) => `<div class="task"><div class="t"><span>${esc(t)}</span></div><div class="s">${esc(d)}</div></div>`).join("")}</div></section>
    <div><button class="btn" type="button" data-act="print-help">${icon("print")}Print Help</button></div>`;
}

// ---- reminders ----
function reminderText(j) {
  const c = cust(j.customer_id) || {}; const a = ageDays(j) ?? 0; const first = (c.name || "").split(" ")[0] || "there";
  const what = vehicleText(j), amt = money(balance(j)), shop = S.account.name, phone = S.account.phone || "the shop";
  // a job with an open lien case gets a plain balance note: the lien letters are the formal notice, so no threat here
  if (openLien(j.id)) return `Hi ${first}, this is ${shop}. The ${amt} balance for your ${what} is still open. Please call ${phone} so we can work it out.`;
  if (a <= 30) return `Hi ${first}, this is ${shop}. Just a friendly reminder that ${amt} is still open for your ${what}. You can pay at the shop or call us at ${phone}. Thank you!`;
  if (a <= 60) return `Hi ${first}, ${shop} here. Your balance of ${amt} for the ${what} has been open ${a} days. Please call ${phone} this week to pay or set up a plan.`;
  return `Hi ${first}, this is ${shop}. The ${amt} balance for your ${what} has been open ${a} days. If we can't settle it soon, we'll have to start the Kansas lien process. Please call ${phone} right away so we can work it out.`;
}
// a phone number in a generated message stays on one line in the message box: a no-break space and a no-break
// hyphen inside the number. Everything sent or copied gets plain characters back, so a text message stays plain
// (and the phone's number detection still works).
const nbPhone = t => String(t).replace(/\((\d{3})\) (\d{3})-(\d{4})/g, "($1)\u00a0$2\u2011$3");
const plainText = t => String(t).replace(/\u2011/g, "-").replace(/\u00a0/g, " ");
function remindModal(j) {
  const c = cust(j.customer_id) || {}; const text = nbPhone(reminderText(j));
  const canText = c.phone && coarse;
  openModal(`<h2>Send Reminder</h2>
    <div class="mtitle-sub">${esc(c.name || "No customer")}${c.phone ? " · " + esc(c.phone) : ""}${c.email ? " · " + esc(c.email) : ""}</div>
    <div class="field"><label for="remText">Message <span class="opt">(you can change it)</span></label><textarea class="copybox" id="remText">${esc(text)}</textarea></div>
    ${!c.phone && !c.email ? `<div class="notice"><div class="ni">${icon("warn")}<span>This customer has no phone or email saved. Add one on ${c.id ? `<a href="#customer/${esc(c.id)}" data-act="close">their customer screen</a>` : "their customer screen"} to text or email from here, or copy the message.</span></div></div>` : ""}
    <div class="sendbtns">${sendButtons({ phone: canText && c.phone, email: c.email, attr: `data-id="${j.id}"`, how: "data-remsend" })}</div>`);
  growAll(); requestAnimationFrame(growAll);
}
async function markReminded(j, on = todayISO()) {
  const r = await jobUpdate(j, { last_reminded_on: on });
  if (r.error) { toast("Unable to log the reminder: " + friendly(r.error)); return false; }
  if (!r.queued) j.last_reminded_on = on;
  return true;
}
// tapping Text, Email or Copy Message is what counts as sending a reminder (the same as sending an estimate or invoice
// link): it's logged right then, so Today waits a week before reminding you again, and the note offers Undo
async function remSend(how, j, btn) {
  const c = cust(j.customer_id) || {}; const text = plainText($("remText").value); modalDirty = false;
  const prev = j.last_reminded_on || null; let lead = "";
  // the clipboard and the Messages app need the tap itself, so they go first
  if (how === "copy") { try { await navigator.clipboard.writeText(text); lead = "Message copied. "; } catch { $("remText").select(); lead = coarse ? "Message selected. Tap Copy in the menu that appears. " : "Message selected. Copy it with Ctrl+C or Command-C. "; } }
  if (how === "sms") location.href = `sms:${(c.phone || "").replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(text)}`;
  if (how === "email") await busy(btn, () => emailOrMailto(c.email, "Balance due: " + S.account.name, text));
  if (!(await markReminded(j))) return;
  // Copy keeps the sheet open (the message may still need copying by hand); Text and Email close it
  if (how !== "copy") await closeModal(true);
  route(true);
  const who = firstName(j);
  toast(`${lead}Reminder to ${who} logged.`, { label: "Undo", run: async () => {
    const now = jobById(j.id); if (!now) return;
    if (await markReminded(now, prev)) { route(true); toast(`Reminder to ${who} not logged.`, null, { jobId: j.id }); }
  } }, { ok: true, jobId: j.id });
}

// ================= MONEY OWED =================
// age groups match the Money tab badge: 30 days or more is overdue
const BUCKETS = [
  { key: "b0", label: "Under 30 Days", short: "Under 30 Days", test: d => d < 30, color: "var(--age-0)" },
  { key: "b30", label: "30–60 Days", short: "30–60 Days", test: d => d >= 30 && d <= 60, color: "var(--age-30)" },
  { key: "b60", label: "60–90 Days", short: "60–90 Days", test: d => d > 60 && d <= 90, color: "var(--age-60)" },
  { key: "b90", label: "Over 90 Days", short: "Over 90 Days", test: d => d > 90, color: "var(--age-90)" }];

let arBucket = "all";
// the age filter lives in the address (#money?age=b90), so Back, reopening the app and the Money tab all keep it
function setMoneyFilter(key) {
  const h = key === "all" ? "#money" : "#money?age=" + key;
  history.replaceState(null, "", h); lastHash = h; if (navStack.length) navStack[navStack.length - 1] = h; tabState.money = h;
  try { localStorage.setItem("dab.tabs.v1", JSON.stringify(tabState)); localStorage.setItem(ROUTE_KEY, JSON.stringify({ hash: h, y: Math.round(window.scrollY) })); } catch (e) { /* storage blocked */ }
  renderMoney();
}
function renderMoney() {
  { const want = parseHash().q.get("age"); arBucket = BUCKETS.some(b => b.key === want) || want === "late" ? want : "all"; }
  const open = S.jobs.filter(owes).map(j => ({ j, age: ageDays(j) ?? 0, bal: balance(j) })).sort((a, b) => b.age - a.age);
  const total = open.reduce((a, x) => a + x.bal, 0);
  const sums = BUCKETS.map(b => { const xs = open.filter(x => b.test(x.age)); return { ...b, n: xs.length, amt: xs.reduce((a, x) => a + x.bal, 0) }; });
  // "late" (from Today's Overdue row) is every overdue invoice: 30 days or more, the Money tab's red number
  const LATE = { key: "late", label: "Overdue: 30 Days or More", test: d => d >= 30 };
  const curB = arBucket === "late" ? LATE : BUCKETS.find(b => b.key === arBucket);
  const shown = arBucket === "all" ? open : open.filter(x => curB.test(x.age));
  const unb = S.jobs.filter(unbilled); const unbTotal = unb.reduce((a, j) => a + (+j.amount || 0), 0);
  const openLiens = S.liens.filter(l => l.status === "open").length;
  const everInvoiced = S.jobs.some(j => ["invoiced", "paid"].includes(j.status));
  const late = open.filter(x => x.age >= 30); const lateAmt = late.reduce((a, x) => a + x.bal, 0);
  const chip = (key, label, amt, n, color) => { const on = arBucket === key; const none = key !== "all" && !n;
    return `<button class="chipbtn agechip bucket ${key}" type="button" role="radio" aria-checked="${on}" data-bucket="${key}" ${none ? 'aria-disabled="true"' : ""} aria-label="${esc(`${label}: ${money(amt)}, ${plural(n, "invoice")}`)}"><span class="ck">${icon("check")}</span>${color ? `<span class="sw" style="background:${color}" aria-hidden="true"></span>` : ""}<span class="bl"><span class="al">${esc(label)}</span> <b class="num">${money(amt)}</b></span></button>`; };
  $("main").innerHTML = `
    <div class="pagehead"><h1 class="large">Money Owed</h1>
      <div class="bignum">${money(total)}</div>
      ${total ? `<div class="agebar" role="img" aria-label="Money owed by age: ${esc(sums.filter(b => b.amt).map(b => `${b.label} ${money(b.amt)}`).join(", "))}">${sums.map(b => b.amt ? `<span style="width:${(b.amt / total * 100).toFixed(2)}%;background:${b.color}"></span>` : "").join("")}</div>` : ""}
      <p class="lede">${open.length ? `Owed on ${plural(open.length, "invoice")}. Oldest first.` : everInvoiced ? "Every invoice is paid." : "No invoices yet."}</p></div>
    ${!S.jobs.length ? `<div class="quick"><button class="btn primary big" type="button" data-act="new-job">${icon("plus")}Add Job</button></div>`
      : payable().length ? `<div class="quick"><button class="btn primary big" type="button" data-act="pay-pick">${icon("money")}Add Payment…</button></div>` : ""}
    <section class="group owed" aria-labelledby="owedH"><h2 class="ghead" id="owedH">${arBucket === "all" ? "Who Owes" : `${esc(curB.label)} <span class="count">${shown.length}</span>`}${arBucket !== "all" ? ` <button class="linkbtn" type="button" data-bucket="all">Show All ${open.length}</button>` : ""}</h2>
    ${late.length ? `<p class="overline">${icon("exclam")}<span><b>${late.length} overdue</b> (30+ days): ${money(lateAmt)}</span></p>` : ""}
    ${total ? `<div class="agefilter"><span class="sr" id="ageL">Show invoices by age</span><div class="chips agescroll" role="radiogroup" aria-labelledby="ageL">${chip("all", "All", total, open.length, "")}${sums.filter(b => b.n || b.key === arBucket).map(b => chip(b.key, b.short, b.amt, b.n, b.color)).join("")}</div></div>` : ""}
    <div class="list">${shown.length ? shown.map(({ j, age, bal }) => { const c = cust(j.customer_id); const lien = openLien(j.id); const unsent = invUnsent(j);
      return `<div class="row owerow" data-href="job/${j.id}"><div style="min-width:0"><a class="t jname" href="#job/${j.id}">${esc(c?.name || "No customer")}</a><div class="owe-amt num">${money(bal)}</div>
        <div class="s">${esc(vehicleText(j))} · ${plural(age, "day")}${+j.amount_paid ? ` · paid ${money(j.amount_paid)} of ${money(j.amount)}` : ""}${j.last_reminded_on ? ` · reminded ${daysSince(j.last_reminded_on) === 0 ? "today" : plural(daysSince(j.last_reminded_on), "day") + " ago"}` : ""}</div>
        ${age >= 30 || lien || unsent ? `<div class="chips" style="margin-top:4px;gap:6px">${unsent ? `<span class="chip wait">Invoice not sent</span>` : ""}${overdueChip(age, overdueText(age))}${lien ? `<span class="chip lientag">${icon("scale")}Lien case open</span>` : ""}</div>` : ""}</div>
        ${chev(`<span class="v strong num">${money(bal)}</span>`)}
        <div class="acts">
          ${unsent ? `<button class="btn sm" type="button" data-act="cust-link" data-id="${j.id}" data-busy="Opening…">Send Invoice…</button>` : lien ? `<a class="btn sm" href="#lien/${lien.id}">Open Lien Case</a>` : `<button class="btn sm" type="button" data-act="remind" data-id="${j.id}">Send Reminder…</button>`}
          <button class="btn sm" type="button" data-act="pay" data-id="${j.id}">Add Payment…</button>
        </div></div>`; }).join("") : `<div class="empty">${open.length ? "No invoices in this group." : everInvoiced ? "Nobody owes the shop money. When you create an invoice, it shows here until it's paid." : !S.jobs.length ? "When a job's work is done, you create its invoice, and it shows here until it's paid. Start by adding a job." : "When a job's work is done, create its invoice. It shows here until it's paid."}</div>`}</div></section>
    <div class="list"><a class="row" href="#liens"><span class="lead">${icon("scale", "icon tint")}<span class="t">Lien Cases</span></span>${chev(openLiens ? `${openLiens} open` : "")}</a></div>
    ${unb.length ? `<section class="group" aria-labelledby="unbH"><h2 class="ghead" id="unbH">Not Invoiced Yet <span class="count">${unb.length}${unbTotal ? ` · ${money(unbTotal)}` : ""}</span></h2><p class="gfoot">Work is done but there's no invoice yet, so it isn't counted above.</p>
      <div class="list">${unb.map(j => `<div class="row" data-href="job/${j.id}"><div style="min-width:0"><a class="t jname" href="#job/${j.id}">${esc(cust(j.customer_id)?.name || "No customer")}</a><div class="s">${esc(vehicleText(j))}${+j.amount ? " · " + money(j.amount) : " · no price yet"}${j.completed_on ? " · done " + esc(K.fmt(K.D(j.completed_on))) : ""}</div></div>${chev()}
        <div class="acts"><button class="btn sm" type="button" data-act="stage-invoice" data-id="${j.id}">Create Invoice…</button></div></div>`).join("")}</div></section>` : ""}
    ${(() => { const wo = S.jobs.filter(writtenOff); if (!wo.length) return ""; const t = wo.reduce((a, j) => a + balance(j), 0);
      return `<details class="panel"><summary>Written Off · ${wo.length} · ${money(t)}</summary><div class="inner"><p class="hint" style="margin:0 0 10px">Invoices whose lien case you closed without payment. They aren't counted above. To try collecting again, open the job, open its lien case, then tap Reopen Case.</p>
        <div class="list">${wo.map(j => `<a class="row" href="#job/${j.id}"><div style="min-width:0"><span class="t">${esc(cust(j.customer_id)?.name || "No customer")}</span><div class="s">${esc(vehicleText(j))} · ${money(balance(j))} unpaid</div></div>${chev()}</a>`).join("")}</div></div></details>`; })()}`;
}

// ================= CUSTOMERS =================
function renderCustomers() {
  const row = c => {
    const js = S.jobs.filter(j => j.customer_id === c.id); const o = js.filter(owes).reduce((a, j) => a + balance(j), 0);
    const oage = Math.max(0, ...js.filter(owes).map(j => ageDays(j) ?? 0));
    return `<a class="row" href="#customer/${c.id}"><div style="min-width:0"><div class="t">${esc(c.name)}</div><div class="s">${esc([c.phone || (!c.email ? "No phone or email" : ""), plural(js.length, "job")].filter(Boolean).join(" · "))}</div>${c.email ? `<div class="s">${esc(c.email)}</div>` : ""}${o ? `<div class="chips" style="margin-top:4px;gap:6px"><span class="chip up num">${money(o)} owed</span>${oage >= 30 ? overdueChip(oage, overdueText(oage)) : ""}</div>` : ""}</div>
      ${chev()}</a>`;
  };
  $("main").innerHTML = `
    <div class="pagehead"><h1 class="large">Customers</h1>${S.customers.length ? `${searchField()}<p class="lede">${plural(S.customers.length, "customer")}</p>` : ""}</div>
    <div class="quick"><button class="btn primary big" data-act="new-customer" type="button">${icon("plus")}Add Customer</button></div>
    ${S.customers.length ? `<div class="list">${S.customers.map(row).join("")}</div>`
    : `<div class="allclear"><div class="ok"><span class="okbig neutral">${icon("people")}</span><span>No customers yet.</span></div><div class="hint">Customers are added for you when you add a job.</div></div>`}`;
}
function renderCustomer(id) {
  const c = cust(id);
  if (!c) { $("main").innerHTML = `<div class="allclear"><div class="ok"><span>This customer isn't here anymore.</span></div><div class="hint">They may have been deleted on another device.</div><a class="btn" href="#customers">Show All Customers</a></div>`; return; }
  const js = S.jobs.filter(j => j.customer_id === c.id); const o = js.filter(owes).reduce((a, j) => a + balance(j), 0);
  const tel = (c.phone || "").replace(/[^\d+]/g, "");
  $("main").innerHTML = `
    <div class="head"><h1 class="title1">${esc(c.name)}</h1>${o > 0 ? `<div class="amountline"><span class="n">${money(o)}</span><span class="l">owed</span></div>` : `<div class="small">Nothing owed right now</div>`}</div>
    <div class="quick"><button class="btn primary big" type="button" data-act="new-job-for" data-id="${c.id}">${icon("plus")}Add Job</button></div>
    ${tel || c.email ? `<div class="btnrow">${tel ? `<a class="btn" href="tel:${esc(tel)}">${icon("phone")}Call</a><a class="btn" href="sms:${esc(tel)}">${icon("message")}Text</a>` : ""}${c.email ? `<a class="btn" href="mailto:${esc(c.email)}">${icon("mail")}Email</a>` : ""}</div>` : ""}
    <div class="twocol"><section class="group" aria-labelledby="ctH"><h2 class="ghead" id="ctH">Contact</h2><div class="box">
      <dl class="kv">${kvRow("Phone", esc(c.phone || "—"), { long: true })}${kvRow("Email", esc(c.email || "—"), { long: !!c.email })}${kvRow("Address", `${esc(c.address || "—")}${!c.address ? `<div class="fwarn">${icon("warn")}<span>Needed for lien letters</span></div>` : ""}`, { long: true })}${c.notes ? kvRow("Notes", esc(c.notes), { long: true }) : ""}</dl></div></section>
      <section class="group" aria-labelledby="cjH"><h2 class="ghead" id="cjH">Jobs <span class="count">${js.length}</span></h2>${js.length ? jobRows(js, "", true) : `<div class="list"><div class="empty">No jobs yet.</div></div>`}</section></div>
    ${js.length ? `<div class="list"><div class="row"><span class="lead">${icon("trash")}<span><span class="t" style="color:var(--label-2)">Delete Customer</span><span class="s" style="display:block">${esc(c.name)} has ${plural(js.length, "job")}. Move or delete those first. To move a job, open it, tap Edit, and pick a different customer.</span></span></span></div></div>`
    : `<details class="dangerzone"><summary>${icon("trash")}Delete Customer…</summary><div style="display:grid;gap:12px"><div class="hint">This can't be undone.</div><div><button class="btn destructive" type="button" data-act="del-customer" data-id="${c.id}">${icon("trash")}Delete Customer</button></div></div></details>`}`;
  fillPhotos($("main"));
}
function customerModal(c) {
  const isNew = !c; c = c || {};
  const O = '<span class="opt">(optional)</span>';
  openModal(`<form id="cuForm" novalidate><div style="display:grid;gap:18px"><h2>${isNew ? "New Customer" : "Edit Customer"}</h2>
    <div class="grid"><div class="field"><label class="req" for="cuName">Full name</label><input id="cuName" autocomplete="off" autocapitalize="words" value="${esc(c.name || "")}"></div>
      <div class="field"><label for="cuPhone">Phone ${O}</label><input id="cuPhone" type="tel" inputmode="tel" autocomplete="off" value="${esc(c.phone || "")}" placeholder="e.g. (913) 555-0100"></div>
      <div class="field"><label for="cuEmail">Email ${O}</label><input id="cuEmail" type="email" inputmode="email" autocapitalize="off" autocomplete="off" value="${esc(c.email || "")}" placeholder="e.g. name@example.com"></div>
      <div class="field wide"><label for="cuAddr">Mailing address ${O}</label><textarea id="cuAddr" rows="2" autocomplete="street-address" placeholder="Street, city, state ZIP">${esc(c.address || "")}</textarea><div class="hint">Used on certified lien letters.</div></div>
      <div class="field wide"><label for="cuNotes">Notes ${O}</label><textarea id="cuNotes" rows="2">${esc(c.notes || "")}</textarea></div></div>
    <div id="cuDup"></div>
    <div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit">Save</button></div></div></form>`);
  gateSave([{ id: "cuName", ok: () => !!val("cuName"), msg: "Enter the customer's name." }]);
  const dup = () => { const n = val("cuName").toLowerCase(); const m = n.length > 2 && S.customers.find(x => x.id !== c.id && x.name.toLowerCase() === n); $("cuDup").innerHTML = m ? `<div class="notice"><div class="ni">${icon("warn")}<span>${esc(m.name)} is already a customer. If this is a different person, keep going.</span></div><div><a class="btn sm" href="#customer/${m.id}" data-act="close">Open ${esc(m.name.split(" ")[0])}</a></div></div>` : ""; };
  $("cuName").addEventListener("input", dup);
  $("cuForm").addEventListener("submit", async e => {
    e.preventDefault(); let ok = true;
    ok = check("cuName", () => val("cuName") ? "" : "Enter the customer's name.") && ok;
    ok = check("cuPhone", () => phoneOk(val("cuPhone")) ? "" : "Enter a 10-digit phone number, or leave it blank.") && ok;
    ok = check("cuEmail", () => emailOk(val("cuEmail")) ? "" : "Enter a full email address, like name@example.com.") && ok;
    if (!ok) return;
    const row = { account_id: S.account.id, name: val("cuName"), phone: fmtPhone(val("cuPhone")), email: val("cuEmail").toLowerCase(), address: oneLineAddr(val("cuAddr")), notes: val("cuNotes") };
    await busy(e.submitter, async () => {
      const q = isNew ? sb.from("shop_customers").insert(row).select().single() : sb.from("shop_customers").update(row).eq("id", c.id).select().single();
      const { data, error } = await q; if (error) return toast(friendly(error));
      await reload(); await closeModal(true); if (isNew) go("customer/" + data.id); else route(true);
    });
  });
}
async function deleteCustomer(c) {
  const n = S.jobs.filter(j => j.customer_id === c.id).length;
  if (n) { await confirmBox({ title: "Move or Delete Their Jobs First", body: `${esc(c.name)} has ${plural(n, "job")}. To move a job, open it, tap Edit, and pick the right customer.`, ok: "OK", cancel: "" }); return; }
  if (!(await confirmBox({ title: `Delete ${c.name}?`, body: "This can't be undone.", ok: "Delete Customer", danger: true }))) return;
  const { error } = await sb.from("shop_customers").delete().eq("id", c.id); if (error) return toast(friendly(error));
  await reload(); go("customers"); toast("Customer deleted.");
}

// ================= LIENS =================
function lienData(l) {
  const c = K.norm(l.data || (l.data = {})); c.track = l.track;
  // no default sale time: a time he never picked must not print on a legal notice (the letters leave it out)
  const j = l.job_id && jobById(l.job_id);
  if (j && l.status === "open" && +j.amount > 0) c.amount = String(balance(j)); // letters always ask for what's actually owed now
  shopIntoLien(c);
  return c;
}
// the shop's own name, address and phone on a lien case follow Settings › Shop Info, unless that field was changed on
// purpose in the case details. The case keeps what Shop Info said when it was started (shopBase): a value that still
// matches it (or is empty) was never changed by hand, so it takes the current Shop Info.
const SHOP_FIELDS = ["name", "address", "phone"];
function shopIntoLien(c) {
  const a = S.account; if (!a) return;
  const base = c.shopBase && typeof c.shopBase === "object" ? c.shopBase : null;
  SHOP_FIELDS.forEach(f => {
    const cur = a[f] || "", v = c.claimant[f];
    if (!String(v ?? "").trim() || (base && v === base[f])) { c.claimant[f] = cur; if (base) base[f] = cur; }
  });
}
// after Shop Info changes: open lien cases whose shop fields still say what Shop Info said before take the new values
// (saved through the same lien update as the case details). Returns how many cases changed.
async function syncShopToLiens(prev, now) {
  let n = 0;
  for (const l of S.liens.filter(x => x.status === "open")) {
    const data = JSON.parse(JSON.stringify(l.data || {})); delete data.track;
    data.claimant = data.claimant || {}; const base = data.shopBase && typeof data.shopBase === "object" ? data.shopBase : {};
    let changed = false;
    SHOP_FIELDS.forEach(f => {
      const v = data.claimant[f], was = base[f] ?? prev[f];
      if ((!String(v ?? "").trim() || v === was || v === prev[f]) && v !== now[f]) { data.claimant[f] = now[f]; changed = true; }
    });
    data.shopBase = { ...now };
    if (!changed) continue;
    const { error } = await sb.from("shop_liens").update({ data }).eq("id", l.id);
    if (!error) n++;
  }
  return n;
}
function lienLabel(l) {
  const c = lienData(l);
  const what = (c.track === "gc" || c.track === "sub") ? (c.property.address || "Property") : ([c.vehicle.year, c.vehicle.make, c.vehicle.model].filter(Boolean).join(" ") || "Vehicle");
  return `${c.owner.name || "Owner unknown"} ·\u00a0${what}`; // a wrap puts the "·" at the start of the next line, never dangling
}
// label = the step's button; ask = a sheet that collects what the letter needs
const STEP_UI = {
  demand: { label: "Mark Demand Letter Sent", doc: "demand" },
  lookup: { label: "Add Lienholder Records…", ask: "lienholders", help: "Order the title and registration record from the Kansas Division of Vehicles or your county tag office. Every lienholder on it must get the notice of sale." },
  notice: { label: "Mark Notice of Sale Mailed…", doc: "notice", ask: "notice" },
  handbill: { label: "Mark Sale Handbill Posted", doc: "handbill" },
  sale: { label: "Mark Sale Done…", ask: "sale" },
  title: { label: "Mark Inspection and TR-96M Done", help: "Call the Kansas Highway Patrol to set up the MVE-1 inspection. Get form TR-96M at your county tag office." },
  buyertitle: { label: "Mark Buyer Applied for Title" },
  rod: { label: "Mark Lien Statement Filed…", ask: "filed" },
  foreclose: { label: "Mark Handled (Paid, Settled or in Court)" },
  verify: { label: "Mark DMV Verification Requested…", ask: "verify", help: "Send the request to the Kansas Division of Vehicles within 30 days of the tow." },
  publish: { label: "Mark Auction Notice Published", doc: "handbill" },
  warning: { label: "Mark Warning Statement Served" },
  extension: { label: "Mark Notice of Extension Filed", doc: "extension", skip: "Skip Extension…" },
  file: { label: "Mark Lien Statement Filed…", doc: "lien", ask: "filed" },
  serve: { label: "Mark Owner Served" }
};
// a step's action as its button says it everywhere ("Mark Notice of Sale Mailed…"); a step that asks for details
// first ends in "…"
const lienStepLabel = key => (STEP_UI[key] || { label: "Mark Step Done…" }).label;
// the notice of sale needs a sale date first: until one is saved, the step's button (on Today and on the case's step
// card) is "Pick Sale Date…", which opens the date right there; once a date is saved it's the step's own label again
const lienSaleSet = c => !!c.dates.saleDate && !!K.D(c.dates.saleDate);
const lienNeedsSale = (c, key) => key === "notice" && !lienSaleSet(c);
const lienActLabel = (c, key) => lienNeedsSale(c, key) ? "Pick Sale Date…" : lienStepLabel(key);
function guidedSteps(c) { return K.steps(c).filter(s => s.kind === "due" && !(s.key === "extension" && c.done.extensionSkip)); }
function guidedNext(c) { return guidedSteps(c).find(s => !c.done[s.key]) || null; }
function missingFor(c) {
  const m = [];
  const need = (path, label) => { if (!String(get(c, path) ?? "").trim()) m.push({ path, label }); };
  need("owner.name", "Owner's name"); need("owner.address", "Owner's mailing address");
  if (c.track === "repair" || c.track === "tow") { need("vehicle.year", "Year"); need("vehicle.make", "Make"); need("vehicle.model", "Model"); need("vehicle.vin", "VIN or serial"); }
  else { need("property.address", "Property address"); need("property.county", "County"); need("property.legal", "Legal description (from the deed)"); if (c.track === "sub") need("contractor.name", "General contractor"); }
  if (!(+c.amount > 0)) m.push({ path: "amount", label: "Amount owed" });
  return m;
}
async function startLien(j) {
  if (j.status === "paid" || !(balance(j) > 0)) return toast("This job is paid in full, so there's nothing to collect.");
  if (!["done", "invoiced"].includes(j.status)) { await confirmBox({ title: "Create the Invoice First", body: "A lien case is for work that's done and invoiced but unpaid. Tap Mark Work Done, then Create Invoice.", ok: "OK", cancel: "" }); return; }
  if (openLien(j.id)) return go("lien/" + openLien(j.id).id);
  const old = S.liens.find(l => l.job_id === j.id && l.status !== "open");
  if (old) {
    const pick = await alertBox({ title: "Reopen the Earlier Lien Case?", body: "This job already had a lien case. Reopening it keeps every step and date you entered.", buttons: [{ label: "Reopen Case", value: "reopen", role: "default" }, { label: "Start New Case", value: "new" }, { label: "Cancel", value: null, role: "cancel" }] });
    if (pick === null) return;
    if (pick === "reopen") {
      const od = JSON.parse(JSON.stringify(old.data || {})); delete od.track; delete od.writtenOff;
      const { error } = await sb.from("shop_liens").update({ status: "open", data: od }).eq("id", old.id); if (error) return toast(friendly(error));
      await reload(); go("lien/" + old.id); toast("Lien case reopened.", null, { ok: true }); return;
    }
  }
  const a = ageDays(j) ?? 0;
  if (a < 30 && !(await confirmBox({ title: `Start a Lien Case After ${plural(a, "Day")}?`, body: "Most shops send a reminder or two before starting a lien case.", ok: "Start Lien Case" }))) return;
  const ind = S.account.industry;
  let track = j.kind === "property" ? (ind === "subcontractor" ? "sub" : "gc") : (ind === "towing" ? "tow" : "repair");
  const opts = j.kind === "property" ? ["gc", "sub"] : ["repair", "tow"];
  openModal(`<form id="lnForm" novalidate><div style="display:grid;gap:18px"><h2>Start Lien Case</h2><div class="mtitle-sub">${esc(jobName(j))} · ${money(balance(j))} owed</div>
    <div class="field"><span class="flabel" id="lnTrackL">Which fits?</span><div class="choices" role="radiogroup" aria-labelledby="lnTrackL">${opts.map(k => `<button type="button" class="choice" role="radio" data-track="${k}" aria-pressed="${k === track}" aria-checked="${k === track}"><b>${esc(titleCase(K.TRACKS[k].label))}</b><span>${esc(K.TRACKS[k].blurb)}</span></button>`).join("")}</div></div>
    ${j.kind === "property" ? "" : `<div class="field"><span class="flabel req" id="lnHaveL">Where is the vehicle?</span>
      <div class="choices" role="radiogroup" aria-labelledby="lnHaveL" aria-required="true" id="lnHave"><button type="button" class="choice" role="radio" data-have="1" aria-pressed="false" aria-checked="false"><b>At the Shop</b><span>You still have the vehicle</span></button><button type="button" class="choice" role="radio" data-have="0" aria-pressed="false" aria-checked="false"><b>Given Back</b><span>The customer has it again</span></button></div>
      <div class="hint">This decides which Kansas steps apply.</div></div>
      <div class="field" id="lnRelF" hidden><label class="req" for="lnRel">Date you gave it back</label><input id="lnRel" type="date" max="${todayISO()}" min="${esc(j.completed_on || "")}"></div>`}
    <div class="hint">Everything known from the job and customer is filled in for you. The lien case then shows you each step, one at a time.</div>
    <div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit">Save</button></div></div></form>`);
  $("modal").querySelectorAll("[data-track]").forEach(b => b.addEventListener("click", () => { track = b.dataset.track; $("modal").querySelectorAll("[data-track]").forEach(x => { x.setAttribute("aria-pressed", x === b); x.setAttribute("aria-checked", x === b); }); }));
  let have = null;
  $("modal").querySelectorAll("[data-have]").forEach(b => b.addEventListener("click", () => { have = b.dataset.have === "1"; fieldErr("lnHave", ""); $("modal").querySelectorAll("[data-have]").forEach(x => { x.setAttribute("aria-checked", x === b); x.setAttribute("aria-pressed", x === b); }); $("lnRelF").hidden = have; }));
  gateSave([{ id: "lnHave", ok: () => j.kind === "property" || have !== null, msg: "Pick At the Shop or Given Back." }, { id: "lnRel", ok: () => j.kind === "property" || have !== false || !!val("lnRel"), msg: "Pick the date you gave it back." }]);
  $("lnForm").addEventListener("submit", e => {
    e.preventDefault();
    if (j.kind !== "property") {
      if (have === null) return fieldErr("lnHave", "Pick At the Shop or Given Back.");
      if (!have && !dateRule("lnRel", { required: true, min: j.completed_on || null, minLabel: "the day the work was done" })) return;
    }
    return busy(e.submitter, async () => {
    const c = cust(j.customer_id) || {};
    const data = { claimant: { name: S.account.name, address: S.account.address, phone: S.account.phone }, shopBase: { name: S.account.name, address: S.account.address, phone: S.account.phone },
      owner: { name: c.name || "", address: c.address || "" }, contractor: {},
      vehicle: j.kind === "property" ? {} : { ...(j.vehicle || {}) },
      property: j.kind === "property" ? { address: j.property?.address || "", county: j.property?.county || "", legal: "" } : {},
      residential: !!j.property?.residential, newResidential: false, amount: String(balance(j)), description: workText(j) || j.description || "",
      dates: { lastWork: j.completed_on || "", ...(track === "tow" ? { possession: j.completed_on || "" } : {}), ...(have === false ? { released: val("lnRel") } : {}) }, saleTime: "", done: {} };
    const { data: row, error } = await sb.from("shop_liens").insert({ account_id: S.account.id, job_id: j.id, track, data }).select().single();
    if (error) return toast(friendly(error));
    await reload(); await closeModal(true); go("lien/" + row.id); toast("Lien case started. Follow the steps from the top.", null, { ok: true });
  }); });
}
function renderLiens() {
  const open = S.liens.filter(l => l.status === "open"), closed = S.liens.filter(l => l.status !== "open");
  const row = l => { const c = lienData(l); const n = guidedNext(c); const st = n && n.date ? K.status(c, n) : null;
    return `<a class="row" href="#lien/${l.id}"><div style="min-width:0"><div class="t">${esc(lienLabel(l))}</div><div class="s">${esc(K.TRACKS[l.track].label)} · ${money(c.amount)}${n && l.status === "open" ? " · Next: " + esc(n.title) : ""}</div>
      <div style="margin-top:4px;display:flex;gap:8px;flex-wrap:wrap">${l.status !== "open" ? `<span class="chip done">${icon("check")}Closed</span>` : st ? `<span class="chip ${st.cls}">${esc(st.txt)}</span><span class="small date">Due ${esc(K.fmt(n.date))}</span>` : n ? `<span class="chip up">Next step ready</span>` : `<span class="chip done">${icon("check")}All steps done</span>`}</div></div>${chev()}</a>`; };
  $("main").innerHTML = `
    <div class="pagehead"><h1 class="sr">Lien Cases</h1><p class="lede">Kansas lien paperwork, one step at a time. Start one from any job that's 30 or more days unpaid.</p></div>
    <section class="group"><h2 class="ghead">Open <span class="count">${open.length}</span></h2><div class="list">${open.length ? open.map(row).join("") : `<div class="empty">No open lien cases.</div>`}</div></section>
    ${closed.length ? `<details class="panel"><summary>Closed · ${closed.length}</summary><div class="inner"><div class="list">${closed.map(row).join("")}</div></div></details>` : ""}
    ${LEGAL}`;
}
let currentLien = null, currentDoc = null, saveT = null, saveState = "saved", lastLienStep = "";
function renderLien(id) {
  const l = S.liens.find(x => x.id === id);
  if (!l) { $("main").innerHTML = `<div class="allclear"><div class="ok"><span>This lien case isn't here anymore.</span></div><div class="hint">It may have been deleted on another device.</div><a class="btn" href="#liens">Show All Lien Cases</a></div>`; return; }
  if (currentLien?.id !== l.id) saleEdited = false;
  currentLien = l; const c = lienData(l); const veh = c.track === "repair" || c.track === "tow";
  const job = l.job_id && jobById(l.job_id); const closed = l.status !== "open";
  const n = guidedNext(c); const ui = n ? (STEP_UI[n.key] || { label: "Mark Step Done" }) : null;
  // the case's name and what's owed, then the step card, so the step's button is in sight on the first screen; the
  // kind of lien (with its statute) and the Open Job link come right after the card
  $("main").innerHTML = `
    <div class="head"><h1 class="title1 namehead">${lienHeadHtml(l)}</h1>
      <div class="amountline"><span class="n">${money(c.amount)}</span><span class="l">owed</span></div></div>
    ${closed ? `<div class="nextcard good"><div class="title3">This case is closed</div><div class="hint">${job && job.status === "paid" ? "The customer paid in full. Print the release below and give it to them." : (l.data?.writtenOff ? "Written off: closed without payment. Tap Reopen Case to try collecting again." : job && balance(job) > 0 ? "This case closed when the invoice was paid. That payment was voided, so the invoice is owed again. Tap Reopen Case to keep going." : "Closed without payment.")}</div>${job && !(balance(job) > 0) ? "" : `<div class="row2"><button class="btn" type="button" data-act="reopen-lien" data-busy="Reopening…">Reopen Case</button></div>`}</div>`
    : n ? lienCardHtml(l, c)
    : `<div class="nextcard good"><div class="title3">Every step is done</div><div class="hint">When the money comes in, add the payment on the job and this case closes on its own. If you're not going to collect it, close it below.</div></div>`}
    <div class="lienmeta"><p class="small">${esc(K.TRACKS[c.track].label)} lien · ${esc(K.TRACKS[c.track].law)}${closed ? " · Closed" : ""}</p>
      ${job ? `<div><a class="linkbtn" href="#job/${job.id}">${icon("car")}Open Job: ${esc(workText(job) || vehicleText(job))}</a></div>` : `<div class="small">Not linked to a job</div>`}</div>
    <div class="cols">
      <section class="lsteps">${lienStepsHtml(c, closed)}</section>
      <section class="stick group" aria-labelledby="docsH"><h2 class="ghead" id="docsH">Letters and Forms</h2><div class="docs" id="docs" role="radiogroup" aria-label="Pick a letter or form"></div><div class="sheetdoc" id="sheet" tabindex="0" aria-label="Letter preview"></div>
        <div class="sheetbar"><button class="btn" type="button" data-act="print-doc">${icon("print")}Print</button><button class="btn" type="button" data-act="copy-doc">Copy Text</button></div><div class="small" id="missing"></div></section>
    </div>
    <details class="panel" id="factsPanel"><summary>Case Details <span class="savestate" id="saveState"></span></summary><div class="grid" id="facts">${factsForm(c, veh)}</div></details>
    ${!closed ? `<div class="list"><button class="row" type="button" data-act="close-lien"><span class="lead">${icon("checkcircle", "icon tint")}<span class="t">Close Case…</span></span>${chev()}</button></div>` : ""}
    <details class="dangerzone"><summary>${icon("trash")}Delete Lien Case…</summary><div style="display:grid;gap:12px"><div class="hint">Its steps and dates are permanently deleted. The job and payments stay.</div><div><button class="btn destructive" type="button" data-act="del-lien">${icon("trash")}Delete Lien Case</button></div></div></details>
    ${LEGAL}`;
  const stepKey = l.id + (n ? n.key : "");
  if (stepKey !== lastLienStep) { lastLienStep = stepKey; if (ui && ui.doc) currentDoc = ui.doc; else if (closed) currentDoc = "release"; }
  renderDocs(); showSave(); fitLien(); fitLienLater();
}
// the case's Next Step card: redrawn on its own (lienRefreshCard) when a date on the case changes, so the due date,
// countdown and instruction follow the sale date right away
function lienCardHtml(l, c) {
  const closed = l.status !== "open";
  const n = guidedNext(c); const miss = missingFor(c); const ui = STEP_UI[n.key] || { label: "Mark Step Done" };
  const all = guidedSteps(c);
  const st = n.date ? K.status(c, n) : null;
  const docLabel = k => K.docsFor(c).find(d => d.key === k)?.label || "Letter";
  const saleSet = lienSaleSet(c); const pickSale = !closed && lienNeedsSale(c, n.key); const earliestToday = earliestSale(c, todayISO()) || K.TODAY;
  return `<div class="nextcard ${st && st.cls === "over" ? "urgent" : ""} ${lienSaleShown === l.id ? "showsale" : ""}"><p class="eyebrow">Step ${all.indexOf(all.find(s => s.key === n.key)) + 1} of ${all.length}</p><div class="title3">${esc(n.title)}</div>
        <div class="hint">${esc(n.detail)}${ui.help ? " " + esc(ui.help) : ""}</div>
        ${n.date ? `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span class="small date">Due ${esc(K.fmt(n.date))}</span> <span class="chip ${st.cls}">${esc(st.txt)}</span></div>` : ""}
        ${n.key === "notice" && !closed ? `${saleSet ? `<div class="salesum"><span>Sale: <b>${esc(saleWhenText(c))}</b></span><button class="linkbtn" type="button" data-act="lien-sale-show">Change</button></div>` : ""}
        <div class="salefields"><div class="grid pair">${lfield(c, "dates.saleDate", "Sale date", { suffix: "-n", type: "date", min: K.iso(earliestToday), nomax: true, req: true })}${lfield(c, "saleTime", "Sale time", { suffix: "-n", type: "time", opt: true })}</div>
        <div class="fmsg pairmsg" id="lf-dates-saleDate-n-err" role="alert"></div><div class="fsaved" id="saleSaved" role="status"></div>
        <div class="hint">The sale date and time print on the notice. Pick them here. If you mail it today, the earliest legal sale date is <b>${esc(K.fmt(earliestToday))}</b>.</div></div>` : ""}
        ${ui.doc && miss.length ? `<div class="notice bad"><div class="ni">${icon("exclam")}<b>Fill these in before sending letters:</b></div><div class="grid">${miss.map(m => lfield(c, m.path, m.label)).join("")}</div></div>` : ""}
        <div class="row2"><button class="btn primary big" type="button" data-act="step-done" data-step="${n.key}"${pickSale ? ` data-pick="sale"` : ""}>${esc(pickSale ? "Pick Sale Date…" : ui.label)}</button>
          ${ui.doc ? `<button class="btn" type="button" data-act="print-doc" data-doc="${ui.doc}">${icon("print")}Print ${esc(titleCase(docLabel(ui.doc).replace(/ \(.*\)$/, "")))}</button>` : ""}
          ${ui.skip ? `<button class="btn" type="button" data-act="step-skip" data-step="${n.key}">${esc(ui.skip)}</button>` : ""}</div></div>`;
}
function lienStepsHtml(c, closed) {
  const n = guidedNext(c); const all = guidedSteps(c);
  return (() => {
        const allS = K.steps(c); const isSk = s => s.key === "extension" && c.done.extensionSkip;
        const done = allS.filter(s => c.done[s.key] || isSk(s)); const up = allS.filter(s => !c.done[s.key] && !isSk(s) && !(n && s.key === n.key)).sort((a, b) => (all.some(x => x.key === a.key) ? 1 : 0) - (all.some(x => x.key === b.key) ? 1 : 0));
        const li = s => { const stt = K.status(c, s); const skipped = isSk(s); const num = all.indexOf(all.find(x => x.key === s.key)) + 1;
          return `<li class="step ${c.done[s.key] ? "isdone" : ""}"><span class="snum ${num ? "" : s.kind === "info" ? "note" : "cal"}" aria-hidden="true">${c.done[s.key] ? "✓" : skipped ? "–" : num || (s.kind === "info" ? "i" : "•")}</span>
          <div><div class="t">${esc(s.title)}</div><div class="d">${esc(s.detail)}</div>${s.cite ? `<details class="why"><summary>Why?</summary><span class="cite">${esc(s.cite)}</span></details>` : ""}
          ${(c.done[s.key] || skipped) && !closed ? `<div class="undo"><button class="linkbtn" type="button" data-act="step-undo" data-step="${s.key}">${icon("undo")}Mark Not Done</button></div>` : ""}</div>
          <div class="when">${s.kind === "info" || !s.date ? "" : `<span class="wdate">${s.kind === "after" ? "not before " : ""}${esc(K.fmt(s.date))}</span>`}<span class="chip ${skipped ? "info" : stt.cls}">${esc(skipped ? "Skipped" : stt.txt)}</span></div></li>`; };
        const nUp = up.filter(s => all.some(x => x.key === s.key)).length;
        return `<details class="panel" ${closed ? "" : "open"}><summary>Coming Up · ${plural(nUp, "Step")}${up.length !== nUp ? ", Plus Notes" : ""}</summary><div class="inner">${n ? `<div class="nowline"><span class="snum now" aria-hidden="true">${all.indexOf(all.find(s => s.key === n.key)) + 1}</span>Now: ${esc(n.title)}</div>` : ""}${up.length ? `<ul class="steps">${up.map(li).join("")}</ul>` : `<div class="hint">Nothing after this step.</div>`}</div></details>
          <details class="panel" style="margin-top:12px"><summary>Done · ${done.length}</summary><div class="inner">${done.length ? `<ul class="steps">${done.map(li).join("")}</ul>` : `<div class="hint">No steps done yet.</div>`}</div></details>`;
  })();
}
// the case's name in its title: the owner's name never splits across lines ("Jerome / Watts") when it's short
// enough to fit on one; a long one can still wrap
let lienSaleShown = null; // the case whose folded sale date and time were opened (they stay open through redraws)
function lienHeadHtml(l) {
  const c = lienData(l); const name = c.owner.name || "Owner unknown";
  const what = lienLabel(l).slice(lienLabel(l).indexOf("·\u00a0") + 2);
  // the car (or property) gets its own line under the name, so a wrap never starts a line with a "·"
  return `${esc(name.length <= 22 ? name.replace(/ /g, "\u00a0") : name)}<span class="sr">, </span><span class="lcar">${esc(what)}</span>`;
}
// the lien case's step card, like the job screen's: if its filled button would be under the tab bar on the first
// screen, the screen tightens (smaller title, closer spacing); if it's still under, the sale date and time fold into
// one line with Pick Sale Date (or Change), which opens them right there
function fitLien() {
  const main = $("main"); if (main.dataset.view !== "lien") return;
  const card = main.querySelector(":scope > .nextcard"); const btn = card && card.querySelector(".row2 > .btn.primary");
  main.classList.remove("lientight", "lienfold"); if (!btn) return;
  const band = viewBand(0); const under = () => btn.getBoundingClientRect().bottom + window.scrollY > band.bottom;
  if (!under()) return;
  main.classList.add("lientight"); if (!under() || card.classList.contains("showsale")) return;
  if (card.querySelector(".salefields")) main.classList.add("lienfold");
}
const fitLienNow = () => { if (parseHash().view === "lien" && !scrollY) fitLien(); };
function fitLienLater() {
  requestAnimationFrame(() => requestAnimationFrame(fitLienNow));
  if (document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(fitLienNow);
}
{ let fl; onWidthChange(() => { clearTimeout(fl); fl = setTimeout(fitLienNow, 120); }); }
// a date on the case changed (the sale date and time on the card, or one in Case Details): redraw the step card's due
// date, countdown and instruction, and the steps list, right away. The sale date and time fields themselves stay as
// they are, so the cursor, focus and scroll position don't move.
function lienRefreshCard() {
  const l = currentLien; const main = $("main"); if (!l || main.dataset.view !== "lien" || l.status !== "open") return;
  const c = lienData(l); const n = guidedNext(c); const old = main.querySelector(":scope > .nextcard");
  if (!n || !old || old.querySelector("[data-act=step-done]")?.dataset.step !== n.key) return;
  const tmp = document.createElement("div"); tmp.innerHTML = lienCardHtml(l, c); const neu = tmp.firstElementChild;
  const keep = old.querySelector(":scope > .salefields"), neuKeep = neu.querySelector(":scope > .salefields");
  old.className = neu.className;
  [...old.children].forEach(ch => { if (ch !== keep && ch !== $("toast")) ch.remove(); });
  const kids = [...neu.children]; const at = kids.indexOf(neuKeep);
  kids.forEach((ch, i) => { if (ch === neuKeep) return; if (keep && at >= 0 && i < at) old.insertBefore(ch, keep); else old.appendChild(ch); });
  const sec = main.querySelector(".lsteps");
  if (sec) { const opens = [...sec.querySelectorAll(":scope > details")].map(d => d.open); sec.innerHTML = lienStepsHtml(c, false); [...sec.querySelectorAll(":scope > details")].forEach((d, i) => { if (opens[i] != null) d.open = opens[i]; }); }
}
// "Dec 20, 2026 at 2:30 PM", or just the date when no time was picked
const saleWhenText = c => K.fmt(K.D(c.dates.saleDate)) + (c.saleTime ? " at " + c.saleTime : "");
// the case screen's step card is the one place to pick the sale date and time: open its fields (if folded), say why,
// and put the cursor in the date
function askSaleOnCard(msg) {
  const card = document.querySelector("#main > .nextcard"); const f = card && card.querySelector(".salefields input[type=date]"); if (!f) return;
  lienSaleShown = currentLien?.id || null; card.classList.add("showsale"); $("main").classList.remove("lienfold");
  if (msg) fieldErr(f.id, msg);
  try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); }
}
function lfield(c, path, label, opts = {}) {
  const id = "lf-" + path.replace(/\./g, "-") + (opts.suffix || ""); let v = get(c, path) ?? "";
  if (opts.type === "check") return `<div class="field check"><input type="checkbox" id="${id}" data-path="${path}" ${v ? "checked" : ""}><label for="${id}">${esc(label)}</label></div>`;
  const lab = `<label for="${id}"${opts.req ? ' class="req"' : ""}>${esc(label)}${opts.opt ? ' <span class="opt">(optional)</span>' : ""}</label>`;
  if (opts.type === "textarea") return `<div class="field wide">${lab}<textarea id="${id}" data-path="${path}" rows="2">${esc(v)}</textarea></div>`;
  // an empty time shows "No time set" (a time input can't show a placeholder of its own)
  if (opts.type === "time") return `<div class="field">${lab}<div class="timewrap ${to24(v) ? "has" : ""}"><input id="${id}" data-path="${path}" type="time" step="900" value="${esc(to24(v))}"><span class="tph" aria-hidden="true">No time set</span></div></div>`;
  return `<div class="field ${opts.wide ? "wide" : ""}">${lab}<input id="${id}" data-path="${path}" type="${opts.type || "text"}" value="${esc(v)}" ${opts.type === "date" && !opts.nomax ? `max="${todayISO()}"` : ""} ${opts.min ? `min="${esc(opts.min)}"` : ""}></div>`;
}
// every field says (required) or (optional), like the rest of the app. Required = the Kansas letters print it, so a
// blank shows as a highlighted blank in the letter (a cue only: the case still saves as you type)
function factsForm(c, veh) {
  const f = (p, l, o = {}) => lfield(c, p, l, { ...o, suffix: "-f" });
  const R = { req: true }, O = { opt: true };
  const gcsub = c.track === "gc" || c.track === "sub";
  let h = `<div class="grouplabel">Your shop</div>${f("claimant.name", "Business name", R)}${f("claimant.phone", "Phone", R)}${f("claimant.address", "Business address", { wide: true, ...R })}
    <div class="grouplabel">${veh ? "Owner" : "Property owner"}</div>${f("owner.name", "Owner name", R)}${f("owner.address", "Owner mailing address", { wide: true, ...R })}
    ${c.track === "sub" ? f("contractor.name", "General contractor", R) + f("contractor.address", "Contractor address", R) : ""}
    <div class="grouplabel">${veh ? "Vehicle" : "Property"} and money</div>`;
  if (veh) h += f("vehicle.year", "Year", R) + f("vehicle.make", "Make", R) + f("vehicle.model", "Model", R) + f("vehicle.vin", "VIN or serial", R) + f("vehicle.plate", "Plate", O) + f("lienholders", "Lienholders on the title (names and addresses, or None)", { type: "textarea", ...R });
  else h += f("property.address", "Property address", { wide: true, ...R }) + f("property.county", "County", R) + f("property.legal", "Legal description", R) + f("residential", "Someone's home (residential)", { type: "check" }) + (c.residential ? f("newResidential", "Brand-new home construction", { type: "check" }) : "");
  h += (currentLien && currentLien.job_id && jobById(currentLien.job_id) ? `<div class="field"><span class="flabel">Amount owed</span><div><b class="num">${money(c.amount)}</b></div><div class="hint">Comes from the job and updates when they pay.</div></div>` : f("amount", "Amount owed ($)", R)) + f("description", "What the work was", { type: "textarea", ...R }) + `<div class="grouplabel">Dates</div>`;
  if (c.track === "repair") h += f("dates.lastWork", "Work finished", { type: "date", ...R }) + f("dates.released", "Gave the car back (blank if you still have it)", { type: "date", ...O }) + f("dates.noticeMailed", "Notice of sale mailed", { type: "date", ...O }) + f("dates.saleDate", "Sale date", { type: "date", nomax: true, ...R }) + f("saleTime", "Sale time", { type: "time", ...O }) + f("dates.filed", "Lien filed with register of deeds", { type: "date", ...O });
  if (c.track === "tow") h += f("dates.possession", "Towed in on", { type: "date", ...R }) + f("dates.verification", "DMV verification received", { type: "date", ...O }) + f("dates.noticeMailed", "Notice of sale mailed", { type: "date", ...O }) + f("dates.saleDate", "Auction date", { type: "date", nomax: true, ...R }) + f("saleTime", "Auction time", { type: "time", ...O });
  if (gcsub) h += f("dates.lastWork", "Last day you worked or delivered materials", { type: "date", ...R }) + f("dates.filed", "Lien statement filed", { type: "date", ...R });
  return h;
}
function renderDocs() {
  const c = lienData(currentLien); const docs = K.docsFor(c);
  if (!docs.some(d => d.key === currentDoc)) currentDoc = (currentLien.status !== "open" ? "release" : null) || docs[0].key;
  if (!docs.some(d => d.key === currentDoc)) currentDoc = docs[0].key;
  $("docs").innerHTML = docs.map(d => `<button class="chipbtn docbtn" type="button" role="radio" data-doc="${d.key}" aria-checked="${d.key === currentDoc}"><span class="ck">${icon("check")}</span>${esc(titleCase(d.label))}</button>`).join("");
  const text = K.renderDoc(c, currentDoc);
  $("sheet").innerHTML = letterHtml(text, h => h.replace(/⟦(.*?)⟧/g, '<span class="ph">[$1]</span>'));
  const n = (text.match(/⟦/g) || []).length;
  $("missing").innerHTML = n ? `<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:8px"><span>${plural(n, "blank")} to fill in, highlighted.</span><button class="btn sm" type="button" data-act="fill-blanks">Fill In Blanks</button></div>` : `<div style="margin-top:8px">${icon("checkcircle")} Ready to print.</div>`;
  const pb = document.querySelector(".sheetbar [data-act=print-doc]"); if (pb) pb.innerHTML = icon("print") + (n ? "Print Draft" : "Print");
}
let saleEdited = false, saleSavedT = null;
function showSave() {
  const sv = $("saleSaved");
  if (sv) { clearTimeout(saleSavedT); sv.innerHTML = !saleEdited ? "" : saveState === "saving" ? "Saving…" : saveState === "error" ? "" : saveState === "saved" ? `${icon("check")}Saved` : "";
    if (saleEdited && saveState === "saved") saleSavedT = setTimeout(() => { if ($("saleSaved")) $("saleSaved").innerHTML = ""; saleEdited = false; }, 4000); }
  const el = $("saveState"); if (!el) return;
  el.className = "savestate" + (saveState === "error" ? " err" : "");
  el.innerHTML = saveState === "saving" ? "· Saving…" : saveState === "error" ? `· Not saved. <button class="linkbtn" type="button" data-act="retry-save">Try Again</button>` : saveState === "saved" ? "· Saved" : "";
}
function saveLienSoon(delay = 600) {
  clearTimeout(saveT); saveState = "saving"; showSave();
  const l = currentLien;
  saveT = setTimeout(async () => {
    const data = { ...l.data }; delete data.track;
    const { error } = await sb.from("shop_liens").update({ data }).eq("id", l.id);
    saveState = error ? "error" : "saved"; showSave(); if (error) toast(friendly(error));
  }, delay);
}
window.addEventListener("beforeunload", e => { if (saveState === "saving" || saveState === "error" || (modalDirty && !$("ajForm"))) { e.preventDefault(); e.returnValue = ""; } });

function earliestSale(c, mailed) {
  if (c.track === "tow") return [K.addDays(K.D(c.dates.possession), 30), K.addDays(K.D(mailed), 15)].filter(Boolean).sort((a, b) => b - a)[0] || null;
  return K.addDays(K.D(mailed), 10);
}
function stepDone(key) {
  const l = currentLien; const c = lienData(l); const ui = STEP_UI[key] || {};
  const step = guidedSteps(c).find(s => s.key === key);
  const finish = async (patch, btn) => busy(btn, async () => {
    const data = JSON.parse(JSON.stringify(l.data)); delete data.track; data.done = data.done || {};
    const prevVals = Object.fromEntries(Object.keys(patch || {}).map(p => [p, get(data, p) ?? ""])); const prevDone = !!data.done[key];
    if (patch) Object.entries(patch).forEach(([p, v]) => setp(data, p, v));
    data.done[key] = true;
    const { error } = await sb.from("shop_liens").update({ data }).eq("id", l.id);
    if (error) return toast(friendly(error));
    await closeModal(true); await reload(); route(true);
    toast("Step done. The next one is at the top.", { label: "Undo Step", run: async () => {
      const now = S.liens.find(x => x.id === l.id); if (!now) return;
      const back = JSON.parse(JSON.stringify(now.data)); delete back.track; back.done = back.done || {};
      back.done[key] = prevDone; Object.entries(prevVals).forEach(([p, v]) => setp(back, p, v));
      const { error: e2 } = await sb.from("shop_liens").update({ data: back }).eq("id", l.id);
      if (e2) return toast(friendly(e2)); await reload(); route(true); toast("Step undone.");
    } }, { ok: true });
  });
  if (ui.doc && missingFor(c).length) { toast("Fill in the details marked in red on this screen first."); const f = document.querySelector(".notice.bad input,.notice.bad textarea"); if (f) f.focus(); return; }
  if (!ui.ask) {
    confirmBox({ title: "Mark This Step Done?", body: `<b>${esc(step?.title || ui.label)}</b><br>Only mark it once it's really done. You can undo it later.`, ok: "Mark Done" }).then(ok => ok && finish(null, null));
    return;
  }
  if (ui.ask === "lienholders") {
    openModal(`<form id="slForm" novalidate><div style="display:grid;gap:18px"><h2>Lienholders</h2>
      <div class="hint">A lienholder is the bank or lender listed on the title (if the car has a loan). Every one of them gets the notice of sale. If the title shows none, type None.</div>
      <div class="field"><label class="req" for="slText">Lienholder names and mailing addresses</label><textarea id="slText" rows="3">${esc(c.lienholders || "")}</textarea></div>
      <div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit">Save</button></div></div></form>`);
    gateSave([{ id: "slText", ok: () => !!val("slText"), msg: "Type the lienholders, or None." }]);
    $("slForm").addEventListener("submit", e => { e.preventDefault(); if (!check("slText", () => val("slText") ? "" : "Type the lienholders, or None.")) return; finish({ lienholders: val("slText") }, e.submitter); });
  }
  if (ui.ask === "filed") {
    openModal(`<form id="sfForm" novalidate><div style="display:grid;gap:18px"><h2>Lien Statement Filed</h2><div class="field"><label class="req" for="sfDate">Filed on</label><input id="sfDate" type="date" max="${todayISO()}" value="${todayISO()}"></div>
      <div class="hint">This starts the 1-year clock to enforce the lien.</div><div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit">Save</button></div></div></form>`, { size: "medium" });
    gateSave([pickDate("sfDate")]);
    $("sfForm").addEventListener("submit", e => { e.preventDefault(); if (dateRule("sfDate", { required: true })) finish({ "dates.filed": val("sfDate") }, e.submitter); });
  }
  if (ui.ask === "verify") {
    openModal(`<form id="svForm" novalidate><div style="display:grid;gap:18px"><h2>DMV Verification</h2>
      <div class="field"><label for="svDate">Date you got the DMV reply <span class="opt">(leave blank if you're still waiting)</span></label><input id="svDate" type="date" max="${todayISO()}" min="${esc(c.dates.possession || "")}"></div>
      <div class="hint">Once the reply comes in, you have 15 days to mail the notice of sale.</div><div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit">Save</button></div></div></form>`);
    $("svForm").addEventListener("submit", e => { e.preventDefault(); if (dateRule("svDate", { min: c.dates.possession, minLabel: "the tow date" })) finish(val("svDate") ? { "dates.verification": val("svDate") } : null, e.submitter); });
  }
  if (ui.ask === "notice") {
    if (c.track === "tow" && !c.dates.verification) { toast("Enter the date the DMV verification came back first, under Case Details."); return; }
    // the sale date and time have one place: the step card on the case screen. With no sale date yet, the card opens
    // its sale fields and asks for it there; the sheet only shows it, with Change (which goes back to the card)
    const haveSale = !!c.dates.saleDate && !!K.D(c.dates.saleDate);
    if (!haveSale) { askSaleOnCard("Pick the sale date first. It prints on the notice."); return; }
    openModal(`<form id="snForm" novalidate><div style="display:grid;gap:18px"><h2>Notice of Sale</h2>
      <div class="hint">The notice tells the owner the sale date you picked on the case screen.</div>
      <div class="field"><label class="req" for="snMailed">Mailed certified on</label><input id="snMailed" type="date" max="${todayISO()}" value="${todayISO()}"></div>
      <div class="field" id="snSaleSum"><span class="flabel">Sale</span><div class="picked"><span class="pk-main"><span class="pk-name">${esc(saleWhenText(c))}</span><span class="pk-sub">Picked on the case screen</span></span><button class="linkbtn" type="button" id="snSaleChange" aria-label="Change sale date and time">Change</button></div></div>
      <div class="hint" id="snHint"></div>
      <div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit">Save</button></div></div></form>`);
    const tooEarly = () => { const e = earliestSale(c, val("snMailed")); return e && c.dates.saleDate < K.iso(e) ? e : null; };
    const hint = () => { const e = earliestSale(c, val("snMailed")); $("snHint").textContent = e ? `Earliest legal sale date: ${K.fmt(e)}.` : ""; if (!tooEarly()) { const sum = $("snSaleSum"); sum.classList.remove("invalid"); sum.querySelector(".fmsg")?.remove(); } };
    $("snMailed").addEventListener("input", hint); hint();
    $("snSaleChange").addEventListener("click", async () => { await closeModal(true); askSaleOnCard(""); });
    gateSave([pickDate("snMailed")]);
    $("snForm").addEventListener("submit", e => {
      e.preventDefault();
      if (!dateRule("snMailed", { required: true })) return;
      const early = tooEarly();
      if (early) { const sum = $("snSaleSum"); sum.classList.add("invalid"); let m = sum.querySelector(".fmsg"); if (!m) { m = document.createElement("div"); m.className = "fmsg"; m.setAttribute("role", "alert"); sum.appendChild(m); }
        m.innerHTML = `${icon("exclam")}<span>${esc(`The sale can't be before ${K.fmt(early)} (10 days after mailing). Tap Change to pick a later date.`)}</span>`; $("snSaleChange").focus(); return; }
      if (c.track === "tow" && c.dates.verification && K.daysFrom(K.addDays(K.D(c.dates.verification), 15)) < 0 && val("snMailed") > K.iso(K.addDays(K.D(c.dates.verification), 15))) toast("That's more than 15 days after the DMV reply. Check with an attorney.");
      finish({ "dates.noticeMailed": val("snMailed") }, e.submitter);
    });
  }
  if (ui.ask === "sale") {
    const earliest = c.dates.noticeMailed ? earliestSale(c, c.dates.noticeMailed) : null;
    openModal(`<form id="ssForm" novalidate><div style="display:grid;gap:18px"><h2>Sale Done</h2>
      <div class="field"><label class="req" for="ssDate">Date the sale happened</label><input id="ssDate" type="date" max="${todayISO()}" value="${esc(c.dates.saleDate && c.dates.saleDate <= todayISO() ? c.dates.saleDate : todayISO())}"></div>
      <div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit">Save</button></div></div></form>`);
    gateSave([pickDate("ssDate")]);
    $("ssForm").addEventListener("submit", e => { e.preventDefault(); if (dateRule("ssDate", { required: true, min: earliest ? K.iso(earliest) : null, minLabel: earliest ? K.fmt(earliest) + " (the earliest legal date)" : "" })) finish({ "dates.saleDate": val("ssDate") }, e.submitter); });
  }
}
// marking a step not done is itself reversible, so it happens right away with an Undo
async function stepUndo(key) {
  const l = currentLien;
  const data = JSON.parse(JSON.stringify(l.data)); delete data.track; data.done = { ...(data.done || {}) };
  const was = { done: !!data.done[key], skip: !!data.done.extensionSkip };
  if (key === "extension") delete data.done.extensionSkip;
  data.done[key] = false;
  const { error } = await sb.from("shop_liens").update({ data }).eq("id", l.id); if (error) return toast(friendly(error));
  await reload(); route(true);
  toast("Step moved back to the to-do list.", { label: "Undo", run: async () => {
    const now = S.liens.find(x => x.id === l.id); if (!now) return;
    const back = JSON.parse(JSON.stringify(now.data)); delete back.track; back.done = { ...(back.done || {}) }; back.done[key] = was.done; if (was.skip) back.done.extensionSkip = true;
    const { error: e2 } = await sb.from("shop_liens").update({ data: back }).eq("id", l.id); if (e2) return toast(friendly(e2)); await reload(); route(true);
  } });
}
async function stepSkip(key) {
  const l = currentLien; const c = lienData(l);
  if (!(await confirmBox({ title: "Skip the Extension?", body: "You'll file the lien by the regular deadline.", ok: "Skip Extension" }))) return;
  c.done.extensionSkip = true; const data = { ...c }; delete data.track;
  const { error } = await sb.from("shop_liens").update({ data }).eq("id", l.id); if (error) return toast(friendly(error));
  await reload(); route(true);
}
async function closeLienCase() {
  const l = currentLien; const job = l.job_id && jobById(l.job_id);
  openModal(`<div style="display:grid;gap:18px"><h2>Close Case</h2>
    <div class="choices">${job && job.status !== "paid" ? `<button type="button" class="choice" id="clPaid"><b>They Paid</b><span>Add the payment. The case closes on its own.</span></button>` : ""}
      <button type="button" class="choice" id="clGive"><b>Close Without Payment</b><span>You're writing it off or stopping the lien. Today stops reminding you about this invoice.</span></button></div>
    <div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button></div></div>`);
  if ($("clPaid")) $("clPaid").addEventListener("click", async () => { await closeModal(true); payModal(job); });
  $("clGive").addEventListener("click", async () => {
    await closeModal(true);
    if (!(await confirmBox({ title: "Close Without Payment?", body: "The invoice stays on record under Written Off, but Today won't remind you about it anymore. You can reopen the case later.", ok: "Close Case" }))) return;
    const data = JSON.parse(JSON.stringify(l.data)); delete data.track; data.writtenOff = true;
    const { error } = await sb.from("shop_liens").update({ status: "closed", data }).eq("id", l.id); if (error) return toast(friendly(error));
    await reload(); route(true); toast("Case closed. The invoice is under Written Off in Money Owed.");
  });
}
function printDoc(key) {
  const c = lienData(currentLien); const k = key || currentDoc; const label = K.docsFor(c).find(d => d.key === k)?.label || "Document";
  const text = K.renderDoc(c, k);
  const blanks = (text.match(/⟦/g) || []).length;
  const go2 = () => {
    const w = window.open("", "_blank");
    if (!w) { toast("The print window was blocked. Allow pop-ups for daleskc.com, or use Copy Text."); return; }
    w.document.write(`<!doctype html><html><head><meta charset="utf-8">${PW_VIEWPORT}<title>${esc(label)}</title><style>${LETTER_CSS}${PW_CLOSE_CSS}</style></head><body>${PW_CLOSE}${letterHtml(text.replace(/⟦(.*?)⟧/g, "________________"), h => h)}</body></html>`);
    w.document.close(); w.focus(); setTimeout(() => w.print(), 250);
  };
  if (blanks) alertBox({ title: `${plural(blanks, "Blank")} Still Empty`, body: "The printout will have lines to fill in by hand. It's better to fill them in under Case Details first.", buttons: [{ label: "Fill In Blanks", value: "fill", role: "default" }, { label: "Print Anyway", value: "print" }, { label: "Cancel", value: null, role: "cancel" }] }).then(v => { if (v === "print") go2(); else if (v === "fill") { const d = $("factsPanel"); if (d) { d.open = true; d.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } } });
  else go2();
}

// ================= SETTINGS =================
function renderSettings() {
  const a = S.account;
  const big = document.documentElement.classList.contains("big");
  const r = (ic, t, s, act, extra = "", trail = chev()) => `<button class="row" type="button" data-act="${act}" ${extra}><span class="lead">${icon(ic, "icon tint")}<span style="min-width:0"><span class="t">${t}</span>${s ? `<span class="s" style="display:block">${s}</span>` : ""}</span></span>${trail}</button>`;
  $("main").innerHTML = `
    <div class="pagehead"><h1 class="large">Settings</h1><p class="lede">Signed in as <span class="selectable">${esc(S.user.email)}</span></p></div>
    <div class="twocol">
      <div style="display:grid;gap:24px;min-width:0">
        <section class="group" aria-labelledby="stShopH"><h2 class="ghead" id="stShopH">Shop</h2>
          <div class="list">${S.isOwner ? r("building", "Shop Info", esc([a.name, a.phone].filter(Boolean).join(" · ")), "edit-shop") : `<div class="row"><span class="lead">${icon("building")}<span><span class="t">${esc(a.name)}</span><span class="s" style="display:block">${esc(a.address)}${a.phone ? " · " + esc(a.phone) : ""}</span></span></span></div>`}</div>
          <p class="gfoot">${S.isOwner ? "Printed on every invoice, letter and lien form." : "Only the owner or a co-owner can change shop info."}</p></section>
        <section class="group" aria-labelledby="stDispH"><h2 class="ghead" id="stDispH">Display</h2>
          <div class="list"><label class="row" for="bigSw"><span class="lead">${icon("text", "icon tint")}<span class="t">Larger Text</span></span><input type="checkbox" role="switch" class="switch" id="bigSw" data-act="text-size" ${big ? "checked" : ""}></label></div>
          <p class="gfoot">When on, the words and buttons on each screen are bigger on this device. The iPhone's own text size setting works too.</p></section>
        <section class="group" aria-labelledby="stHelpH"><h2 class="ghead" id="stHelpH">Help</h2>
          <div class="list"><a class="row" href="#help"><span class="lead">${icon("help", "icon tint")}<span class="t">How to Use Shop Portal</span></span>${chev()}</a>
            ${S.isOwner ? r("phone", "Who to Call for Help", esc([a.help_name || "Dale Jr.", a.help_phone].filter(Boolean).join(" · ")), "edit-help") : ""}</div></section>
        <section class="group" aria-labelledby="stAppH"><h2 class="ghead" id="stAppH">Shop Portal</h2>
          <div class="list">
            ${coarse ? `<a class="row" href="install.html"><span class="lead">${icon("download", "icon tint")}<span class="t">Add to Home Screen</span></span>${chev()}</a>` : `<a class="row" href="qr.html" target="_blank" rel="noopener"><span class="lead">${icon("qr", "icon tint")}<span style="min-width:0"><span class="t">Print Install Sign</span><span class="s" style="display:block">A QR code staff can scan to put the app on their phone</span></span></span>${chev()}</a>`}
            <button class="row" type="button" data-act="install" id="installBtn" ${deferredInstall ? "" : "hidden"}><span class="lead">${icon("download", "icon tint")}<span class="t">Install on This Computer</span></span>${chev()}</button>
          </div></section>
        <section class="group" aria-labelledby="stBkH"><h2 class="ghead" id="stBkH">Backup</h2>
          <div class="list">${r("download", "Download Jobs", "", "backup", 'data-id="jobs"', "")}${r("download", "Download Customers", "", "backup", 'data-id="customers"', "")}${r("download", "Download Payments", "", "backup", 'data-id="payments"', "")}</div>
          <p class="gfoot">Spreadsheet copies you can open in Excel, Numbers or Google Sheets. Everything is also backed up automatically every day.</p></section>
      </div>
      <div style="display:grid;gap:24px;min-width:0">
        <section class="group" aria-labelledby="stTeamH"><h2 class="ghead" id="stTeamH">Team</h2>
          <div class="list">
            <div class="row"><span class="lead">${icon("person")}<span class="member"><span class="memail">Shop owner${S.isDale ? " (you)" : ""}</span>${S.isDale ? `<span class="small selectable mail">${esc(S.user.email)}</span>` : ""}</span></span></div>
            ${S.members.filter(m => m.active).map(m => `<div class="row"><span class="lead">${icon("person")}<span class="member"><span class="memail">Team member${m.user_id === S.user.id ? " (you)" : ""}</span>${m.email ? `<span class="small selectable mail">${esc(m.email)}</span>` : ""}${m.co_owner ? `<span><span class="chip done">Co-owner</span></span>` : ""}</span></span>
              ${S.isOwner && m.user_id !== S.user.id ? `<div class="acts"><button class="btn sm" type="button" data-act="toggle-coowner" data-id="${m.user_id}">${m.co_owner ? "Make Regular Member…" : "Make Co‑owner…"}</button><button class="btn sm destructive" type="button" data-act="rm-member" data-id="${m.user_id}">Remove from Shop…</button></div>` : ""}</div>`).join("")}
            ${S.invites.filter(i => i.active).map(i => `<div class="row"><span class="lead">${icon("clock")}<span class="member"><span class="memail">Invited</span><span class="small selectable mail">${esc(i.email)}</span><span class="small">Hasn't signed in yet.</span></span></span>${S.isOwner ? `<div class="acts"><button class="btn sm destructive" type="button" data-act="rm-invite" data-id="${esc(i.email)}">Cancel Invite</button></div>` : ""}</div>`).join("")}
            ${S.isOwner ? r("team", "Add Member…", "", "add-member", "", "") : ""}
          </div>
          <p class="gfoot">People who can sign in and use the portal. Co‑owners can also change shop info and the team.</p></section>
        <section class="group" aria-labelledby="stAccH"><h2 class="ghead" id="stAccH">Account</h2>
          <div class="list">${r("key", "Change Password…", "", "change-pw", "", "")}
            <button class="row danger" type="button" data-act="sign-out"><span class="lead">${icon("out")}<span class="t">Sign Out</span></span></button></div></section>
      </div>
    </div>
    ${LEGAL}`;
}
function shopModal() {
  const a = S.account;
  openModal(`<form id="shopForm" novalidate><div style="display:grid;gap:18px"><h2>Shop Info</h2><div class="hint">Printed on every invoice, letter and lien form.</div>
    <div class="field"><label class="req" for="stName">Business name</label><input id="stName" autocomplete="organization" value="${esc(a.name)}"></div>
    <div class="field"><label class="req" for="stAddr">Address</label><textarea id="stAddr" rows="2" autocomplete="street-address">${esc(a.address)}</textarea></div>
    <div class="field"><label class="req" for="stPhone">Phone</label><input id="stPhone" type="tel" inputmode="tel" autocomplete="tel" value="${esc(a.phone)}" placeholder="e.g. (913) 555-0100"><div class="hint">Customers call this number. It prints on every invoice, reminder and letter.</div></div>
    <div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit">Save</button></div></div></form>`);
  gateSave([{ id: "stName", ok: () => !!val("stName"), msg: "Enter the business name." }, { id: "stAddr", ok: () => !!val("stAddr"), msg: "Enter the business address." }, { id: "stPhone", ok: () => !!val("stPhone"), msg: "Enter the shop's phone number. It prints on every invoice, reminder and letter." }]);
  $("shopForm").addEventListener("submit", async e => {
    e.preventDefault(); if (!S.isOwner) return; let ok = true;
    ok = check("stName", () => val("stName") ? "" : "Enter the business name.") && ok;
    ok = check("stAddr", () => val("stAddr") ? "" : "Enter the business address.") && ok;
    ok = check("stPhone", () => !val("stPhone") ? "Enter the shop's phone number. It prints on every invoice, reminder and letter." : !phoneOk(val("stPhone")) ? "Enter a 10-digit phone number, like (913) 555-0100." : "") && ok;
    if (!ok) return;
    await busy(e.submitter, async () => {
      const prev = { name: S.account.name || "", address: S.account.address || "", phone: S.account.phone || "" };
      const now = { name: val("stName"), address: val("stAddr"), phone: fmtPhone(val("stPhone")) };
      const { error } = await sb.from("shop_accounts").update(now).eq("id", S.account.id); if (error) return toast(friendly(error));
      const n = await syncShopToLiens(prev, now);
      await reload(); await closeModal(true); route(true);
      toast(n ? `Shop info saved. ${n === 1 ? "1 open lien case" : n + " open lien cases"} updated.` : "Shop info saved. New letters and invoices use it.", null, { ok: true });
    });
  });
}
function helpModal() {
  const a = S.account;
  openModal(`<form id="helpForm" novalidate><div style="display:grid;gap:18px"><h2>Who to Call</h2><div class="hint">Shows a Call button on the Help screen.</div>
    <div class="field"><label for="hpName">Name <span class="opt">(optional)</span></label><input id="hpName" autocomplete="off" value="${esc(a.help_name || "Dale Jr.")}"></div>
    <div class="field"><label class="req" for="hpPhone">Phone</label><input id="hpPhone" type="tel" inputmode="tel" autocomplete="off" value="${esc(a.help_phone || "")}" placeholder="e.g. (913) 555-0100"></div>
    <div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit">Save</button></div></div></form>`);
  $("helpForm").addEventListener("submit", async e => {
    e.preventDefault();
    if (!check("hpPhone", () => phoneOk(val("hpPhone")) ? "" : "Enter a 10-digit phone number.")) return;
    await busy(e.submitter, async () => { const { error } = await sb.from("shop_accounts").update({ help_name: val("hpName") || "Dale Jr.", help_phone: fmtPhone(val("hpPhone")) }).eq("id", S.account.id); if (error) return toast(friendly(error)); await reload(); await closeModal(true); route(true); toast("Saved. The Help screen has a Call button now.", null, { ok: true }); });
  });
}
function memberModal() {
  openModal(`<form id="invForm" novalidate><div style="display:grid;gap:18px"><h2>Add Member</h2>
    <div class="field"><label class="req" for="invEmail">Their email</label><input id="invEmail" type="email" inputmode="email" autocapitalize="off" autocomplete="off" placeholder="e.g. name@gmail.com"></div>
    <div class="hint">Then tell them: open daleskc.com/portal, tap Create Account, use this same email, then tap the link in the email they get.</div>
    <div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit" data-busy="Adding…">Add</button></div></div></form>`);
  gateSave([{ id: "invEmail", ok: () => !!val("invEmail"), msg: "Enter their full email address, like name@gmail.com." }]);
  $("invForm").addEventListener("submit", async e => {
    e.preventDefault(); const em = val("invEmail").toLowerCase();
    if (!check("invEmail", () => { const x = val("invEmail").toLowerCase();
      return !x || !emailOk(x) ? "Enter their full email address, like name@gmail.com." : x === (S.user.email || "").toLowerCase() ? "That's your own email. Enter the new team member's email."
        : S.members.some(m => m.active && m.email === x) || S.invites.some(i => i.active && i.email === x) ? "They're already on the team." : ""; })) return;
    await busy(e.submitter, async () => {
      const { error } = await sb.from("shop_invites").upsert({ account_id: S.account.id, email: em, active: true });
      if (error) return toast(friendly(error)); await reload(); await closeModal(true); route(true); toast(`${em} added. Tell them to create an account at daleskc.com/portal.`, null, { ok: true });
    });
  });
}
function passwordModal() {
  openModal(`<form id="pwForm" novalidate><div style="display:grid;gap:18px"><h2>Change Password</h2>
    <input type="email" autocomplete="username" value="${esc(S.user.email)}" hidden>
    <div class="field"><label class="req" for="pw1">New password</label><input id="pw1" type="password" autocomplete="new-password"><div class="hint">Use at least 8 characters.</div></div>
    <div class="field"><label class="req" for="pw2">Type it again</label><input id="pw2" type="password" autocomplete="new-password"></div>
    <div class="modalfoot"><button class="btn" type="button" data-act="close">Cancel</button><button class="btn primary" type="submit">Save</button></div></div></form>`);
  gateSave([{ id: "pw1", ok: () => !!$("pw1").value, msg: "Type a new password, at least 8 characters." }, { id: "pw2", ok: () => !!$("pw2").value, msg: "Type the same password again." }]);
  $("pw1").addEventListener("blur", () => fieldErr("pw1", $("pw1").value && $("pw1").value.length < 8 ? "Use at least 8 characters." : ""));
  $("pwForm").addEventListener("submit", async e => {
    e.preventDefault(); const a1 = $("pw1").value, a2 = $("pw2").value;
    if (!check("pw1", () => $("pw1").value.length < 8 ? "Use at least 8 characters." : "")) return;
    if (!check("pw2", () => $("pw1").value !== $("pw2").value ? "The two passwords don't match. Type the same password twice." : "")) return;
    await busy(e.submitter, async () => { const { error } = await sb.auth.updateUser({ password: a1 }); if (error) return toast(friendly(error)); await closeModal(true); toast("Password changed.", null, { ok: true }); });
  });
}
// Larger Text makes the root 1.25x the size it would otherwise be, so it always adds to the iPhone's own text size
// (font: -apple-system-body) instead of replacing it with a fixed 20px. The root is measured without .big, then
// --big-root is set; it's measured again whenever the app comes back to the screen, in case the system size changed.
let sysRoot = 16;
function measureRoot() {
  const el = document.documentElement; const on = el.classList.contains("big");
  if (on) el.classList.remove("big");
  sysRoot = parseFloat(getComputedStyle(el).fontSize) || 16;
  if (on) el.classList.add("big");
  el.style.setProperty("--big-root", Math.round(sysRoot * 1.25 * 100) / 100 + "px");
  return sysRoot;
}
// the system text is already large (19px or more, one step up from the iPhone's default): don't suggest Larger Text
const sysTextLarge = () => sysRoot >= 19;
function setBig(on) {
  measureRoot();
  document.documentElement.classList.toggle("big", on);
  try { localStorage.setItem("dab.big", on ? "1" : ""); } catch (e) { /* private mode */ }
}

// ================= global click handling =================
document.addEventListener("click", async e => {
  if ($("appView").hidden) return;
  const t = e.target.closest("[data-act],[data-bucket],[data-doc],[data-href],[data-ajpick],[data-ajrm],[data-ajchip],[data-ajstart],[data-viewphoto],[data-paypick],[data-remsend]");
  if (!t) return;
  const id = t.dataset.id;
  if (t.dataset.href && !e.target.closest("button,a,label,input")) { go(t.dataset.href); return; }
  if (t.dataset.bucket) { if (t.getAttribute("aria-disabled") === "true") return; setMoneyFilter(t.dataset.bucket); const nb = document.querySelector(`.agechip[data-bucket="${arBucket}"]`); if (nb) nb.focus({ preventScroll: true }); return; }
  if (t.dataset.doc && !t.dataset.act) { currentDoc = t.dataset.doc; renderDocs(); const nb = document.querySelector(`.docbtn[data-doc="${currentDoc}"]`); if (nb) nb.focus(); return; }
  if (t.dataset.paypick) { const j = jobById(t.dataset.paypick); await closeModal(true); if (j) payModal(j, { fromPick: true }); return; }
  if (t.dataset.remsend) { if (!navigator.onLine && t.dataset.remsend !== "copy") { toast(NEEDS_NET); return; } const j = jobById(id); if (j) remSend(t.dataset.remsend, j, t); return; }
  if (t.dataset.ajchip) { const el = $(t.dataset.for || "ajWork"); if (!el) return; el.value = workToggle(el.value, t.dataset.ajchip); syncWorkChips(el.id); modalDirty = true; if (el.id === "ajWork" && AJ && $("ajForm")) saveDraft(); return; }
  // add-a-job form
  if (AJ && $("ajForm")) {
    if (t.dataset.ajpick) return ajPick(t.dataset.ajpick);
    if (t.dataset.ajrm) { AJ.photos.splice(+t.dataset.ajrm, 1); ajThumbs(); return; }
    if (t.dataset.ajstart) { AJ.start = t.dataset.ajstart; fieldErr("ajHere", ""); modalDirty = true; $("modal").querySelectorAll("[data-ajstart]").forEach(b => { b.setAttribute("aria-checked", b === t); b.setAttribute("aria-pressed", b === t); }); saveDraft(); return; }
  }
  if (t.dataset.viewphoto) { const p = S.photos.find(x => x.id === t.dataset.viewphoto); if (p) viewPhoto(p); return; }
  const act = t.dataset.act; if (!act) return;
  const j = id ? jobById(id) : null;
  const OFFLINE_OK = new Set(["close", "back", "all-tasks", "new-job", "new-job-for", "search", "tip-off", "text-size", "aj-unpick", "print-doc", "copy-doc", "retry-queue", "discard-queue", "pause-upload", "resume-upload", "invoice", "print-invoice", "backup", "install", "print-help", "big-text"]);
  const QUEUE_OK = new Set(["stage-start", "stage-done", "stage-invoice", "stage-back", "pay", "pay-pick"]);
  // Copy Message in a send sheet works offline; Text and Email there need the internet
  if (!navigator.onLine && (act === "link-send" ? t.dataset.how !== "copy" : !OFFLINE_OK.has(act) && !QUEUE_OK.has(act))) { if (t.type === "checkbox") t.checked = !t.checked; toast(NEEDS_NET); return; }
  if (j && j._pending && !OFFLINE_OK.has(act) && !QUEUE_OK.has(act)) { toast("This job is still uploading. Try again in a minute."); return; }
  switch (act) {
    case "close": e.preventDefault(); if (t.tagName === "A") { await closeModal(true); go(t.getAttribute("href").slice(1)); } else closeModal(); return;
    case "back": return goBack();
    case "new-job": return newJob();
    case "cust-link": return j && busy(t, () => customerLink(j));
    case "link-send": return j && linkSend(t.dataset.how, j, t);
    case "link-off": return j && linkOff(j);
    case "link-preview": e.preventDefault(); return j && linkPreview(j, t);
    case "print-help": return printText("Shop Portal help", "DALE'S AUTO BODY · SHOP PORTAL\nHow to use it\n\n" + HELP.map(([a, b], i) => `${i + 1}. ${a.toUpperCase()}\n   ${b}`).join("\n\n") + "\n\nWebsite: daleskc.com/portal");
    case "big-text": { const on = !document.documentElement.classList.contains("big"); setBig(on); if (!$("overlay").hidden) await closeModal(true); const fromToday = parseHash().view === "home"; route(!fromToday); if (fromToday) window.scrollTo(0, 0); toast(on ? "Larger Text is on." : "Larger Text is off.", on ? { label: "Undo", run: () => { setBig(false); route(true); toast("Larger Text is off.", null, { ok: true }); } } : null, { ok: true }); return; }
    case "text-size": {
      // the switch stays under the finger: the page grows or shrinks around it instead of it jumping away
      const row0 = $("bigSw")?.closest(".row"); const y0 = row0 ? row0.getBoundingClientRect().top : null;
      setBig(t.type === "checkbox" ? t.checked : id === "big"); route(true);
      const sw = $("bigSw"); const row1 = sw?.closest(".row");
      if (row1 && y0 != null) window.scrollBy({ top: row1.getBoundingClientRect().top - y0, behavior: "instant" });
      if (sw) sw.focus({ preventScroll: true }); return; }
    case "tip-off": { tipOff = true; try { localStorage.setItem("dab.tipoff", "1"); } catch (e2) { /* private mode */ } route(true); return; }
    case "all-tasks": showAllTasks = !showAllTasks; return route(true);
    case "search": return openSearch();
    case "invoice": return j && invoiceModal(j);
    case "print-invoice": if (j && j.status === "invoiced") { markSent(j); route(true); } return j && printHtml(docKind(j) + " - " + (cust(j.customer_id)?.name || ""), invoiceHtml(j), INV_CSS);
    case "email-invoice": { if (!j) return; const c = cust(j.customer_id); if (!c?.email) return; if (j.status === "invoiced") { markSent(j); route(true); } return busy(t, () => emailOrMailto(c.email, `${docKind(j)} from ${S.account.name}: ${vehicleText(j)}`, invoiceText(j))); }
    case "backup": return backup(id);
    case "install": if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; t.hidden = true; } return;
    case "aj-unpick": return ajUnpick();
    case "del-photo": { const p = S.photos.find(x => x.id === id); return p && deletePhoto(p); }
    case "pause-upload": uploadPaused = true; pendingBar(); return;
    case "resume-upload": uploadPaused = false; pendingBar(); return flushQueue();
    case "retry-queue": { uploadPaused = false; for (const it of await IDB.all()) if (it.error) { delete it.error; await IDB.put(it); } await mergePending(); route(true); return flushQueue(); }
    case "discard-queue": {
      const all = await IDB.all(); const jobOf = i => i.jobId || i.job?.id || i.row?.job_id;
      const deadJobs = new Set(all.filter(i => i.error && i.type === "job").map(i => i.job.id));
      const bad = all.filter(i => i.error || deadJobs.has(jobOf(i)));
      const extra = bad.length - all.filter(i => i.error).length;
      if (!(await confirmBox({ title: `Delete ${plural(bad.length, "Unsent Change")}?`, body: `These are deleted from this device and never uploaded:<ul style="margin:8px 0 0;padding-inline-start:20px">${bad.map(i => { const jj = jobById(jobOf(i)); const nm = jj ? jobName(jj) : i.job ? `${i.customer?.name || cust(i.job.customer_id)?.name || "No customer"} · ${[i.job.vehicle?.year, i.job.vehicle?.make, i.job.vehicle?.model].filter(Boolean).join(" ")}` : "a job";
        return `<li>${esc(i.type === "job" ? "New job: " + nm : i.type === "pay" ? `Payment of ${money(i.row.amount)} on ${nm}` : i.type === "photo" ? "Photo on " + nm : "A change to " + nm)}</li>`; }).join("")}</ul>${extra ? `<div style="margin-top:8px">That includes ${plural(extra, "item")} added to a job that never uploaded.</div>` : ""}`, ok: "Delete Changes", danger: true }))) return;
      for (const it of bad) await IDB.del(it.qid); await mergePending(); saveSnapshot(); if (navigator.onLine) await reload(); return route(true); }
    case "new-job-for": return newJob(id);
    case "pay-pick": return payPick();
    case "pay-back": { await closeModal(); if ($("overlay").hidden) payPick(); return; }
    case "pay": return j && payModal(j);
    case "void-pay": return voidPayment(id);
    case "remind": return j && remindModal(j);
    case "start-lien": return j && startLien(j);
    case "stage-start": return j && busy(t, () => setStage(j, { status: "in_progress" }, `${jobRef(j)} is in the shop now.`, { status: "estimate" }, "Undo Start Work"));
    case "stage-done": return j && stageDone(j);
    case "stage-invoice": return j && stageInvoice(j);
    case "stage-back": return j && busy(t, () => stageBack(j));
    case "edit-job": return j && editJob(j, t.dataset.focus);
    case "del-job": return j && deleteJob(j);
    case "new-customer": return customerModal(null);
    case "edit-customer": return customerModal(cust(id));
    case "del-customer": return deleteCustomer(cust(id));
    case "step-done": return t.dataset.pick === "sale" && currentLien && lienNeedsSale(lienData(currentLien), t.dataset.step) ? askSaleOnCard("") : stepDone(t.dataset.step);
    case "lien-sale-show": { const card = t.closest(".nextcard"); if (!card) return; lienSaleShown = currentLien?.id || null; card.classList.add("showsale"); $("main").classList.remove("lienfold"); const f = card.querySelector(".salefields input"); if (f) { try { f.focus({ preventScroll: true }); } catch (e2) { f.focus(); } } return; }
    case "lien-step": { go("lien/" + id); const key = t.dataset.step, pick = t.dataset.pick === "sale"; let n = 0; const run = () => { if (currentLien && currentLien.id === id && $("main").dataset.view === "lien") { if (pick && lienNeedsSale(lienData(currentLien), key)) askSaleOnCard(""); else stepDone(key); } else if (n++ < 60) requestAnimationFrame(run); }; requestAnimationFrame(run); return; }
    case "step-undo": return stepUndo(t.dataset.step);
    case "step-skip": return stepSkip(t.dataset.step);
    case "print-doc": return printDoc(t.dataset.doc);
    case "copy-doc": { const text = K.renderDoc(lienData(currentLien), currentDoc).replace(/⟦(.*?)⟧/g, "[$1]"); try { await navigator.clipboard.writeText(text); toast("Letter copied.", null, { ok: true }); } catch { const r = document.createRange(); r.selectNodeContents($("sheet")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast((coarse ? "Letter selected. Tap Copy in the menu that appears." : "Letter selected. Copy it with Ctrl+C or Command-C.")); } return; }
    case "retry-save": return saveLienSoon(0);
    case "fill-blanks": { const d = $("factsPanel"); if (!d) return; d.open = true; const empty = [...d.querySelectorAll("input[data-path]:not([type=checkbox]),textarea[data-path]")].find(i => !i.value.trim()); d.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); if (empty) setTimeout(() => empty.focus({ preventScroll: true }), 350); return; }
    case "close-lien": return closeLienCase();
    case "reopen-lien": return busy(t, async () => { { const rj = currentLien.job_id && jobById(currentLien.job_id); if (rj && !(balance(rj) > 0)) return toast("This job is paid in full, so there's nothing to collect."); } const rd = JSON.parse(JSON.stringify(currentLien.data)); delete rd.track; delete rd.writtenOff; const { error } = await sb.from("shop_liens").update({ status: "open", data: rd }).eq("id", currentLien.id); if (error) return toast(friendly(error)); await reload(); route(true); return toast("Case reopened.", null, { ok: true }); });
    case "del-lien": { if (!(await confirmBox({ title: "Delete This Lien Case?", body: "Its steps and dates are permanently deleted. The job and payments stay.", ok: "Delete Lien Case", danger: true }))) return; const { error } = await sb.from("shop_liens").delete().eq("id", currentLien.id); if (error) return toast(friendly(error)); await reload(); go("liens"); return toast("Lien case deleted."); }
    case "edit-shop": return S.isOwner && shopModal();
    case "edit-help": return S.isOwner && helpModal();
    case "add-member": return S.isOwner && memberModal();
    case "change-pw": return passwordModal();
    case "rm-member": { const m = S.members.find(x => x.user_id === id); if (!(await confirmBox({ title: "Remove from Shop?", body: `${esc(m?.email || "They")} won't be able to sign in to Shop Portal anymore.`, ok: "Remove from Shop", danger: true }))) return; const { error } = await sb.from("shop_members").update({ active: false }).eq("account_id", S.account.id).eq("user_id", id); if (error) return toast(friendly(error)); await reload(); route(true); return toast("Removed from the shop."); }
    case "toggle-coowner": { const m = S.members.find(x => x.user_id === id); if (!m) return; if (!(await confirmBox({ title: m.co_owner ? "Make Regular Member?" : "Make Co-owner?", body: m.co_owner ? "They keep using the portal but can't change shop info or the team." : "They'll be able to change shop info and add or remove team members.", ok: m.co_owner ? "Make Regular Member" : "Make Co-owner" }))) return; const { error } = await sb.from("shop_members").update({ co_owner: !m.co_owner }).eq("account_id", S.account.id).eq("user_id", id); if (error) return toast(friendly(error)); await reload(); route(true); return; }
    case "rm-invite": { const { error } = await sb.from("shop_invites").update({ active: false }).eq("account_id", S.account.id).eq("email", id); if (error) return toast(friendly(error)); await reload(); route(true); return toast("Invite canceled."); }
    case "sign-out": {
      await mergePending(); const n = queueCache.length;
      if (!(await confirmBox({ title: "Sign Out?", body: n ? `<b>${plural(n, "change")} on this device ${n === 1 ? "hasn't" : "haven't"} uploaded yet</b> and will be lost. Get online first if you can.` : "You'll need your email and password to sign back in.", ok: "Sign Out", danger: true }))) return;
      try { localStorage.setItem(LAST_EMAIL_KEY, S.user?.email || ""); } catch {}
      for (const it of queueCache) await IDB.del(it.qid).catch(() => {});
      try { localStorage.removeItem(SNAP_KEY); localStorage.removeItem(ROUTE_KEY); localStorage.removeItem("dab.tabs.v1"); localStorage.removeItem(RECENT_KEY); localStorage.removeItem(DRAFT_KEY); localStorage.removeItem(SENT_KEY); } catch {}
      sentMarks = {};
      userSignedOut = true; await sb.auth.signOut(); return; }
  }
});
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-href]")) { e.preventDefault(); go(e.target.dataset.href); } });

document.addEventListener("change", e => {
  const t = e.target; if (!t.dataset || !t.dataset.addphoto || !t.files?.length) return;
  const j = jobById(t.dataset.addphoto); if (j) addPhotoToJob(j, t.files); t.value = "";
});
// photo buttons are real buttons (keyboard, screen reader, Voice Control); each opens the hidden file picker after it
document.addEventListener("click", e => { const b = e.target.closest?.("[data-pickfile]"); if (!b) return; const inp = b.nextElementSibling; if (inp && inp.type === "file") inp.click(); });
// drag photos onto the drop area (computers)
["dragenter", "dragover"].forEach(ev => document.addEventListener(ev, e => { const z = e.target.closest?.("[data-drop]"); if (!z) return; e.preventDefault(); z.classList.add("over"); }));
document.addEventListener("dragleave", e => { const z = e.target.closest?.("[data-drop]"); if (z && !z.contains(e.relatedTarget)) z.classList.remove("over"); });
document.addEventListener("drop", e => {
  const z = e.target.closest?.("[data-drop]"); if (!z) return; e.preventDefault(); z.classList.remove("over");
  const files = [...(e.dataTransfer?.files || [])]; const j = jobById(z.dataset.drop);
  if (j && files.length) addPhotoToJob(j, files);
});
// lien case-detail edits: save as you type, validate dates
document.addEventListener("input", e => {
  const t = e.target; if (!currentLien || !t.dataset.path || !$("main").contains(t)) return;
  const c = lienData(currentLien);
  let v = t.type === "checkbox" ? t.checked : t.type === "time" ? to12(t.value) : t.value;
  if (t.dataset.path === "vehicle.vin") { const r = vinCheck(v); fieldErr(t.id, r.ok ? "" : r.msg); fieldWarn(t.id, r.ok ? r.warn || "" : ""); if (!r.ok) return; }
  if (t.dataset.path === "amount" && v !== "" && Number.isNaN(parseMoney(v))) { fieldErr(t.id, "Enter a dollar amount, like 2400 or 2400.50."); return; } else if (t.dataset.path === "amount") fieldErr(t.id, "");
  if (t.type === "date" && v && t.max && v > t.max && t.dataset.path !== "dates.saleDate") { fieldErr(t.id, "That date is in the future. Use today or earlier."); return; } else if (t.type === "date") fieldErr(t.id, "");
  if (typeof v === "string") v = t.dataset.path === "amount" ? String(parseMoney(v) ?? "") : v.trim();
  setp(c, t.dataset.path, v);
  document.querySelectorAll(`[data-path="${t.dataset.path}"]`).forEach(o => { if (o !== t) { if (o.type === "checkbox") o.checked = !!v; else if (o.type === "time") o.value = to24(v); else o.value = v; } if (o.type === "time") o.closest(".timewrap")?.classList.toggle("has", !!o.value); });
  saleEdited = !!t.closest(".salefields");
  saveLienSoon();
  if (/^dates\.|^saleTime$/.test(t.dataset.path)) lienRefreshCard();
});
document.addEventListener("change", e => {
  const t = e.target; if (!currentLien || !t.dataset.path || !$("main").contains(t)) return;
  if (t.dataset.path === "residential" || t.dataset.path === "newResidential") { const c = lienData(currentLien); if (t.dataset.path === "residential" && !t.checked) c.newResidential = false; clearTimeout(saveT); saveLienSoon(0); setTimeout(() => route(true), 50); return; }
  if (document.activeElement && document.activeElement.closest(".notice")) return;
  clearTimeout(saveT); saveLienSoon(0); setTimeout(() => { renderDocs(); }, 0);
});
document.addEventListener("focusout", e => {
  const t = e.target; if (!currentLien || !t.dataset?.path || !t.closest?.(".notice")) return;
  setTimeout(() => { if (!document.activeElement?.closest?.(".notice")) route(true); }, 700);
});

// ---- keep phone numbers, money, dates and times on one line; let long emails break only at @ and dots ----
// Short hyphenated words stay whole too, so a car never splits at its hyphen ("2014 Ford F-" / "150", "Mercedes-" /
// "Benz"); long hyphenated names are left free to wrap, so they can never push past the edge of a narrow screen.
// Runs on every DOM change (screens, sheets, alerts, toasts), so no template has to remember it. Text nodes only:
// input values and stored data are never touched, and copied text is unchanged.
const TOKEN_RX = /[−-]?\$[\d,]+(?:\.\d\d)?|\(\d{3}\) \d{3}-\d{4}|\b\d{3}-\d{3}-\d{4}\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2}(?:, \d{4})?\b|\b\d{1,2}:\d\d ?[AP]M\b|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\b(?:Claim|Policy|PO|P\.O\.|Check) ?(?:#|No\.) ?[A-Za-z0-9]+(?:[-/.][A-Za-z0-9]+)*|[A-Za-z0-9]+(?:-[A-Za-z0-9]+)+/g;
const HYPHEN_MAX = 14; // "Mercedes-Benz", "F-150", "CX-5", a plate; not "Montgomery-Smythe" or a long claim number
const TOKEN_SKIP = "script,style,textarea,input,select,option,svg,.tok,[contenteditable]";
function keepTokens(root) {
  if (!root || root.nodeType !== 1 && root.nodeType !== 3) return;
  const nodes = [];
  if (root.nodeType === 3) nodes.push(root);
  else { if (root.closest(TOKEN_SKIP)) return; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) nodes.push(n); }
  nodes.forEach(n => {
    const el = n.parentElement; let tx = n.nodeValue;
    if (!el || !tx || el.closest(TOKEN_SKIP)) return;
    // a " · " separator stays with the word before it, so a wrapped line never starts with a dot
    if (tx.includes(" · ")) { n.nodeValue = tx.replace(/ · /g, "\u00a0· "); tx = n.nodeValue; }
    if (tx.length < 5) return;
    // a long hyphenated word stays plain text (part of the text around it), so a node holding only those is left alone
    const longHy = t => /^[A-Za-z0-9-]+$/.test(t) && t.length > HYPHEN_MAX;
    TOKEN_RX.lastIndex = 0; const ms = [...tx.matchAll(TOKEN_RX)].filter(x => !longHy(x[0])); if (!ms.length) return;
    const frag = document.createDocumentFragment(); let last = 0;
    for (const m of ms) {
      if (m.index > last) frag.appendChild(document.createTextNode(tx.slice(last, m.index)));
      const sp = document.createElement("span");
      if (m[0].includes("@")) { sp.className = "tok email"; m[0].split(/(?=@)|(?<=\.)(?=[^.])/).forEach((part, i) => { if (i) sp.appendChild(document.createElement("wbr")); const ep = document.createElement("span"); ep.className = "ep"; ep.textContent = part; sp.appendChild(ep); }); }
      else { sp.className = "tok nowrap"; sp.textContent = m[0]; }
      frag.appendChild(sp); last = m.index + m[0].length;
    }
    if (last < tx.length) frag.appendChild(document.createTextNode(tx.slice(last)));
    n.replaceWith(frag);
  });
  // every label inside a flex button becomes ONE inline span, so its words and tokens are a single flex item
  // (separate flex items lose the spaces between them: "Approve$420.00repair")
  if (root.nodeType === 1) { if (root.matches(LABEL_HOST)) oneLabel(root); root.querySelectorAll(LABEL_HOST).forEach(oneLabel); }
  else if (root.parentElement) { const h = root.parentElement.closest(LABEL_HOST); if (h) oneLabel(h); }
  nodes.forEach(n => { const h = n.parentElement && n.parentElement.closest(LABEL_HOST); if (h) oneLabel(h); });
}
const LABEL_HOST = ".btn,.linkbtn,.chipbtn,.iconbtn,.searchbtn,.seg button,.asheet button,.alert .abtns button";
const LABEL_INLINE = n => n.nodeType === 3 || (n.nodeType === 1 && (n.matches("span.tok,b,strong,em,i,wbr,small") || n.tagName === "BR"));
function oneLabel(host) {
  if (!host.isConnected && !host.parentNode) return;
  const kids = [...host.childNodes]; let run = [];
  const flush = () => {
    const real = run.filter(n => n.nodeType === 1 || n.nodeValue.trim());
    if (real.length > 1 || (real.length === 1 && real[0].nodeType === 1 && run.some(n => n.nodeType === 3 && n.nodeValue.trim()))) {
      const sp = document.createElement("span"); sp.className = "bl"; run[0].before(sp); run.forEach(n => sp.appendChild(n));
    }
    run = [];
  };
  kids.forEach(n => { if (LABEL_INLINE(n)) run.push(n); else flush(); }); flush();
}
new MutationObserver(ms => ms.forEach(m => { if (m.type === "characterData") keepTokens(m.target); else m.addedNodes.forEach(keepTokens); })).observe(document.body, { childList: true, subtree: true, characterData: true });
keepTokens(document.body);

try { if (localStorage.getItem("dab.big")) document.documentElement.classList.add("big"); } catch (e) { /* private mode */ }
measureRoot();
document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") return; const was = sysRoot; measureRoot(); if (was !== sysRoot && !$("appView").hidden && $("overlay").hidden && $("main").dataset.view === "home") route(true); });
{ let rt; onWidthChange(() => { clearTimeout(rt); rt = setTimeout(measureRoot, 150); }); }
// ================= start =================
function showReset() { recovering = true; showOnly("authView"); setAuthMode("reset"); }
sb.auth.onAuthStateChange((ev, session) => {
  setTimeout(() => {
    if (ev === "PASSWORD_RECOVERY") return showReset();
    if (recovering) return;
    if (ev === "TOKEN_REFRESHED" || ev === "USER_UPDATED") return;
    boot(session);
  }, 0);
});
sb.auth.getSession().then(({ data }) => { if (!recovering && !/type=recovery/.test(location.hash)) boot(data.session); });

})();
