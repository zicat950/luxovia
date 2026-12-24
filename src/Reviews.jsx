"use no memo"; // reviews read a live store, so React Compiler must not cache them
/* LUXOVIA customer reviews. Keep next to Product.jsx.
   With VITE_API_URL, the backend must provide:
     GET  /api/reviews/summary             { items: { productId: { average, count } } }  approved only
     GET  /api/products/:id/reviews        { items: [{ id,name,rating,body,date,photos:[url],helpful }] }  approved only
     POST /api/products/:id/reviews        multipart name,rating,body,photos[]  → publish immediately
     POST /api/reviews/:id/helpful
   The server MUST repeat all validation, check file types, rate-limit, and give you an admin-only delete.
   Without VITE_API_URL, reviews are stored in this browser only (IndexedDB), for preview. */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { PRODUCTS } from "./Product.js";
import "./Reviews.css";

const ENV = import.meta.env || {};
const API = (ENV.VITE_API_URL || "").replace(/\/$/, "");
const SHOW_SAMPLES = ENV.DEV || ENV.VITE_SHOW_SAMPLE_REVIEWS === "true";
const MAX_PHOTOS = 4, MAX_MB = 5, TYPES = ["image/jpeg", "image/png", "image/webp"];
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* blocked */ } };

/* ── Sample data (development preview only) ── */
const SAMPLE_TEXT = [
  [5, (p) => `The ${p.name.toLowerCase()} felt well made. “${p.features[0]}” was the detail I noticed first.`],
  [4, (p) => `Good everyday choice. ${p.features[1]}. I would like more colour options.`],
  [5, (p) => `Neat design and easy to use. ${p.features[2]}.`],
  [3, () => "Does the job. Delivery packaging could be better."],
  [4, () => "Matches the description and looks tidy at home."],
];
const SAMPLE_NAMES = ["Ananya Menon", "Daniel Brooks", "Fatima Rahman", "Lucas Meyer", "Priya Sharma", "Sofia Rossi", "Omar Haddad", "Emily Carter", "Arjun Nair", "Mei Tan", "Thabo Dlamini"];
const samplesFor = (id) => {
  const i = PRODUCTS.findIndex((p) => p.id === id);
  if (!SHOW_SAMPLES || i < 0) return [];
  return SAMPLE_TEXT.slice(0, 4 + (i % 2)).map(([rating, text], n) => ({
    id: `demo-${id}-${n}`, name: SAMPLE_NAMES[(i * 3 + n) % SAMPLE_NAMES.length], rating, body: text(PRODUCTS[i]),
    date: Date.UTC(2026, 10, 28 - n * 6), photos: [], helpful: (i + n * 3) % 7, sample: true, status: "approved",
  }));
};

/* ── Store ── */
const openDb = () => new Promise((res, rej) => {
  const r = indexedDB.open("luxovia_reviews", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("r", { keyPath: "id" });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const idb = async (mode, run) => {
  const db = await openDb();
  return new Promise((res, rej) => {
    const t = db.transaction("r", mode), q = run(t.objectStore("r"));
    t.oncomplete = () => { db.close(); res(q.result); };
    t.onerror = t.onabort = () => { db.close(); rej(t.error); };
  });
};
const call = async (path, options = {}) => {
  const token = read("luxovia_token", null);
  const r = await fetch(API + path, { ...options, headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.message || "The request failed. Please try again.");
  return d;
};

const cache = new Map(), subs = new Set();
let summary = {}, version = 0, booted = false;
const emit = () => { version += 1; subs.forEach((f) => f()); };
const reloadLocal = async () => {
  const all = await idb("readonly", (s) => s.getAll());
  cache.clear();
  all.forEach((r) => cache.set(r.productId, [...(cache.get(r.productId) || []), { ...r, status: "approved" }]));
  emit();
};
const boot = () => {
  if (booted) return;
  booted = true;
  if (API) call("/api/reviews/summary").then((d) => { summary = d.items || {}; emit(); }).catch(() => {});
  else reloadLocal().catch(() => {});
};
export const useReviewVersion = () => useSyncExternalStore(
  (f) => { subs.add(f); boot(); return () => subs.delete(f); }, () => version, () => 0);
const listFor = (id) => [...(cache.get(id) || []), ...samplesFor(id)];
export const getRating = (id) => {
  const list = listFor(id).filter((r) => r.status !== "pending");
  const extra = API && !cache.has(id) ? summary[id] : null;
  const count = list.length + (extra?.count || 0);
  const total = list.reduce((s, r) => s + r.rating, 0) + (extra ? extra.average * extra.count : 0);
  return { count, average: count ? total / count : 0 };
};
export const useRating = (id) => { useReviewVersion(); return getRating(id); };

/* ── Photos: validate, resize and strip camera metadata ── */
async function prepare(file) {
  if (!TYPES.includes(file.type)) throw new Error(`${file.name}: use a JPG, PNG or WEBP image.`);
  if (file.size > MAX_MB * 1048576) throw new Error(`${file.name}: keep each photo under ${MAX_MB} MB.`);
  const img = await createImageBitmap(file).catch(() => { throw new Error(`${file.name} couldn’t be read.`); });
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob(res, "image/webp", 0.82));
}
function Photo({ src, alt }) {
  const [url, setUrl] = useState(typeof src === "string" ? src : null);
  useEffect(() => {
    if (typeof src === "string") { setUrl(src); return undefined; }
    const u = URL.createObjectURL(src); setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [src]);
  return url ? <img src={url} alt={alt} /> : null;
}
function Reveal({ children }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`lx-rv-reveal ${on ? "is-in" : ""}`}>{children}</div>;
}
const Stars = ({ value }) => (
  <span className="lx-rv-stars" role="img" aria-label={`${value.toFixed(1)} out of 5 stars`}>
    ★★★★★<span style={{ width: `${value * 20}%` }}>★★★★★</span>
  </span>
);

/* ── Form ── */
const norm = (s) => s.toLowerCase().replace(/\W+/g, "");
function ReviewForm({ product, onDone }) {
  const [rating, setRating] = useState(0);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [trap, setTrap] = useState("");
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const started = useRef(Date.now());

  const addFiles = async (files) => {
    setError("");
    const room = MAX_PHOTOS - photos.length;
    if (files.length > room) setError(`You can add up to ${MAX_PHOTOS} photos.`);
    for (const file of [...files].slice(0, room)) {
      try {
        const blob = await prepare(file);
        setPhotos((p) => (p.length < MAX_PHOTOS ? [...p, { key: `${file.name}-${Math.random()}`, blob }] : p));
      } catch (e) { setError(e.message); }
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const n = name.trim(), text = body.trim();
    const sent = read("luxovia_review_log", []);
    const hash = `${product.id}:${norm(text)}`;
    const problem = !rating ? "Choose a star rating."
      : n.length < 2 ? "Enter your name."
      : text.length < 20 ? "Write at least 20 characters about your experience."
      : /(https?:\/\/|www\.)/i.test(`${n} ${text}`) ? "Please remove links."
      : /(.)\1{9,}/.test(text) ? "Please remove the repeated characters."
      : sent.some((s) => s.hash === hash) ? "You’ve already submitted this review."
      : Date.now() - (sent.at(-1)?.at || 0) < 60000 || Date.now() - started.current < 4000 ? "Please wait a moment, then try again."
      : "";
    if (problem || trap) { setError(problem); return; }
    setBusy(true); setError("");
    try {
      if (API) {
        const form = new FormData();
        form.append("name", n); form.append("rating", rating); form.append("body", text);
        photos.forEach((p, i) => form.append("photos", p.blob, `photo-${i}.webp`));
        await call(`/api/products/${product.id}/reviews`, { method: "POST", body: form });
        cache.set(product.id, (await call(`/api/products/${product.id}/reviews`)).items || []);
        emit();
      } else {
        await idb("readwrite", (s) => s.put({
          id: `r-${Date.now()}`, productId: product.id, name: n, rating, body: text,
          photos: photos.map((p) => p.blob), date: Date.now(), helpful: 0, status: "approved",
        }));
        await reloadLocal();
      }
      write("luxovia_review_log", [...sent, { hash, at: Date.now() }].slice(-30));
      onDone();
    } catch (err) { setError(err.message || "Your review couldn’t be saved."); setBusy(false); }
  };

  return (
    <form className="lx-rv-form" onSubmit={submit} noValidate>
      <fieldset className="lx-rv-rate">
        <legend>Your rating</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={n <= rating ? "is-on" : ""}>
            <input type="radio" name="rating" checked={rating === n} onChange={() => setRating(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} />★
          </label>
        ))}
      </fieldset>
      <label>Your name<input value={name} maxLength={50} autoComplete="name" onChange={(e) => setName(e.target.value)} /></label>
      <label>Your experience<textarea rows={4} value={body} maxLength={1000} onChange={(e) => setBody(e.target.value)} /></label>
      <input className="lx-sr" tabIndex={-1} autoComplete="off" aria-hidden="true" value={trap} onChange={(e) => setTrap(e.target.value)} />
      <label className="lx-rv-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}>
        <input type="file" className="lx-sr" multiple accept={TYPES.join(",")} onChange={(e) => { addFiles([...e.target.files]); e.target.value = ""; }} />
        <strong>Add product photos</strong>
        <span>Up to {MAX_PHOTOS} JPG, PNG or WEBP files, {MAX_MB} MB each</span>
      </label>
      {photos.length > 0 && (
        <div className="lx-rv-thumbs">
          {photos.map((p, i) => (
            <figure key={p.key}>
              <Photo src={p.blob} alt={`Selected photo ${i + 1}`} />
              <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos((x) => x.filter((y) => y.key !== p.key))}>×</button>
            </figure>
          ))}
        </div>
      )}
      {!API && <p className="lx-rv-note">Reviews are currently saved on this device only.</p>}
      {error && <p className="lx-rv-error" role="alert">{error}</p>}
      <button type="submit" className="lx-btn lx-btn--block" disabled={busy}>{busy ? "Submitting…" : "Submit review"}</button>
    </form>
  );
}

/* ── Section ── */
const SORTS = {
  helpful: ["Most helpful", (a, b) => (b.helpful || 0) - (a.helpful || 0)],
  newest: ["Newest", (a, b) => new Date(b.date) - new Date(a.date)],
  high: ["Highest rating", (a, b) => b.rating - a.rating],
  low: ["Lowest rating", (a, b) => a.rating - b.rating],
};

export default function ProductReviews({ product }) {
  useReviewVersion();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [sort, setSort] = useState("newest");
  const [voted, setVoted] = useState(() => read("luxovia_helpful", []));
  const [zoom, setZoom] = useState(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!API) return;
    call(`/api/products/${product.id}/reviews`)
      .then((d) => { cache.set(product.id, d.items || []); emit(); })
      .catch(() => setLoadError(true));
  }, [product.id]);
  useEffect(() => {
    if (!zoom) return undefined;
    const esc = (e) => { if (e.key === "Escape") setZoom(null); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [zoom]);

  const all = listFor(product.id);
  const approved = all.filter((r) => r.status !== "pending");
  const { count, average } = getRating(product.id);
  const gallery = approved.flatMap((r) => r.photos || []);

  const helpful = async (r) => {
    if (voted.includes(r.id)) return;
    const next = [...voted, r.id];
    setVoted(next); write("luxovia_helpful", next);
    if (r.sample) return;
    r.helpful = (r.helpful || 0) + 1;
    if (API) call(`/api/reviews/${r.id}/helpful`, { method: "POST" }).catch(() => {});
    else await idb("readwrite", (s) => s.put(r));
    emit();
  };
  const removeReview = async (r) => {
    await idb("readwrite", (s) => s.delete(r.id));
    await reloadLocal();
  };

  const card = (r) => (
    <Reveal key={r.id}>
      <article className="lx-rv-card">
        <header><strong>{r.name || r.author}</strong><time>{new Date(r.date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</time></header>
        <div className="lx-rv-row">
          <Stars value={r.rating} />
          {r.sample && <span className="lx-rv-tag">Sample review</span>}
                  </div>
        <p>{r.body}</p>
        {r.photos?.length > 0 && (
          <div className="lx-rv-thumbs">
            {r.photos.map((src, i) => <button key={i} type="button" onClick={() => setZoom(src)} aria-label="Enlarge photo"><Photo src={src} alt={`Photo from ${r.name}`} /></button>)}
          </div>
        )}
        <div className="lx-rv-row">
          <button type="button" className="lx-link" disabled={voted.includes(r.id)} onClick={() => helpful(r)}>
            Helpful ({(r.helpful || 0) + (r.sample && voted.includes(r.id) ? 1 : 0)})
          </button>
          {!API && !r.sample && <button type="button" className="lx-link" onClick={() => removeReview(r)}>Delete</button>}
        </div>
      </article>
    </Reveal>
  );

  return (
    <div className="lx-rv">
      {count > 0 ? (
        <div className="lx-rv-summary">
          <div className="lx-rv-score"><strong>{average.toFixed(1)}</strong><Stars value={average} /><span>{count} {count === 1 ? "review" : "reviews"}</span></div>
          <dl>
            {[5, 4, 3, 2, 1].map((s) => {
              const n = approved.filter((r) => r.rating === s).length;
              return <div key={s}><dt>{s}-star</dt><dd><i style={{ width: `${approved.length ? (n / approved.length) * 100 : 0}%` }} /></dd><span>{n}</span></div>;
            })}
          </dl>
        </div>
      ) : <p className="lx-muted">No reviews yet. Be the first to share yours.</p>}
      {approved.some((r) => r.sample) && <p className="lx-rv-note">Preview mode: sample reviews are included in this rating.</p>}

      <button type="button" className="lx-btn lx-btn--block" aria-expanded={open} onClick={() => { setOpen(!open); setDone(false); }}>
        {open ? "Close form" : "Write a review"}
      </button>
      {open && <ReviewForm product={product} onDone={() => { setOpen(false); setDone(true); }} />}
      {done && <p role="status">Thank you. Your review is now published.</p>}

      {gallery.length > 0 && (
        <div className="lx-rv-gallery" aria-label="Customer photos">
          {gallery.map((src, i) => <button key={i} type="button" onClick={() => setZoom(src)} aria-label="Enlarge customer photo"><Photo src={src} alt="Customer photo" /></button>)}
        </div>
      )}
      {approved.length > 1 && (
        <label className="lx-rv-sort">Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            {Object.entries(SORTS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
      )}
      {loadError && <p className="lx-muted">Reviews couldn’t be loaded. Refresh to try again.</p>}
      {[...approved].sort(SORTS[sort][1]).map(card)}

      {zoom && createPortal(
        <div className="lx-rv-zoom" role="dialog" aria-modal="true" aria-label="Customer photo" onClick={() => setZoom(null)}>
          <Photo src={zoom} alt="Customer photo, enlarged" /><button type="button" autoFocus>Close</button>
        </div>, document.body)}
    </div>
  );
}
