// DEMO ONLY: stands in for the Supabase server so /demo/ runs the real shop app on sample data.
// Nothing here talks to the real server. All data lives in this browser and can be reset with ?reset=1.
(() => {
"use strict";
const NS = "demo:";
const DB_KEY = NS + "db.v4";
const UID = "00000000-0000-4000-8000-0000000000d1";
const ACC = "00000000-0000-4000-8000-00000000a001";
const EMAIL = "dale@daleskc.com";

// keep the demo's browser storage apart from the real portal's (same website, so it would otherwise be shared)
const SP = Storage.prototype, oGet = SP.getItem, oSet = SP.setItem, oDel = SP.removeItem;
SP.getItem = function (k) { return oGet.call(this, NS + k); };
SP.setItem = function (k, v) { return oSet.call(this, NS + k, v); };
SP.removeItem = function (k) { return oDel.call(this, NS + k); };
const raw = { get: k => oGet.call(localStorage, k), set: (k, v) => oSet.call(localStorage, k, v), del: k => oDel.call(localStorage, k) };
try { const oOpen = indexedDB.open.bind(indexedDB); indexedDB.open = (n, v) => oOpen(n === "dab-portal" ? "dab-demo" : n, v); } catch (e) { /* no IndexedDB */ }

// ---------- dates relative to today, so the demo always looks current ----------
const now = new Date();
const pad = n => String(n).padStart(2, "0");
const isoDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const day = n => { const d = new Date(now); d.setDate(d.getDate() - n); return isoDay(d); };
const ts = (n, h = 10, m = 15) => { const d = new Date(now); d.setDate(d.getDate() - n); d.setHours(h, m, 0, 0); return d.toISOString(); };
let seq = 0;
const id = p => { seq++; return `${p}${String(seq).padStart(12, "0")}`.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12}).*$/, "$1-$2-$3-$4-$5"); };
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : id("f0f0f0f0f0f0f0f0f0f0"));
const tok = n => (n.toString(16).padStart(4, "0")).repeat(12);

function seed() {
  seq = 0;
  const account = { id: ACC, owner_id: UID, name: "Dale's Auto Body", address: "1310 State Avenue, Kansas City, KS 66102", phone: "(913) 371-6654",
    industry: "collision", help_name: "Dale Jr.", help_phone: "", created_at: ts(400) };
  const customers = [], jobs = [], payments = [], links = [], liens = [], photos = [], sent = {};
  const C = (name, phone, email = "", address = "", notes = "") => { const c = { id: id("c0c0c0c0c0c0c0c0c0c0"), account_id: ACC, name, phone, email, address, notes, created_at: ts(300 - customers.length * 9) }; customers.push(c); return c; };
  const J = (c, o) => {
    const created = o.created ?? 10;
    const j = { id: id("a1a1a1a1a1a1a1a1a1a1"), account_id: ACC, customer_id: c.id, kind: "vehicle", title: o.title, description: o.desc || "",
      vehicle: { year: o.car[0], make: o.car[1], model: o.car[2], vin: o.vin || "", plate: o.plate || "" }, property: {}, amount: o.amount ?? null,
      status: o.status, insurance: o.ins || {}, amount_paid: 0, approved_at: o.approved ? ts(o.approved, 19, 40) : null, approved_name: o.approved ? c.name : null,
      completed_on: o.done != null ? day(o.done) : null, invoiced_on: o.inv != null ? day(o.inv) : null, paid_on: null,
      last_reminded_on: o.reminded != null ? day(o.reminded) : null, created_at: ts(created, 9, 30), updated_at: ts(Math.min(created, o.inv ?? created, o.done ?? created), 16) };
    jobs.push(j);
    if (o.link) links.push({ token: tok(links.length + 1), account_id: ACC, job_id: j.id, active: true, created_at: ts(o.link.made, 11), viewed_at: o.link.viewed != null ? ts(o.link.viewed, 20, 5) : null });
    if (o.sentEst != null) (sent[j.id] = sent[j.id] || {}).estimate = ts(o.sentEst, 11, 5);
    if (o.sentInv != null) (sent[j.id] = sent[j.id] || {}).invoice = ts(o.sentInv, 11, 5);
    (o.pays || []).forEach(([amt, ago, method, note]) => payments.push({ id: id("b2b2b2b2b2b2b2b2b2b2"), account_id: ACC, job_id: j.id, amount: amt, paid_on: day(ago), method, note: note || "", voided: false, created_at: ts(ago, 14) }));
    (o.photos || []).forEach((img, i) => photos.push({ id: id("d3d3d3d3d3d3d3d3d3d3"), account_id: ACC, job_id: j.id, path: `demo/${img}.webp`, kind: i === 0 ? "estimate" : "progress", created_at: ts(created, 10, 20 + i) }));
    return j;
  };

  // ---------- customers ----------
  const angela = C("Angela Brooks", "(913) 555-0142", "angela.brooks@example.com", "2218 N 7th St, Kansas City, KS 66101");
  const marcus = C("Marcus Reed", "(816) 555-0187", "mreed@example.com");
  const tina = C("Tina Alvarez", "(913) 555-0119", "tina.alvarez@example.com");
  const earl = C("Earl Higgins", "(913) 555-0164", "", "418 Shawnee Ave, Kansas City, KS 66105", "Prefers a phone call, not texts.");
  const rosa = C("Rosa Martinez", "(816) 555-0123", "rosa.m@example.com");
  const derek = C("Derek Wilson", "(913) 555-0178", "dwilson@example.com");
  const big = C("Mike Thompson", "(816) 555-0195", "bigmike.kc@example.com", "", "Goes by Big Mike. Rides with the Westport club and sends referrals.");
  const kim = C("Kim Nguyen", "(913) 555-0131", "kim.nguyen@example.com");
  const ray = C("Ray Coleman", "(913) 555-0156", "", "1907 Quindaro Blvd, Kansas City, KS 66104");
  const shay = C("Shayla Jackson", "(816) 555-0111", "shayla.j@example.com");
  const bob = C("Bob Kowalski", "(913) 555-0108", "bobk@example.com", "6630 Leavenworth Rd, Kansas City, KS 66104");
  const lena = C("Lena Fischer", "(913) 555-0149", "lena.fischer@example.com");
  const tony = C("Tony Russo", "(816) 555-0172", "tony.russo@example.com");
  const jerome = C("Jerome Watts", "(913) 555-0190", "", "3341 Parallel Pkwy, Kansas City, KS 66104");
  const dot = C("Dorothy Simmons", "(913) 555-0127", "", "1102 Minnesota Ave, Kansas City, KS 66101", "Longtime customer since the '80s.");
  const luis = C("Luis Ortega", "(816) 555-0138", "luis.ortega@example.com");
  const hank = C("Hank Patterson", "(913) 555-0185", "hank.p@example.com");
  const nia = C("Nia Robinson", "(816) 555-0102", "nia.robinson@example.com");
  const carl = C("Carl Jensen", "(913) 555-0161", "", "", "Has a fleet of 3 work vans.");
  const priya = C("Priya Shah", "(913) 555-0176", "priya.shah@example.com");
  const walt = C("Walt Dempsey", "(816) 555-0154", "waltd@example.com");
  const gina = C("Gina Morales", "(913) 555-0133", "gina.morales@example.com");
  const sam = C("Sam Becker", "(913) 555-0114", "sam.becker@example.com");
  const ty = C("Tyrell Harris", "(816) 555-0169", "tyrell.h@example.com");

  // ---------- estimates ----------
  J(angela, { title: "Door ding repair, both front doors", car: ["2019", "Honda", "Accord"], plate: "KS 482 LMN", amount: 420, status: "estimate", created: 3, approved: 1, link: { made: 3, viewed: 2 }, sentEst: 3 });
  J(big, { title: "Custom candy apple red paint, tank and fenders", desc: "Strip, prime, candy apple red over silver base, gold pinstripe, clear coat.", car: ["2021", "Harley-Davidson", "Road Glide Special"], vin: "1HD1KTP14MB612345", amount: 4800, status: "estimate", created: 4, approved: 0, link: { made: 4, viewed: 1 }, sentEst: 4, photos: ["work-00018"] });
  J(tina, { title: "Rear bumper cover replace and paint", car: ["2022", "Toyota", "Camry SE"], plate: "KS 911 TAZ", amount: 1280, status: "estimate", created: 2, link: { made: 2 } });
  J(marcus, { title: "Hail damage, hood and roof PDR", desc: "Paintless dent repair. About 40 dings on hood and roof.", car: ["2020", "Ford", "Explorer XLT"], amount: 2650, status: "estimate", created: 5, link: { made: 5 }, sentEst: 5,
    ins: { insurer: "State Farm", claim: "48-K221-904", adjuster: "Pam Ortiz", adjuster_phone: "(816) 555-0100", deductible: 500 } });
  J(priya, { title: "Scratch and scuff, passenger quarter panel", car: ["2023", "Tesla", "Model 3"], amount: 890, status: "estimate", created: 6, link: { made: 6, viewed: 5 }, sentEst: 6 });
  J(ty, { title: "Seat reupholstery, black leather with red stitching", car: ["2018", "Indian", "Chief Dark Horse"], amount: 650, status: "estimate", created: 1, photos: ["work-00035"] });
  J(walt, { title: "Front end collision, needs teardown to price", desc: "Hit a deer on I-70. Grille, headlight, radiator support. Price after teardown.", car: ["2017", "GMC", "Sierra 1500"], status: "estimate", created: 0 });

  // ---------- in the shop ----------
  J(derek, { title: "Frame straightening and rear quarter panel", desc: "Rear-ended at a light. Frame pull, quarter panel replace, blend paint.", car: ["2018", "Ford", "F-150 Lariat"], vin: "1FTEW1EG5JFA12345", plate: "KS 220 DRK", amount: 5400, status: "in_progress", created: 14, approved: 12,
    ins: { insurer: "Progressive", claim: "PG-77310-55", adjuster: "Lee Carter", adjuster_phone: "(913) 555-0199", deductible: 1000 }, link: { made: 14, viewed: 13 }, sentEst: 14 });
  J(kim, { title: "Yellow bagger repaint with black pinstripes", car: ["2019", "Harley-Davidson", "Street Glide"], vin: "1HD1KRC17KB654321", amount: 3900, status: "in_progress", created: 18, approved: 16, link: { made: 18, viewed: 17 }, sentEst: 18, photos: ["work-00042"] });
  J(gina, { title: "Interior upholstery, front seats and headliner", car: ["2015", "Jeep", "Wrangler Unlimited"], amount: 1750, status: "in_progress", created: 9, approved: 8, link: { made: 9, viewed: 8 }, sentEst: 9 });
  J(sam, { title: "Driver door and mirror replace, paint match", car: ["2021", "Chevrolet", "Silverado 1500"], amount: 2240, status: "in_progress", created: 7, approved: 6, link: { made: 7, viewed: 6 }, sentEst: 7 });

  // ---------- work done, ready to invoice ----------
  J(rosa, { title: "Bumper and grille replace after fender bender", car: ["2020", "Nissan", "Rogue SV"], plate: "MO 7HJ 220", amount: 1860, status: "done", created: 20, approved: 18, done: 1, link: { made: 20, viewed: 19 }, sentEst: 20 });
  J(nia, { title: "Red fender with Chiefs arrowhead graphic", desc: "Custom airbrushed arrowhead, gloss clear.", car: ["2020", "Harley-Davidson", "Fat Boy 114"], amount: 1350, status: "done", created: 15, approved: 14, done: 0, link: { made: 15, viewed: 14 }, sentEst: 15, photos: ["work-00051"] });

  // ---------- invoiced, waiting on payment ----------
  J(lena, { title: "Hood and fender respray", car: ["2016", "Subaru", "Outback"], amount: 1540, status: "invoiced", created: 12, approved: 11, done: 0, inv: 0 });
  J(tony, { title: "Rear bumper and tailgate repair", car: ["2019", "Ram", "1500 Big Horn"], amount: 2180, status: "invoiced", created: 16, approved: 15, done: 5, inv: 5, link: { made: 5, viewed: 4 }, sentInv: 5 });
  J(luis, { title: "Side swipe, both doors on the driver side", car: ["2017", "Chevrolet", "Malibu LT"], amount: 1900, status: "invoiced", created: 25, approved: 24, done: 12, inv: 12, link: { made: 12, viewed: 11 }, sentInv: 12,
    pays: [[400, 9, "check", "Check #1187"]] });
  J(hank, { title: "Copper and gold custom paint with flames", car: ["2014", "Harley-Davidson", "Electra Glide"], amount: 3600, status: "invoiced", created: 40, approved: 38, done: 21, inv: 21, sentInv: 21, reminded: 2, photos: ["work-00068"] });
  J(shay, { title: "Hail damage repair, insurance claim", car: ["2021", "Kia", "Telluride"], amount: 4200, status: "invoiced", created: 30, approved: 28, done: 15, inv: 15, sentInv: 15,
    ins: { insurer: "Allstate", claim: "AL-0099-4410", adjuster: "Rick Dunn", adjuster_phone: "(816) 555-0177", deductible: 500 }, pays: [[500, 14, "card", "Deductible"]] });
  J(carl, { title: "Work van, side panel and slider door", car: ["2018", "Ford", "Transit 250"], amount: 2200, status: "invoiced", created: 60, approved: 58, done: 45, inv: 45, sentInv: 45 });
  J(ray, { title: "Quarter panel, rocker and paint", car: ["2012", "Chrysler", "300"], amount: 2400, status: "invoiced", created: 95, approved: 92, done: 75, inv: 75, sentInv: 75, reminded: 40 });
  const lienJob = J(jerome, { title: "Full collision repair, front end", desc: "Hood, both fenders, bumper, radiator support, headlights.", car: ["2005", "Buick", "LeSabre"], vin: "1G4HR54K95U123456", plate: "KS 118 JWW", amount: 2400, status: "invoiced", created: 140, approved: 137, done: 118, inv: 118, sentInv: 118, reminded: 60 });

  // ---------- paid ----------
  J(dot, { title: "Bumper scuff and paint touch-up", car: ["2011", "Buick", "Lucerne"], amount: 380, status: "paid", created: 22, approved: 21, done: 18, inv: 18, sentInv: 18, pays: [[380, 17, "cash"]] });
  J(big, { title: "Copper bagger with gold pinstripes", car: ["2016", "Harley-Davidson", "Road King"], amount: 5200, status: "paid", created: 120, approved: 118, done: 92, inv: 92, sentInv: 92, link: { made: 92, viewed: 91 },
    pays: [[2600, 118, "card", "Half down"], [2600, 90, "card"]], photos: ["work-00010", "work-00023"] });
  J(bob, { title: "Tailgate dent and bed rail paint", car: ["2015", "Toyota", "Tundra"], amount: 760, status: "paid", created: 35, approved: 34, done: 28, inv: 28, sentInv: 28, pays: [[760, 26, "check", "Check #2290"]] });
  J(marcus, { title: "Windshield frame rust repair", car: ["2010", "Honda", "Civic"], amount: 540, status: "paid", created: 70, approved: 69, done: 64, inv: 64, sentInv: 64, pays: [[540, 60, "cash"]] });
  J(lena, { title: "Gloss black bags with custom graphic", car: ["2020", "Harley-Davidson", "Street Glide Special"], amount: 2850, status: "paid", created: 55, approved: 54, done: 40, inv: 40, sentInv: 40, pays: [[2850, 37, "card"]], photos: ["work-00005"] });
  J(derek, { title: "Hail repair, roof and trunk", car: ["2019", "Toyota", "Corolla"], amount: 3150, status: "paid", created: 85, approved: 84, done: 70, inv: 70, sentInv: 70,
    ins: { insurer: "GEICO", claim: "GE-551-2093", deductible: 250 }, pays: [[250, 70, "cash", "Deductible"], [2900, 52, "insurance", "GEICO check"]] });
  J(angela, { title: "Pleated black seat upholstery", car: ["2017", "Harley-Davidson", "Softail Slim"], amount: 480, status: "paid", created: 48, approved: 47, done: 43, inv: 43, sentInv: 43, pays: [[480, 43, "card"]] });
  J(tony, { title: "Maroon touring bike, tank dent and paint", car: ["2013", "Honda", "Gold Wing"], amount: 1100, status: "paid", created: 100, approved: 99, done: 88, inv: 88, sentInv: 88, pays: [[1100, 85, "check", "Check #551"]], photos: ["work-00029"] });
  const settled = J(walt, { title: "Rear quarter and bumper, rollover damage", car: ["2009", "Chevrolet", "Tahoe"], amount: 3300, status: "paid", created: 200, approved: 198, done: 170, inv: 170, sentInv: 170, reminded: 130,
    pays: [[1000, 120, "cash"], [2300, 75, "check", "Paid after demand letter"]] });

  // ---------- lien cases ----------
  const lienData = (j, c, extra) => ({ claimant: { name: account.name, address: account.address, phone: account.phone }, shopBase: { name: account.name, address: account.address, phone: account.phone },
    owner: { name: c.name, address: c.address || "" }, contractor: {}, vehicle: { ...j.vehicle }, property: {}, residential: false, newResidential: false,
    amount: String(+j.amount), description: j.title, dates: { lastWork: j.completed_on }, saleTime: "", done: {}, ...extra });
  liens.push({ id: id("e4e4e4e4e4e4e4e4e4e4"), account_id: ACC, job_id: lienJob.id, track: "repair", status: "open", created_at: ts(30),
    data: lienData(lienJob, jerome, { done: { demand: true, lookup: true }, lienholders: "None found on the KDOR title record." }) });
  liens.push({ id: id("e4e4e4e4e4e4e4e4e4e4"), account_id: ACC, job_id: settled.id, track: "repair", status: "closed", created_at: ts(125),
    data: lienData(settled, walt, { done: { demand: true } }) });

  // money owed on each job comes from its payments, like the real server
  jobs.forEach(j => recompute({ jobs, payments, liens }, j.id, true));

  const members = [
    { id: id("f5f5f5f5f5f5f5f5f5f5"), account_id: ACC, user_id: UID, email: EMAIL, name: "Dale", active: true, co_owner: true, created_at: ts(400) },
    { id: id("f5f5f5f5f5f5f5f5f5f5"), account_id: ACC, user_id: "00000000-0000-4000-8000-0000000000d2", email: "dalejr@daleskc.com", name: "Dale Jr.", active: true, co_owner: true, created_at: ts(390) }];
  const invites = [{ id: id("f6f6f6f6f6f6f6f6f6f6"), account_id: ACC, email: "frontdesk@daleskc.com", active: true, created_at: ts(3) }];
  return { db: { shop_accounts: [account], shop_customers: customers, shop_jobs: jobs, shop_payments: payments, shop_job_links: links, shop_liens: liens,
    shop_job_photos: photos, shop_members: members, shop_invites: invites }, sent };
}

// the server's bookkeeping: total paid, paid in full, and a paid job closes its lien case
function recompute(db, jobId, seeding) {
  const j = (db.jobs || db.shop_jobs).find(x => x.id === jobId); if (!j) return;
  const pays = (db.payments || db.shop_payments).filter(p => p.job_id === jobId && !p.voided);
  j.amount_paid = Math.round(pays.reduce((s, p) => s + (+p.amount || 0), 0) * 100) / 100;
  const amt = +j.amount || 0;
  if (amt > 0 && j.amount_paid >= amt && ["done", "invoiced", "paid"].includes(j.status)) {
    j.status = "paid"; j.paid_on = pays.map(p => p.paid_on).sort().at(-1) || isoDay(now);
    if (!seeding) (db.liens || db.shop_liens).forEach(l => { if (l.job_id === jobId && l.status === "open") l.status = "closed"; });
  } else if (j.status === "paid" && j.amount_paid < amt) { j.status = "invoiced"; j.paid_on = null; }
}

// ---------- load or create ----------
const params = new URLSearchParams(location.search);
if (params.has("reset")) {
  Object.keys(localStorage).filter(k => k.startsWith(NS)).forEach(k => raw.del(k));
  try { indexedDB.deleteDatabase("dab-demo"); } catch (e) { /* fine */ }
  params.delete("reset"); history.replaceState(null, "", location.pathname + (params.toString() ? "?" + params : "") + location.hash);
}
let DB;
try { DB = JSON.parse(raw.get(DB_KEY) || "null"); } catch (e) { DB = null; }
if (!DB) {
  const s = seed(); DB = s.db;
  raw.set(NS + "dab.sent.v1", JSON.stringify(s.sent));
  raw.set(NS + "dab.since.v1", day(400));
  raw.set(DB_KEY, JSON.stringify(DB));
}
const save = () => { try { raw.set(DB_KEY, JSON.stringify(DB)); } catch (e) { /* storage full: changes last until reload */ } };
const clone = x => JSON.parse(JSON.stringify(x));
const PK = { shop_job_links: "token" };
const DEFAULTS = {
  shop_jobs: () => ({ amount_paid: 0, approved_at: null, approved_name: null, completed_on: null, invoiced_on: null, paid_on: null, last_reminded_on: null, insurance: {}, property: {}, vehicle: {} }),
  shop_job_links: () => ({ active: true, viewed_at: null }),
  shop_liens: () => ({ status: "open", data: {} }),
  shop_payments: () => ({ voided: false, note: "" }),
  shop_invites: () => ({ active: true }),
  shop_customers: () => ({ phone: "", email: "", address: "", notes: "" })
};
const delay = () => new Promise(r => setTimeout(r, 60));

class Query {
  constructor(t) { this.t = t; this.f = []; this.op = "select"; this.ord = null; this.one = null; this.ret = false; }
  select() { if (this.op !== "select") this.ret = true; return this; }
  eq(k, v) { this.f.push(r => r[k] === v); return this; }
  neq(k, v) { this.f.push(r => r[k] !== v); return this; }
  in(k, vs) { this.f.push(r => vs.includes(r[k])); return this; }
  is(k, v) { this.f.push(r => (r[k] ?? null) === v); return this; }
  limit() { return this; }
  order(k, o) { this.ord = [k, !(o && o.ascending === false)]; return this; }
  maybeSingle() { this.one = "maybe"; return this; }
  single() { this.one = "single"; return this; }
  insert(r) { this.op = "insert"; this.rows = [].concat(r); return this; }
  upsert(r, o) { this.op = "upsert"; this.rows = [].concat(r); this.uo = o || {}; return this; }
  update(p) { this.op = "update"; this.patch = p; return this; }
  delete() { this.op = "delete"; return this; }
  then(res, rej) { return delay().then(() => this.run()).then(res, rej); }
  run() {
    const T = DB[this.t] = DB[this.t] || []; const pk = PK[this.t] || "id"; let out = [];
    const match = r => this.f.every(fn => fn(r));
    const fresh = r => ({ ...(DEFAULTS[this.t] ? DEFAULTS[this.t]() : {}), ...(pk === "id" ? { id: uuid() } : {}), created_at: new Date().toISOString(), ...(this.t === "shop_jobs" ? { updated_at: new Date().toISOString() } : {}), ...clone(r) });
    if (this.op === "select") out = T.filter(match);
    else if (this.op === "insert") { out = this.rows.map(fresh); T.push(...out); }
    else if (this.op === "upsert") {
      this.rows.forEach(r => { const ex = T.find(x => x[pk] === r[pk] && (this.t !== "shop_invites" || x.email === r.email));
        const exInv = this.t === "shop_invites" && T.find(x => x.email === r.email && x.account_id === r.account_id);
        const hit = ex || exInv; if (hit) { if (!this.uo.ignoreDuplicates) Object.assign(hit, clone(r)); out.push(hit); } else { const n = fresh(r); T.push(n); out.push(n); } });
    }
    else if (this.op === "update") { out = T.filter(match); out.forEach(r => { Object.assign(r, clone(this.patch)); if (this.t === "shop_jobs") r.updated_at = new Date().toISOString(); }); }
    else if (this.op === "delete") { out = T.filter(match); DB[this.t] = T.filter(r => !out.includes(r)); }
    if (this.op !== "select") {
      if (this.t === "shop_payments") new Set(out.map(p => p.job_id)).forEach(jid => recompute(DB, jid));
      if (this.t === "shop_jobs" && this.op === "update") out.forEach(j => recompute(DB, j.id));
      if (this.t === "shop_jobs" && this.op === "delete") { const ids = out.map(j => j.id); ["shop_payments", "shop_job_photos", "shop_job_links", "shop_liens"].forEach(t => { DB[t] = DB[t].filter(r => !ids.includes(r.job_id)); }); }
      save();
    }
    if (this.ord) { const [k, asc] = this.ord; out = [...out].sort((a, b) => (a[k] ?? "") < (b[k] ?? "") ? (asc ? -1 : 1) : (a[k] ?? "") > (b[k] ?? "") ? (asc ? 1 : -1) : 0); }
    let data = this.op === "select" || this.ret ? clone(out) : null;
    if (this.one) {
      if (this.one === "single" && (!data || data.length !== 1)) return { data: null, error: { message: "Row not found" } };
      data = data && data.length ? data[0] : null;
    }
    return { data, error: null };
  }
}

// ---------- auth ----------
const SIGNED_OUT = NS + "signedout";
const session = () => raw.get(SIGNED_OUT) ? null : { access_token: "demo", user: { id: UID, email: EMAIL } };
const listeners = [];
const emit = ev => listeners.forEach(cb => { try { cb(ev, session()); } catch (e) { console.error(e); } });
const auth = {
  getSession: async () => ({ data: { session: session() }, error: null }),
  getUser: async () => ({ data: { user: session()?.user || null }, error: null }),
  onAuthStateChange: cb => { listeners.push(cb); return { data: { subscription: { unsubscribe() { const i = listeners.indexOf(cb); if (i >= 0) listeners.splice(i, 1); } } } }; },
  signInWithPassword: async () => { raw.del(SIGNED_OUT); setTimeout(() => emit("SIGNED_IN")); return { data: { session: session(), user: session().user }, error: null }; },
  signUp: async () => { raw.del(SIGNED_OUT); setTimeout(() => emit("SIGNED_IN")); return { data: { session: session(), user: session().user }, error: null }; },
  signOut: async () => { raw.set(SIGNED_OUT, "1"); setTimeout(() => emit("SIGNED_OUT")); return { error: null }; },
  resetPasswordForEmail: async () => ({ data: {}, error: null }),
  updateUser: async () => ({ data: { user: session()?.user }, error: null })
};

// ---------- photos: demo photos are the shop's own work pictures; new ones stay in this browser ----------
const blobs = {};
const storage = { from: () => ({
  upload: async (path, blob) => { blobs[path] = blob; return { data: { path }, error: null }; },
  createSignedUrl: async path => ({ data: { signedUrl: blobs[path] ? URL.createObjectURL(blobs[path]) : path.startsWith("demo/") ? "../images/web/" + path.slice(5) : "" }, error: null }),
  remove: async () => ({ data: [], error: null })
}) };

window.supabase = { createClient: () => ({
  auth, storage, from: t => new Query(t),
  rpc: async () => ({ data: null, error: null }),
  functions: { invoke: async () => ({ data: { ok: true }, error: null }) }
}) };

// ---------- the customer page (estimate.html): answers the shop-link requests from the demo data ----------
const FN = /\/functions\/v1\/shop-link/;
const oFetch = window.fetch.bind(window);
window.fetch = async (url, opts = {}) => {
  if (!FN.test(String(url))) return oFetch(url, opts);
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  const fresh = (() => { try { return JSON.parse(raw.get(DB_KEY) || "null") || DB; } catch (e) { return DB; } })(); DB = fresh;
  const acct = DB.shop_accounts[0];
  const shop = { name: acct.name, phone: acct.phone, address: acct.address, hours: "Monday–Friday 10am–6pm" };
  let t, body = null;
  if ((opts.method || "GET").toUpperCase() === "POST") { body = JSON.parse(opts.body || "{}"); t = body.t; } else t = new URL(String(url)).searchParams.get("t");
  const link = DB.shop_job_links.find(l => l.token === t && l.active);
  if (!link) return reply({ error: "This link has expired. Call the shop for a new one.", shop }, 404);
  const j = DB.shop_jobs.find(x => x.id === link.job_id); const c = DB.shop_customers.find(x => x.id === j.customer_id) || {};
  if (body && body.action === "approve") {
    if (j.status !== "estimate") return reply({ error: "This estimate can't be approved anymore.", shop }, 400);
    j.approved_at = new Date().toISOString(); j.approved_name = body.name || c.name || ""; save();
  } else if (!link.viewed_at) { link.viewed_at = new Date().toISOString(); save(); }
  const v = j.vehicle || {}; const ins = j.insurance || {};
  const photos = DB.shop_job_photos.filter(p => p.job_id === j.id && p.path.startsWith("demo/")).map(p => "../images/web/" + p.path.slice(5));
  return reply({ job: { status: j.status, car: [v.year, v.make, v.model].filter(Boolean).join(" "), vin: v.vin || "", title: j.title || "", description: j.description || "", amount: +j.amount || 0,
    paid: +j.amount_paid || 0, balance: Math.max(0, Math.round(((+j.amount || 0) - (+j.amount_paid || 0)) * 100) / 100), created_at: j.created_at, invoiced_on: j.invoiced_on, paid_on: j.paid_on,
    approved_at: j.approved_at, approved_name: j.approved_name, insurer: ins.insurer || "", claim: ins.claim || "" }, customer: { first: (c.name || "").split(" ")[0] }, shop, photos });
};
window.DEMO = { reset: () => { location.search = "?reset=1"; } };
})();
