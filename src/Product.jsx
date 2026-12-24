/* ==========================================================================
   LUXOVIA — Product.jsx
   Complete shop experience for the existing React + Vite site.

   Named exports (use them anywhere in your app):
     LuxoviaProvider   wrap your whole app once (currency + cart + wishlist)
     LuxoviaShop       renders the shop page for the current route (null on home)
     isShopRoute, useRoute, navigate
     NavActions        search / account / wishlist / bag icons
                       → drop into your EXISTING navbar's right side
     FloatingCurrency  the permanent country/currency selector (LuxoviaShop
                       renders it automatically on every shop page)
     CurrencySelector, CountryDetection, PriceFormatter,
     ProductCard, ProductGrid, ProductGallery, ProductDetails,
     Wishlist, Cart, CartDrawer, Checkout, useCurrency, useShop

   COUNTRY / CURRENCY SELECTOR — KEEP THIS IN EVERY FUTURE REDESIGN
     There is exactly ONE selector. LuxoviaProvider mounts it once, through a
     React portal straight into <body> with position: fixed, so no parent
     overflow, transform or hide-on-scroll navbar can ever hide it.
     It is shown during the whole shopping experience:
       • on every shop route (#/shop, #/product/…, #/cart, #/wishlist, …)
       • on the homepage while the product section is on screen (the one
         "Shop Now" scrolls to). It is found automatically through the
         product grid; to point at it explicitly, add data-lx-shop-section
         to that section's wrapper element.
     It is hidden on the hero only, before shopping starts.
     Desktop: top-right under the navbar, pinned to the top while scrolling
     (compact while pinned, expands on hover). Phones: bottom-right.
     Banner, mobile menu and footer only OPEN this same selector.

   Routes (hash based, no new dependency):
     #/shop  #/shop?category=pet  #/shop?deals=1  #/product/<slug>
     #/wishlist  #/cart  #/checkout  #/order/<id>  #/account

   Environment variables (.env, never commit secrets):
     VITE_API_URL       your backend base URL (accounts, cart sync, payments, orders)
     VITE_FX_API_URL    optional, defaults to https://open.er-api.com/v6/latest/INR
     VITE_GEO_API_URL   optional, defaults to https://ipapi.co/json/
   Payment gateway SECRET keys live only on the backend, never in VITE_ vars.

   Backend contract (implement with Stripe, Adyen, Checkout.com, etc.):
     POST /api/auth/login | /api/auth/register  → { token, user }
     GET/PUT /api/wishlist  { items: [productId] }
     GET/PUT /api/cart      { items: [{ key, id, variant, qty }] }
     GET  /api/payments/config?country=AE&currency=AED
          → { provider, chargeCurrency, methods: [{ id, label }] }
            Return ONLY currencies/methods your gateway account actually supports
            for that country. chargeCurrency may differ from the display currency.
     POST /api/checkout/session  → { url }   (hosted payment page)
          The server MUST re-price items from its own catalogue, recompute
          shipping/tax, and check stock. Never trust prices from the browser.
     GET  /api/orders/:id → order (confirmed via the gateway's webhook)
   No payment is ever simulated in this file.
   ========================================================================== */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CATEGORIES, PRODUCTS, COUNTRIES, BASE_CURRENCY, TAX_RULES, RETURN_POLICY,
  getZone, categoryName, discountPercent, fractionDigits,
} from "./Product.js";
import "./Product.css";
import ProductReviews from "./Reviews.jsx";
/* ── Config & utilities ───────────────────────────── */

const ENV = import.meta.env || {};

const API = (ENV.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");
const absoluteImageUrl = (value) => {
  if (!value) return "";
  if (/^(https?:|data:|blob:)/i.test(value)) return value;

  return `${API}${value.startsWith("/") ? "" : "/"}${value}`;
};

function normalizeApiProduct(raw) {
  const images = (Array.isArray(raw.images) ? raw.images : [])
    .map((item) => absoluteImageUrl(typeof item === "string" ? item : item?.url || item?.path))
    .filter(Boolean);
  const aliases = {
    "home & cleaning": "home-cleaning",
    "beauty & accessories": "beauty",
    "pet supplies": "pet",
    "car accessories": "car",
    "fashion & travel": "fashion-travel",
    "kitchen & garden": "kitchen-garden",
  };
  const rawCategory = String(raw.category || "").trim();
  const category = aliases[rawCategory.toLowerCase()] ||
    rawCategory.toLowerCase().replace(/\s*&\s*/g, "-").replace(/\s+/g, "-");
  const offer = Number(raw.offerPrice || 0);
  const regular = Number(raw.price || 0);
  const original = Number(raw.originalPrice || 0);
  const price = offer > 0 ? offer : regular;
  return {
    id: String(raw._id || raw.id || raw.slug || ""),
    slug: raw.slug || String(raw.name || "product").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    name: raw.name || "Untitled product",
    category,
    brand: raw.brand || "",
    price,
    compareAt: original > price ? original : null,
    rating: Number(raw.rating || 0),
    reviewCount: Number(raw.reviewCount || 0),
    stock: Math.max(0, Number(raw.stock || 0)),
    variants: Array.isArray(raw.variants) && raw.variants.length ? raw.variants : ["Standard"],
    description: raw.description || "",
    features: Array.isArray(raw.features) ? raw.features : [],
    specs: raw.specs && typeof raw.specs === "object" ? raw.specs : {},
    image: images[0] || "",
    images,
    isFeatured: Boolean(raw.isFeatured),
    isActive: raw.isActive !== false,
    // Offer details from MongoDB
    isOffer: raw.isOffer === true,
    offerStartAt: raw.offerStartAt || null,
    offerEndAt: raw.offerEndAt || null,
  };
}
function mergeCatalogue(apiProducts = []) {
  const merged = [...PRODUCTS];
  for (const item of apiProducts) {
    const key = String(item.slug || item.name).toLowerCase();
    const existingIndex = merged.findIndex((local) =>
      String(local.slug || local.name).toLowerCase() === key ||
      String(local.name || "").trim().toLowerCase() === String(item.name || "").trim().toLowerCase()
    );
    if (existingIndex >= 0) merged[existingIndex] = { ...merged[existingIndex], ...item };
    else merged.push(item);
  }
  return merged;
}

const FX_URL = ENV.VITE_FX_API_URL || `https://open.er-api.com/v6/latest/${BASE_CURRENCY}`;
const GEO_URL = ENV.VITE_GEO_API_URL || "https://ipapi.co/json/";
const FX_TTL = 6 * 60 * 60 * 1000; // refresh live rates every 6 hours
const K = {
  cart: "luxovia_cart", wish: "luxovia_wishlist", locale: "luxovia_locale", fx: "luxovia_fx",
  user: "luxovia_user", token: "luxovia_token", draft: "luxovia_checkout_draft", geoAck: "luxovia_geo_ack",
  apiProducts: "luxovia_api_products",
};

const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
  },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ } },
  del(key) { try { localStorage.removeItem(key); } catch { /* ignore */ } },
};

const roundTo = (n, d) => { const f = 10 ** d; return Math.round((n + Number.EPSILON) * f) / f; };

async function api(path, options = {}) {
  if (!API) throw new Error("The store backend isn't connected yet (VITE_API_URL is not set).");
  const token = store.get(K.token, null);
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status}).`);
  return data;
}

const formatIn = (amount, currency) =>
  new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency", currency,
    minimumFractionDigits: fractionDigits(currency), maximumFractionDigits: fractionDigits(currency),
  }).format(amount);

const symbolOf = (currency) => {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "narrowSymbol" })
      .formatToParts(0).find((p) => p.type === "currency")?.value || currency;
  } catch { return currency; }
};

const etaRange = ([a, b]) => {
  const f = (d) => new Date(Date.now() + d * 864e5).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  return `${f(a)} – ${f(b)}`;
};

/* ── Router (hash) ───────────────────────────────────────────────── */
function readHash() {
  const raw = window.location.hash.replace(/^#/, "") || "/";
  const [path, qs = ""] = raw.split("?");
  return { path, parts: path.split("/").filter(Boolean), query: new URLSearchParams(qs) };
}
export const navigate = (to) => { window.location.hash = to; };
const SHOP_ROOTS = ["shop", "product", "wishlist", "cart", "checkout", "order", "account"];
export const isShopRoute = (route) => SHOP_ROOTS.includes(route.parts[0]);

export function useRoute() {
  const [route, setRoute] = useState(readHash);
  const last = useRef(route.path);
  useEffect(() => {
    const onChange = () => {
      const next = readHash();
      if (next.path !== last.current) { last.current = next.path; window.scrollTo(0, 0); }
      setRoute(next);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

/* ── Small hooks ─────────────────────────────────────────────────── */
function useEscape(handler, active) {
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => { if (e.key === "Escape") handler(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handler, active]);
}
function useOutside(handler) {
  const ref = useRef(null);
  useEffect(() => {
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) handler(); };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [handler]);
  return ref;
}
function useReveal() {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) { setShown(true); return undefined; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setShown(true); io.disconnect(); }
    }, { rootMargin: "0px 0px -8% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, shown];
}

/* ── Icons ───────────────────────────────────────────────────────── */
const PATHS = {
  search: "M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm10 2-4.35-4.35",
  user: "M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z",
  heart: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z",
  bag: "M5.5 7.5h13l1 13.5h-15l1-13.5Zm3.5 0V6a3 3 0 0 1 6 0v1.5",
  close: "M18 6 6 18M6 6l12 12",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  chevron: "m6 9 6 6 6-6",
  left: "m15 18-6-6 6-6",
  right: "m9 18 6-6-6-6",
  check: "M20 6 9 17l-5-5",
  menu: "M4 7h16M4 12h16M4 17h16",
  lock: "M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11",
  truck: "M2 6h12v10H2zM14 10h4l3 3v3h-7M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z",
};
const Icon = ({ name, size = 20, fill = "none", strokeWidth = 1.5 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth={strokeWidth}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={PATHS[name]} />
  </svg>
);

/* Real flag images (Windows can't display flag emoji). Falls back to the code. */
function Flag({ code }) {
  const [failed, setFailed] = useState(false);
  const c = String(code || "").toLowerCase();
  if (!c || failed) return <span className="lx-flag lx-flag--txt" aria-hidden="true">{String(code || "").toUpperCase()}</span>;
  return (
    <img className="lx-flag" src={`https://flagcdn.com/w40/${c}.png`} srcSet={`https://flagcdn.com/w80/${c}.png 2x`}
      width="22" height="22" alt="" aria-hidden="true" loading="lazy" decoding="async" onError={() => setFailed(true)} />
  );
}

/* ==========================================================================
   CURRENCY — CurrencyContext + CountryDetection logic
   ========================================================================== */
const CurrencyCtx = createContext(null);
export const useCurrency = () => useContext(CurrencyCtx);

const supported = (code) => COUNTRIES.some((c) => c.code === code);
const browserCountry = () => {
  const region = (navigator.language || "").split("-")[1]?.toUpperCase();
  return supported(region) ? region : null;
};

export function CurrencyProvider({ children }) {
  const saved = useRef(store.get(K.locale, null)).current;
  const [country, setCountryState] = useState(saved?.country || browserCountry() || "IN");
  const [detecting, setDetecting] = useState(!saved?.manual);
  const [autoDetected, setAutoDetected] = useState(false);
  const [fx, setFx] = useState(() => store.get(K.fx, null));
  const [fxError, setFxError] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  // 1. IP geolocation (skipped once the customer has chosen manually)
  useEffect(() => {
    if (saved?.manual) return undefined;
    const ctrl = new AbortController();
    fetch(GEO_URL, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => {
        const code = String(d.country_code || d.countryCode || d.country || "").toUpperCase();
        // Unsupported countries fall back to USD display; delivery country is chosen at checkout.
        const next = supported(code) ? code : "US";
        setCountryState(next);
        setAutoDetected(true);
        store.set(K.locale, { country: next, manual: false });
      })
      .catch(() => { /* keep browser-language / saved fallback; manual selector stays available */ })
      .finally(() => setDetecting(false));
    return () => ctrl.abort();
  }, [saved]);

  // 2. Live exchange rates with cache + periodic refresh
  const loadRates = useCallback(async (force = false) => {
    const cached = store.get(K.fx, null);
    if (!force && cached && Date.now() - cached.fetchedAt < FX_TTL) { setFx(cached); return; }
    try {
      const r = await fetch(FX_URL);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const d = await r.json();
      const rates = d.rates || d.conversion_rates;
      if (!rates || d.result === "error") throw new Error(d["error-type"] || "Invalid rate data");
      const next = { rates, fetchedAt: Date.now() };
      store.set(K.fx, next);
      setFx(next);
      setFxError(null);
    } catch (e) {
      setFxError(e.message || "Rates unavailable");
      if (cached) setFx(cached); // keep last known good rates
    }
  }, []);
  useEffect(() => {
    loadRates();
    const t = setInterval(() => loadRates(true), FX_TTL);
    return () => clearInterval(t);
  }, [loadRates]);

  const setCountry = useCallback((code) => {
    setCountryState(code);
    setAutoDetected(false);
    store.set(K.locale, { country: code, manual: true }); // persists across pages and refreshes
  }, []);

  const value = useMemo(() => {
    const wanted = COUNTRIES.find((c) => c.code === country)?.currency || "USD";
    const rate = wanted === BASE_CURRENCY ? 1 : fx?.rates?.[wanted];
    const currency = rate ? wanted : BASE_CURRENCY; // if no rate, show base rather than a wrong number
    const fd = fractionDigits(currency);
    const nf = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency", currency, minimumFractionDigits: fd, maximumFractionDigits: fd,
    });
    const convert = (inr) => roundTo(inr * (rate || 1), fd);
    const format = (amount) => nf.format(amount);
    return {
      country, currency, wanted, fd, convert, format, setCountry, detecting, autoDetected,
      pickerOpen, setPickerOpen,
      price: (inr) => format(convert(inr)),
      fx: { loading: !fx && !fxError, error: fxError, updatedAt: fx?.fetchedAt, refresh: () => loadRates(true) },
    };
  }, [country, fx, fxError, setCountry, detecting, autoDetected, loadRates, pickerOpen]);

  return <CurrencyCtx.Provider value={value}>{children}</CurrencyCtx.Provider>;
}

/* ==========================================================================
   SHOP — cart, wishlist, account, overlays
   ========================================================================== */
const ShopCtx = createContext(null);
export const useShop = () => useContext(ShopCtx);
export const useProducts = () => {
  const shop = useShop();
  return {
    products: shop?.products || [],
    productsLoading: shop?.productsLoading ?? true,
    productsError: shop?.productsError || null,
    refreshProducts: shop?.refreshProducts,
  };
};

export function ShopProvider({ children }) {
  // Keep the original local catalogue and merge in products created by Admin.
  const [products, setProducts] = useState(() => mergeCatalogue(store.get(K.apiProducts, [])));
  // Render local and cached products immediately; refresh the API in the background.
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState(null);
  const [cart, setCart] = useState(() => store.get(K.cart, []));
  const [wishlist, setWishlist] = useState(() => store.get(K.wish, []));
  const findProduct = useCallback((id) => products.find((p) => p.id === String(id)), [products]);

  const refreshProducts = useCallback(async () => {
    // Keep the current catalogue visible while the backend is waking up or offline.
    let lastError = null;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 8000);

      try {
        const response = await fetch(`${API}/api/products`, {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
          signal: controller.signal,
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(data.message || `Products request failed (${response.status})`);
        }

        const apiProducts = (Array.isArray(data) ? data : data.products || [])
          .filter((item) => item && item.isActive !== false)
          .map(normalizeApiProduct);

        store.set(K.apiProducts, apiProducts);
        setProducts(mergeCatalogue(apiProducts));
        setProductsError(null);
        setProductsLoading(false);
        return;
      } catch (error) {
        lastError = error;
        if (attempt === 0) {
          await new Promise((resolve) => window.setTimeout(resolve, 900));
        }
      } finally {
        window.clearTimeout(timeout);
      }
    }

    // Do not reset products to the local-only catalogue on a temporary API failure.
    setProductsError(
      lastError?.name === "AbortError"
        ? "The product server is taking too long to respond. Showing saved products."
        : `${lastError?.message || "Could not connect to the product server."} Showing saved products.`
    );
    setProductsLoading(false);
  }, []);

  useEffect(() => {
    refreshProducts();
    // Refresh after returning from Admin, changing tabs, or adding a product in another tab.
    const handleStoreNavigation = () => refreshProducts();
    const handleWindowFocus = () => refreshProducts();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") refreshProducts();
    };
    window.addEventListener("hashchange", handleStoreNavigation);
    window.addEventListener("focus", handleWindowFocus);
    document.addEventListener("visibilitychange", handleVisibility);
    // Also pick up new Admin products automatically while the shop is open.
    const poll = window.setInterval(refreshProducts, 15000);
    return () => {
      window.removeEventListener("hashchange", handleStoreNavigation);
      window.removeEventListener("focus", handleWindowFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.clearInterval(poll);
    };
  }, [refreshProducts]);
  const [user, setUser] = useState(() => store.get(K.user, null));
  const [drawer, setDrawer] = useState(false);
  const [quick, setQuick] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const cartRef = useRef(cart);
  const wishRef = useRef(wishlist);
  const synced = useRef(false);
  const toastTimer = useRef(null);
  cartRef.current = cart;
  wishRef.current = wishlist;

  const notify = useCallback((msg) => {
    clearTimeout(toastTimer.current);
    setToast({ msg, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // Load + merge account data for logged-in customers
  useEffect(() => {
    synced.current = false;
    if (!user || !API) return;
    Promise.all([api("/api/wishlist"), api("/api/cart")])
      .then(([w, c]) => {
        setWishlist((prev) => [...new Set([...(w.items || []), ...prev])].filter((id) => products.some((p) => p.id === String(id))));
        setCart((prev) => [...(c.items || []), ...prev]);
      })
      .catch(() => notify("Couldn't sync your account. Your items are saved on this device."))
      .finally(() => { synced.current = true; });
  }, [user, notify, products]);

  // Persist locally (guests) and remotely (accounts)
  useEffect(() => {
    store.set(K.wish, wishlist);
    if (user && API && synced.current) api("/api/wishlist", { method: "PUT", body: JSON.stringify({ items: wishlist }) }).catch(() => {});
  }, [wishlist, user]);
  useEffect(() => {
    store.set(K.cart, cart);
    if (user && API && synced.current) api("/api/cart", { method: "PUT", body: JSON.stringify({ items: cart }) }).catch(() => {});
  }, [cart, user]);

  // Lock page scroll while an overlay is open
  useEffect(() => {
    document.documentElement.classList.toggle("lx-lock", drawer || !!quick || searchOpen);
  }, [drawer, quick, searchOpen]);

  const add = useCallback((id, variant, qty = 1, { openDrawer = true } = {}) => {
    const p = findProduct(id);
    if (!p) return false;
    if (p.stock <= 0) { notify(`${p.name} is sold out.`); return false; }
    const v = variant || p.variants[0];
    const key = `${id}::${v}`;
    const prev = cartRef.current;
    const existing = prev.find((l) => l.key === key);
    const want = (existing?.qty || 0) + qty;
    const q = Math.min(want, p.stock);
    setCart(existing ? prev.map((l) => (l.key === key ? { ...l, qty: q } : l)) : [...prev, { key, id, variant: v, qty: q }]);
    if (want > p.stock) notify(`Only ${p.stock} available. Your bag has the maximum.`);
    else if (!openDrawer) notify("Added to bag");
    if (openDrawer) setDrawer(true);
    return true;
  }, [notify, findProduct]);

  const setQty = useCallback((key, qty) => {
    setCart((prev) => prev.flatMap((l) => {
      if (l.key !== key) return [l];
      const p = findProduct(l.id);
      if (!p) return [];
      return qty < 1 ? [] : [{ ...l, qty: Math.min(qty, p.stock) }];
    }));
  }, [findProduct]);
  const remove = useCallback((key) => setCart((prev) => prev.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => setCart([]), []);

  const toggleWish = useCallback((id) => {
    const has = wishRef.current.includes(id);
    setWishlist(has ? wishRef.current.filter((x) => x !== id) : [...wishRef.current, id]);
    notify(has ? "Removed from wishlist" : "Saved to wishlist");
  }, [notify]);

  const authenticate = useCallback(async (path, body) => {
    const data = await api(path, { method: "POST", body: JSON.stringify(body) });
    if (!data.token) throw new Error("Sign-in response did not include a session token.");
    store.set(K.token, data.token);
    store.set(K.user, data.user);
    setUser(data.user);
  }, []);
  const logout = useCallback(() => {
    store.del(K.token); store.del(K.user); setUser(null); notify("Signed out");
  }, [notify]);

  const lines = useMemo(() => cart.map((l) => ({ ...l, product: findProduct(l.id) })).filter((l) => l.product), [cart, findProduct]);
  const count = lines.reduce((s, l) => s + l.qty, 0);

  const value = {
    products, productsLoading, productsError, refreshProducts,
    cart, lines, count, add, setQty, remove, clear,
    wishlist, toggleWish,
    user, login: (email, password) => authenticate("/api/auth/login", { email, password }),
    register: (name, email, password) => authenticate("/api/auth/register", { name, email, password }), logout,
    drawer, openDrawer: () => setDrawer(true), closeDrawer: useCallback(() => setDrawer(false), []),
    quick, openQuick: setQuick, closeQuick: useCallback(() => setQuick(null), []),
    searchOpen, setSearchOpen, notify,
  };

  return (
    <ShopCtx.Provider value={value}>
      {children}
      <CartDrawer />
      <QuickView />
      <SearchOverlay />
      {/* Permanent country/currency selector for the whole shopping experience. Do not remove. */}
      <FloatingCurrency />
      <div className="lx-toast-wrap" aria-live="polite">
        {toast && <div key={toast.id} className="lx-toast">{toast.msg}</div>}
      </div>
    </ShopCtx.Provider>
  );
}

export function LuxoviaProvider({ children }) {
  return <CurrencyProvider><ShopProvider>{children}</ShopProvider></CurrencyProvider>;
}

/* ── Totals (shared by drawer, cart, checkout) ───────────────────── */
function useTotals(lines, shipCountry, methodId = "standard") {
  const { convert, country, fd } = useCurrency();
  const cc = shipCountry || country;
  return useMemo(() => {
    const zone = getZone(cc);
    const method = zone.methods.find((m) => m.id === methodId) || zone.methods[0];
    const original = roundTo(lines.reduce((s, l) => s + convert(l.product.compareAt || l.product.price) * l.qty, 0), fd);
    const subtotal = roundTo(lines.reduce((s, l) => s + convert(l.product.price) * l.qty, 0), fd);
    const discount = roundTo(original - subtotal, fd);
    const subtotalInr = lines.reduce((s, l) => s + l.product.price * l.qty, 0);
    const qualifies = subtotalInr >= zone.freeOver;
    const shipping = lines.length === 0 || (qualifies && method.id === "standard") ? 0 : convert(method.price);
    const rule = TAX_RULES[cc];
    let tax = null;
    if (rule) tax = roundTo(rule.included ? subtotal - subtotal / (1 + rule.rate) : (subtotal + shipping) * rule.rate, fd);
    const total = roundTo(subtotal + shipping + (tax && !rule?.included ? tax : 0), fd);
    return {
      zone, method, original, subtotal, discount, shipping, tax, total, qualifies,
      taxIncluded: !!rule?.included, taxLabel: rule ? rule.label : "Taxes & duties",
      remaining: convert(Math.max(0, zone.freeOver - subtotalInr)),
      progress: Math.min(1, subtotalInr / zone.freeOver),
    };
  }, [lines, cc, methodId, convert, fd]);
}

/* ==========================================================================
   SHARED UI
   ========================================================================== */
export function PriceFormatter({ inr, compareAt, size = "md", showPercent = true }) {
  const { price } = useCurrency();
  const off = discountPercent(inr, compareAt);
  return (
    <div className={`lx-price lx-price--${size}`}>
      <span className="lx-price__now">{price(inr)}</span>
      {off > 0 && <s className="lx-price__was">{price(compareAt)}</s>}
      {off > 0 && showPercent && <span className="lx-price__off">Save {off}%</span>}
    </div>
  );
}

function Stars({ rating, count, onClick }) {
  const pct = Math.max(0, Math.min(100, (rating / 5) * 100));
  const inner = (
    <>
      <span className="lx-stars__track" aria-hidden="true">
        ★★★★★<span className="lx-stars__fill" style={{ width: `${pct}%` }}>★★★★★</span>
      </span>
      <span className="lx-stars__meta">{rating.toFixed(1)}{count != null && ` (${count})`}</span>
    </>
  );
  const label = `Rated ${rating.toFixed(1)} out of 5${count != null ? ` from ${count} reviews` : ""}`;
  return onClick
    ? <button type="button" className="lx-stars lx-stars--btn" onClick={onClick} aria-label={`${label}. Read reviews`}>{inner}</button>
    : <span className="lx-stars" role="img" aria-label={label}>{inner}</span>;
}

function Availability({ stock }) {
  const [tone, text] = stock <= 0 ? ["out", "Sold out"] : stock <= 8 ? ["low", `Only ${stock} left`] : ["in", "In stock"];
  return <span className={`lx-stock lx-stock--${tone}`}>{text}</span>;
}

function QtyStepper({ value, onChange, max = 99, min = 1, small = false, label = "Quantity" }) {
  return (
    <div className={`lx-qty ${small ? "lx-qty--sm" : ""}`} role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min && min > 0} aria-label="Decrease quantity"><Icon name="minus" size={14} /></button>
      <output aria-live="polite">{value}</output>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase quantity"><Icon name="plus" size={14} /></button>
    </div>
  );
}

function ProductImage({ src, alt, name, className = "", optional = false, onLoad }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) {
    if (optional) return null;
    return (
      <div className={`lx-ph ${className}`} role="img" aria-label={alt}>
        <span className="lx-ph__mark">LUXOVIA</span>
        <span className="lx-ph__name">{name}</span>
      </div>
    );
  }
  return <img className={className} src={src} alt={alt} loading="lazy" decoding="async" onLoad={onLoad} onError={() => setFailed(true)} />;
}

function Accordion({ title, open, onToggle, children, id }) {
  return (
    <div className={`lx-acc ${open ? "is-open" : ""}`} id={id}>
      <h3>
        <button type="button" aria-expanded={open} onClick={onToggle}>
          <span>{title}</span><Icon name="plus" size={16} />
        </button>
      </h3>
      <div className="lx-acc__panel" role="region" aria-label={title}>
        <div className="lx-acc__inner">{children}</div>
      </div>
    </div>
  );
}

function EmptyState({ title, text, action = "Continue shopping", onAction }) {
  return (
    <div className="lx-empty">
      <svg className="lx-empty__bag" viewBox="0 0 120 120" aria-hidden="true">
        <path d="M30 42h60l6 62H24l6-62Z" />
        <path d="M46 42v-8a14 14 0 0 1 28 0v8" />
        <path className="lx-empty__line" d="M44 70h32" />
      </svg>
      <h2>{title}</h2>
      <p>{text}</p>
      <button type="button" className="lx-btn" onClick={() => { onAction?.(); navigate("/shop"); }}>{action}</button>
    </div>
  );
}

function FreeShipBar({ t }) {
  const { format } = useCurrency();
  return (
    <div className="lx-freeship">
      <p>
        {t.qualifies
          ? <>You’ve unlocked free standard shipping to {t.zone.label}.</>
          : <>Add <strong>{format(t.remaining)}</strong> for free standard shipping to {t.zone.label}.</>}
      </p>
      <div className="lx-freeship__track"><span style={{ transform: `scaleX(${t.progress})` }} /></div>
    </div>
  );
}

function SummaryRows({ t }) {
  const { format } = useCurrency();
  return (
    <dl className="lx-sum">
      <div><dt>Subtotal</dt><dd>{format(t.original)}</dd></div>
      {t.discount > 0 && <div className="lx-sum__save"><dt>Discount</dt><dd>−{format(t.discount)}</dd></div>}
      <div><dt>Shipping<small>{t.method.name}, {t.zone.label}</small></dt><dd>{t.shipping === 0 ? "Free" : format(t.shipping)}</dd></div>
      <div>
        <dt>{t.taxLabel}<small>{t.tax == null ? "Depends on delivery address" : t.taxIncluded ? "Included in prices" : "Estimated"}</small></dt>
        <dd>{t.tax == null ? "At payment" : format(t.tax)}</dd>
      </div>
      <div className="lx-sum__total"><dt>Total</dt><dd>{format(t.total)}</dd></div>
    </dl>
  );
}

/* ==========================================================================
   COUNTRY & CURRENCY SELECTOR (the only one on the site)
   ========================================================================== */
export function CurrencySelector() {
  const { country, currency, wanted, setCountry, fx, detecting, pickerOpen: open, setPickerOpen: setOpen } = useCurrency();
  const [query, setQuery] = useState("");
  const close = useCallback(() => setOpen(false), [setOpen]);
  const ref = useOutside(close);
  const searchRef = useRef(null);
  const listRef = useRef(null);
  useEscape(close, open);

  useEffect(() => {
    if (!open) return undefined;
    setQuery("");
    // Focus the search box on devices with a keyboard; avoid popping the phone keyboard.
    if (window.matchMedia?.("(hover: hover)").matches) {
      const t = setTimeout(() => searchRef.current?.focus(), 40);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [open]);

  const current = COUNTRIES.find((c) => c.code === country);
  const symbol = symbolOf(currency);
  const results = useMemo(() => {
    const s = query.trim().toLowerCase();
    if (!s) return COUNTRIES;
    return COUNTRIES.filter((c) => {
      const hay = `${c.name} ${c.code} ${c.currency} ${symbolOf(c.currency)} ${c.currency === "EUR" ? "europe euro" : ""}`.toLowerCase();
      return hay.includes(s);
    });
  }, [query]);

  const time = fx.updatedAt ? new Date(fx.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : null;
  let status = detecting ? "Detecting your location…" : fx.loading ? "Loading live exchange rates…" : `Live exchange rates, updated ${time}`;
  if (fx.error && !fx.updatedAt) status = `Live rates are unavailable right now, so prices show in ${BASE_CURRENCY}.`;
  else if (fx.error) status = `Using rates saved at ${time}. Live rates will retry automatically.`;
  else if (wanted !== currency) status = `${wanted} rate unavailable. Showing ${currency}.`;

  const choose = (code) => { setCountry(code); setOpen(false); };
  const moveFocus = (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = [...(listRef.current?.querySelectorAll("button") || [])];
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement);
    if (i === -1) { items[e.key === "ArrowDown" ? 0 : items.length - 1].focus(); return; }
    const next = e.key === "ArrowDown" ? Math.min(items.length - 1, i + 1) : i - 1;
    if (next < 0) searchRef.current?.focus(); else items[next].focus();
  };

  return (
    <div className={`lx-cur ${open ? "is-open" : ""}`} ref={ref}>
      <button type="button" className="lx-cur__btn" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="dialog"
        aria-label={`Country and currency: ${current?.name}, ${currency}. Change`}>
        <span className="lx-cur__flag"><Flag code={country} /></span>
        <span className="lx-cur__country">{current?.name}</span>
        <span className="lx-cur__dot" aria-hidden="true" />
        <span className="lx-cur__money">{currency} {symbol !== currency ? symbol : ""}</span>
        <span className="lx-cur__chev"><Icon name="chevron" size={14} /></span>
      </button>

      {open && (
        <>
          <div className="lx-cur__scrim" onClick={close} aria-hidden="true" />
          <div className="lx-cur__pop" role="dialog" aria-label="Choose country and currency">
            <div className="lx-cur__head">
              <p className="lx-cur__title"><Icon name="globe" size={16} /> Shipping country & currency</p>
              <button type="button" className="lx-icon-btn lx-cur__close" onClick={close} aria-label="Close"><Icon name="close" size={16} /></button>
            </div>
            <label className="lx-cur__search">
              <Icon name="search" size={16} />
              <input ref={searchRef} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search country or currency"
                aria-label="Search country or currency" onKeyDown={(e) => {
                  if (e.key === "Enter" && results[0]) { e.preventDefault(); choose(results[0].code); }
                  else moveFocus(e);
                }} />
            </label>
            <ul ref={listRef} className="lx-cur__list" role="listbox" aria-label="Countries" onKeyDown={moveFocus}>
              {results.map((c) => (
                <li key={c.code}>
                  <button type="button" role="option" aria-selected={c.code === country}
                    className={c.code === country ? "is-active" : ""} onClick={() => choose(c.code)}>
                    <Flag code={c.code} />
                    <span className="lx-cur__name">{c.name}</span>
                    <span className="lx-cur__code">{c.currency}<b>{symbolOf(c.currency)}</b></span>
                    <span className="lx-cur__tick">{c.code === country && <Icon name="check" size={15} />}</span>
                  </button>
                </li>
              ))}
              {!results.length && <li className="lx-cur__none">No country matches “{query}”.</li>}
            </ul>
            <p className="lx-cur__status">
              {status}
              {fx.error && <button type="button" className="lx-link" onClick={fx.refresh}>Retry</button>}
            </p>
          </div>
        </>
      )}
    </div>
  );
}

/* Decides when and where the floating selector shows.
   - Shop routes: always visible. Starts under the page header, then pins.
   - Homepage: visible while the product section is on screen, hidden on the hero.
   - Pins below any fixed / sticky navbar if your navbar becomes one. */
const findHomeShopSection = () => {
  const explicit = document.querySelector("[data-lx-shop-section]");
  if (explicit) return explicit;
  const grid = document.querySelector(".lx-grid");
  if (!grid) return null;
  return grid.closest("section, [id]") || grid;
};

function useFloatState() {
  const [state, setState] = useState({ visible: false, top: null, pinned: false });
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      let min = 14;
      document.querySelectorAll("header, nav, [data-lx-navbar]").forEach((el) => {
        if (el.closest(".lx-root, .lx-floatcur, .lx-drawer, .lx-modal, .lx-search")) return;
        const pos = getComputedStyle(el).position;
        if (pos !== "fixed" && pos !== "sticky") return;
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.top <= 2 && r.bottom > 0 && r.bottom < window.innerHeight / 3) min = Math.max(min, r.bottom + 12);
      });

      let visible = false;
      let anchorTop = null;
      if (isShopRoute(readHash())) {
        visible = true;
        const a = document.querySelector("[data-lx-float-anchor]");
        if (a) anchorTop = a.getBoundingClientRect().top;
      } else {
        const sec = findHomeShopSection();
        if (sec) {
          const r = sec.getBoundingClientRect();
          visible = r.top < window.innerHeight * 0.6 && r.bottom > min + 80;
          anchorTop = r.top;
        }
      }
      const top = Math.round(Math.max(min, anchorTop != null ? anchorTop + 16 : min));
      const pinned = anchorTop == null || anchorTop + 16 <= min;
      setState((s) => (s.visible === visible && s.top === top && s.pinned === pinned ? s : { visible, top, pinned }));
    };
    const req = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    const poll = setInterval(req, 700); // catches sections that mount later or layout shifts
    window.addEventListener("scroll", req, { passive: true });
    window.addEventListener("resize", req);
    window.addEventListener("hashchange", req);
    document.addEventListener("transitionend", req, true);
    document.addEventListener("animationend", req, true);
    return () => {
      cancelAnimationFrame(raf); clearInterval(poll);
      window.removeEventListener("scroll", req);
      window.removeEventListener("resize", req);
      window.removeEventListener("hashchange", req);
      document.removeEventListener("transitionend", req, true);
      document.removeEventListener("animationend", req, true);
    };
  }, []);
  return state;
}

export function FloatingCurrency() {
  const { visible, top, pinned } = useFloatState();
  const { pickerOpen, setPickerOpen } = useCurrency();
  const shown = visible || pickerOpen;
  useEffect(() => { if (!visible) setPickerOpen(false); }, [visible, setPickerOpen]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className={`lx-floatcur ${shown ? "is-visible" : ""} ${pinned && !pickerOpen ? "is-pinned" : ""}`}
      style={top != null ? { "--lx-float-top": `${top}px` } : undefined} aria-hidden={!shown}>
      <CurrencySelector />
    </div>,
    document.body,
  );
}

/* Small text button that opens the one selector (used in banner, menu, footer). */
function ChangeCurrency({ className = "lx-link", children = "Change" }) {
  const { setPickerOpen } = useCurrency();
  return (
    <button type="button" className={className}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); setPickerOpen(true); }}>{children}</button>
  );
}

/* ==========================================================================
   NAVIGATION
   ========================================================================== */
export function NavActions({ compact = false }) {
  const { count, wishlist, openDrawer, setSearchOpen } = useShop();
  return (
    <div className="lx-actions">
      <button type="button" className="lx-icon-btn" onClick={() => setSearchOpen(true)} aria-label="Search products"><Icon name="search" /></button>
      {!compact && <a className="lx-icon-btn lx-hide-sm" href="#/account" aria-label="Account"><Icon name="user" /></a>}
      <a className="lx-icon-btn" href="#/wishlist" aria-label={`Wishlist, ${wishlist.length} items`}>
        <Icon name="heart" />{wishlist.length > 0 && <span className="lx-count">{wishlist.length}</span>}
      </a>
      <button type="button" className="lx-icon-btn" onClick={openDrawer} aria-label={`Shopping bag, ${count} items`}>
        <Icon name="bag" />{count > 0 && <span key={count} className="lx-count lx-count--pop">{count}</span>}
      </button>
    </div>
  );
}

const goAbout = () => {
  navigate("/");
  setTimeout(() => document.getElementById("about")?.scrollIntoView({ behavior: "smooth" }), 120);
};

function CategoriesMenu() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useOutside(close);
  useEscape(close, open);
  return (
    <div className="lx-catmenu" ref={ref}>
      <button type="button" className="lx-nav__link" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        Categories <Icon name="chevron" size={14} />
      </button>
      {open && (
        <ul className="lx-catmenu__pop">
          {CATEGORIES.slice(1).map((c) => (
            <li key={c.id}><a href={`#/shop?category=${c.id}`} onClick={close}>{c.name}</a></li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* Used on shop pages. If your existing navbar is global, render
   <LuxoviaShop withNav={false} /> and put <NavActions /> in your navbar. */
export function ShopNav() {
  const { country, currency } = useCurrency();
  const [menu, setMenu] = useState(false);
  const close = useCallback(() => setMenu(false), []);
  useEscape(close, menu);
  const c = COUNTRIES.find((x) => x.code === country);
  return (
    <header className="lx-nav">
      <div className="lx-nav__inner">
        <button type="button" className="lx-icon-btn lx-show-sm" onClick={() => setMenu(true)} aria-label="Open menu"><Icon name="menu" /></button>
        <nav className="lx-nav__left" aria-label="Main">
          <a className="lx-nav__link" href="#/shop">Shop</a>
          <CategoriesMenu />
          <a className="lx-nav__link" href="#/shop?deals=1">Deals</a>
          <button type="button" className="lx-nav__link" onClick={goAbout}>About</button>
        </nav>
        <a className="lx-logo" href="#/" aria-label="LUXOVIA home">LUXOVIA</a>
        <NavActions />
      </div>
      <div className={`lx-sheet ${menu ? "is-open" : ""}`}>
        <div className="lx-sheet__scrim" onClick={close} />
        <nav className="lx-sheet__panel" aria-label="Mobile">
          <button type="button" className="lx-icon-btn" onClick={close} aria-label="Close menu"><Icon name="close" /></button>
          <a href="#/shop" onClick={close}>Shop all</a>
          {CATEGORIES.slice(1).map((cat) => <a key={cat.id} className="lx-sheet__sub" href={`#/shop?category=${cat.id}`} onClick={close}>{cat.name}</a>)}
          <a href="#/shop?deals=1" onClick={close}>Deals</a>
          <button type="button" onClick={() => { close(); goAbout(); }}>About</button>
          <a href="#/account" onClick={close}>Account</a>
          <div className="lx-sheet__cur">
            <span>{c?.name}, {currency}</span>
            <span onClick={close}><ChangeCurrency /></span>
          </div>
        </nav>
      </div>
    </header>
  );
}

export function CountryDetection() {
  const { autoDetected, country, currency } = useCurrency();
  const [hidden, setHidden] = useState(() => store.get(K.geoAck, false));
  if (!autoDetected || hidden) return null;
  const c = COUNTRIES.find((x) => x.code === country);
  return (
    <div className="lx-geo" role="status">
      <Flag code={country} />
      <span>Showing prices in {currency} for {c?.name}.</span>
      <ChangeCurrency />
      <button type="button" className="lx-icon-btn" aria-label="Dismiss" onClick={() => { store.set(K.geoAck, true); setHidden(true); }}>
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}

/* ==========================================================================
   PRODUCT CARD + GRID
   ========================================================================== */
export function ProductCard({ product: p, index = 0 }) {
  const { add, toggleWish, wishlist, openQuick } = useShop();
  const [added, setAdded] = useState(false);
  const [hasAlt, setHasAlt] = useState(false);
  const [pop, setPop] = useState(false);
  const wished = wishlist.includes(p.id);
  const soldOut = p.stock <= 0;
  const off = discountPercent(p.price, p.compareAt);
  const href = `#/product/${p.slug}`;

  const onAdd = () => {
    if (add(p.id, p.variants[0], 1, { openDrawer: false })) {
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    }
  };
  const onWish = () => { toggleWish(p.id); setPop(true); setTimeout(() => setPop(false), 450); };

  return (
    <article className={`lx-card ${soldOut ? "is-soldout" : ""}`} style={{ "--i": Math.min(index, 11) }}>
      <div className={`lx-card__media ${hasAlt ? "has-alt" : ""}`}>
        <a href={href} className="lx-card__link" aria-label={p.name} tabIndex={-1}>
          <ProductImage src={p.image} alt={p.name} name={p.name} className="lx-card__img" />
          <ProductImage src={p.images[1]} alt="" name={p.name} optional className="lx-card__img lx-card__img--alt" onLoad={() => setHasAlt(true)} />
        </a>
        <div className="lx-card__badges">
          {off > 0 && !soldOut && <span className="lx-badge">−{off}%</span>}
          {soldOut && <span className="lx-badge lx-badge--muted">Sold out</span>}
        </div>
        <button type="button" className={`lx-heart ${wished ? "is-on" : ""} ${pop ? "is-pop" : ""}`} onClick={onWish}
          aria-pressed={wished} aria-label={wished ? `Remove ${p.name} from wishlist` : `Save ${p.name} to wishlist`}>
          <Icon name="heart" size={17} fill={wished ? "currentColor" : "none"} />
        </button>
        <button type="button" className="lx-quick" onClick={() => openQuick(p.id)}>Quick view</button>
      </div>
      <div className="lx-card__body">
        <p className="lx-card__cat">{categoryName(p.category)}</p>
        <a href={href} className="lx-card__name">{p.name}</a>
        <Stars rating={p.rating} count={p.reviewCount} />
        <div className="lx-card__meta">
          <PriceFormatter inr={p.price} compareAt={p.compareAt} size="sm" showPercent={false} />
          <Availability stock={p.stock} />
        </div>
        <button type="button" className={`lx-btn lx-btn--block lx-btn--sm lx-card__add ${added ? "is-done" : ""}`} onClick={onAdd} disabled={soldOut}>
          {soldOut ? "Sold out" : added ? <><Icon name="check" size={15} /> Added to bag</> : <><Icon name="bag" size={15} /> Add to cart</>}
        </button>
      </div>
    </article>
  );
}

export function ProductGrid({ products }) {
  if (!products.length) {
    return <p className="lx-grid-empty">No products here yet. Try another category.</p>;
  }
  return (
    <div className="lx-grid">
      {products.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
    </div>
  );
}

/* ==========================================================================
   PRODUCT LISTING PAGE
   ========================================================================== */
const SORTS = {
  featured: { label: "Featured", fn: null },
  "price-asc": { label: "Price: low to high", fn: (a, b) => a.price - b.price },
  "price-desc": { label: "Price: high to low", fn: (a, b) => b.price - a.price },
  rating: { label: "Top rated", fn: (a, b) => b.rating - a.rating },
  discount: { label: "Biggest savings", fn: (a, b) => discountPercent(b.price, b.compareAt) - discountPercent(a.price, a.compareAt) },
};

function ShopListing({ route }) {
  const { products, productsLoading, productsError } = useShop();
  const cat = route.query.get("category") || "all";
  const deals = route.query.get("deals") === "1";
  const [sort, setSort] = useState("featured");
  const link = (c, d) => {
    const q = new URLSearchParams();
    if (c !== "all") q.set("category", c);
    if (d) q.set("deals", "1");
    const s = q.toString();
    return `/shop${s ? `?${s}` : ""}`;
  };
  const list = useMemo(() => {
    const l = products.filter((p) =>
      (cat === "all" || p.category === cat) &&
      (deals ? p.isOffer === true : p.isOffer !== true)
    );
    return SORTS[sort].fn ? [...l].sort(SORTS[sort].fn) : l;
  }, [cat, deals, sort, products]);
  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [
    c.id,
    products.filter((p) =>
      (c.id === "all" || p.category === c.id) &&
      (deals ? p.isOffer === true : p.isOffer !== true)
    ).length,
  ])), [deals, products]);

  return (
    <section className="lx-page lx-shop">
      <header className="lx-shop__head">
        <h1>{deals ? "Considered Savings" : "Discover Everyday Essentials"}</h1>
        <p>{deals ? "Selected essentials, currently reduced." : "Thoughtfully selected products for your everyday lifestyle."}</p>
      </header>
      <div className="lx-toolbar">
        <div className="lx-cats" role="group" aria-label="Product categories">
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" aria-pressed={cat === c.id} className={cat === c.id ? "is-active" : ""}
              onClick={() => navigate(link(c.id, deals))}>
              {c.name}<span className="lx-cats__n">{counts[c.id]}</span>
            </button>
          ))}
        </div>
        <div className="lx-toolbar__end">
          <label className="lx-toggle">
            <input type="checkbox" checked={deals} onChange={(e) => navigate(link(cat, e.target.checked))} />
            <span>Deals only</span>
          </label>
          <label className="lx-select">
            <span className="lx-sr">Sort products</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
            <Icon name="chevron" size={14} />
          </label>
        </div>
      </div>
      <p className="lx-results">
        {`${list.length} ${list.length === 1 ? "product" : "products"}`}
        {productsLoading ? " · Updating catalogue…" : ""}
      </p>
      {productsError && <p className="lx-notice" role="status">{productsError}</p>}
      <ProductGrid key={`${cat}-${deals}-${sort}`} products={list} />
    </section>
  );
}

/* ==========================================================================
   QUICK VIEW
   ========================================================================== */
function QuickView() {
  const { quick, closeQuick, add, toggleWish, wishlist, products } = useShop();
  const p = quick ? products.find((item) => item.id === String(quick)) : null;
  const [variant, setVariant] = useState("");
  const [qty, setQty] = useState(1);
  useEffect(() => { if (p) { setVariant(p.variants[0]); setQty(1); } }, [quick]); // eslint-disable-line react-hooks/exhaustive-deps
  useEscape(closeQuick, !!p);
  if (!p) return null;
  const soldOut = p.stock <= 0;
  const wished = wishlist.includes(p.id);
  return (
    <div className="lx-modal" role="dialog" aria-modal="true" aria-label={`Quick view: ${p.name}`}>
      <div className="lx-modal__scrim" onClick={closeQuick} />
      <div className="lx-modal__panel">
        <button type="button" className="lx-icon-btn lx-modal__close" onClick={closeQuick} aria-label="Close quick view"><Icon name="close" /></button>
        <div className="lx-modal__media"><ProductImage src={p.image} alt={p.name} name={p.name} /></div>
        <div className="lx-modal__info">
          <h2>{p.name}</h2>
          <Stars rating={p.rating} count={p.reviewCount} />
          <PriceFormatter inr={p.price} compareAt={p.compareAt} size="md" />
          <p className="lx-muted">{p.description}</p>
          {p.variants.length > 1 && (
            <VariantPicker variants={p.variants} value={variant} onChange={setVariant} />
          )}
          <div className="lx-row">
            <QtyStepper value={qty} onChange={(q) => setQty(Math.max(1, Math.min(q, p.stock || 1)))} max={p.stock} />
            <Availability stock={p.stock} />
          </div>
          <div className="lx-row">
            <button type="button" className="lx-btn lx-btn--grow" disabled={soldOut}
              onClick={() => { if (add(p.id, variant, qty)) closeQuick(); }}>{soldOut ? "Sold out" : "Add to cart"}</button>
            <button type="button" className={`lx-btn lx-btn--icon lx-btn--ghost ${wished ? "is-on" : ""}`} onClick={() => toggleWish(p.id)}
              aria-pressed={wished} aria-label={wished ? "Remove from wishlist" : "Save to wishlist"}>
              <Icon name="heart" fill={wished ? "currentColor" : "none"} />
            </button>
          </div>
          <a className="lx-link" href={`#/product/${p.slug}`} onClick={closeQuick}>View full details</a>
        </div>
      </div>
    </div>
  );
}

function VariantPicker({ variants, value, onChange }) {
  return (
    <fieldset className="lx-variants">
      <legend>Option <span>{value}</span></legend>
      <div>
        {variants.map((v) => (
          <button key={v} type="button" aria-pressed={v === value} className={v === value ? "is-active" : ""} onClick={() => onChange(v)}>{v}</button>
        ))}
      </div>
    </fieldset>
  );
}

/* ==========================================================================
   SEARCH
   ========================================================================== */
function SearchOverlay() {
  const { searchOpen, setSearchOpen, products } = useShop();
  const { price } = useCurrency();
  const [q, setQ] = useState("");
  const input = useRef(null);
  const close = useCallback(() => setSearchOpen(false), [setSearchOpen]);
  useEscape(close, searchOpen);
  useEffect(() => {
    if (!searchOpen) return undefined;
    setQ("");
    const t = setTimeout(() => input.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [searchOpen]);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return products.filter((p) => p.name.toLowerCase().includes(s) || categoryName(p.category).toLowerCase().includes(s)).slice(0, 8);
  }, [q, products]);
  if (!searchOpen) return null;
  return (
    <div className="lx-search" role="dialog" aria-modal="true" aria-label="Search products">
      <div className="lx-search__scrim" onClick={close} />
      <div className="lx-search__panel">
        <div className="lx-search__bar">
          <Icon name="search" />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" aria-label="Search products"
            onKeyDown={(e) => { if (e.key === "Enter" && results[0]) { navigate(`/product/${results[0].slug}`); close(); } }} />
          <button type="button" className="lx-icon-btn" onClick={close} aria-label="Close search"><Icon name="close" /></button>
        </div>
        {q && results.length > 0 && (
          <ul className="lx-search__results">
            {results.map((p) => (
              <li key={p.id}>
                <a href={`#/product/${p.slug}`} onClick={close}>
                  <span className="lx-search__thumb"><ProductImage src={p.image} alt="" name={p.name} /></span>
                  <span className="lx-search__name">{p.name}<small>{categoryName(p.category)}</small></span>
                  <span className="lx-search__price">{price(p.price)}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
        {q && results.length === 0 && <p className="lx-search__empty">No products match “{q}”. Try a category such as pet, car or kitchen.</p>}
        {!q && (
          <div className="lx-search__suggest">
            {CATEGORIES.slice(1).map((c) => <a key={c.id} href={`#/shop?category=${c.id}`} onClick={close}>{c.name}</a>)}
          </div>
        )}
      </div>
    </div>
  );
}

/* ==========================================================================
   PRODUCT DETAILS PAGE
   ========================================================================== */
export function ProductGallery({ product }) {
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState(null);
  const pointer = useRef("mouse");
  useEffect(() => { setActive(0); setZoom(null); }, [product.id]);
  const imgs = product.images?.length ? product.images : [product.image || null];
  const many = imgs.length > 1;
  const pos = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
  };
  const step = (d) => { setZoom(null); setActive((a) => (a + d + imgs.length) % imgs.length); };
  const canZoom = !!imgs[active];

  return (
    <div className={`lx-gallery ${many ? "" : "is-single"}`}>
      {many && (
        <div className="lx-gallery__thumbs" role="tablist" aria-label="Product images">
          {imgs.map((src, i) => (
            <button key={`${i}-${src}`} type="button" role="tab" aria-selected={i === active} className={i === active ? "is-active" : ""}
              onClick={() => { setActive(i); setZoom(null); }} aria-label={`Image ${i + 1}`}>
              <ProductImage src={src} alt="" name={product.name} />
            </button>
          ))}
        </div>
      )}
      <div className={`lx-gallery__main ${zoom ? "is-zoomed" : ""} ${canZoom ? "" : "no-zoom"}`}
        style={{ "--zx": `${zoom?.x ?? 50}%`, "--zy": `${zoom?.y ?? 50}%` }}
        onPointerDown={(e) => { pointer.current = e.pointerType; }}
        onPointerMove={(e) => { if (canZoom && e.pointerType === "mouse") setZoom(pos(e)); }}
        onPointerLeave={(e) => { if (e.pointerType === "mouse") setZoom(null); }}
        onClick={(e) => { if (canZoom && pointer.current !== "mouse") setZoom((z) => (z ? null : pos(e))); }}>
        <div key={active} className="lx-gallery__frame">
          <ProductImage src={imgs[active]} alt={`${product.name}, image ${active + 1} of ${imgs.length}`} name={product.name} />
        </div>
        {many && <button type="button" className="lx-gallery__nav lx-gallery__nav--prev" onClick={(e) => { e.stopPropagation(); step(-1); }} aria-label="Previous image"><Icon name="left" /></button>}
        {many && <button type="button" className="lx-gallery__nav lx-gallery__nav--next" onClick={(e) => { e.stopPropagation(); step(1); }} aria-label="Next image"><Icon name="right" /></button>}
        {canZoom && <span className="lx-gallery__hint">{zoom ? "" : "Hover or tap to zoom"}</span>}
      </div>
    </div>
  );
}

export function ProductDetails({ slug }) {
  const { add, toggleWish, wishlist, products, productsLoading, productsError } = useShop();
  const p = products.find((item) => item.slug === slug);
  const { country, price } = useCurrency();
  const [variant, setVariant] = useState(p?.variants[0] || "");
  const [qty, setQty] = useState(1);
  const [open, setOpen] = useState({ description: true });
  const reviewsRef = useRef(null);
  const [relRef, relShown] = useReveal();

  useEffect(() => { if (p) { setVariant(p.variants[0] || "Standard"); setQty(1); setOpen({ description: true }); } }, [slug, p]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!p && productsLoading) return <section className="lx-page lx-narrow"><p className="lx-muted">Loading product…</p></section>;
  if (!p && productsError) return <section className="lx-page lx-narrow"><h1>Products are unavailable</h1><p className="lx-muted">{productsError}</p></section>;
  if (!p) return <NotFound />;

  const wished = wishlist.includes(p.id);
  const soldOut = p.stock <= 0;
  const zone = getZone(country);
  const rule = TAX_RULES[country];
  const toggle = (k) => setOpen((o) => ({ ...o, [k]: !o[k] }));
  const related = [...products.filter((x) => x.category === p.category && x.id !== p.id),
    ...products.filter((x) => x.category !== p.category)].slice(0, 4);

  return (
    <section className="lx-page lx-pdp">
      <nav className="lx-crumbs" aria-label="Breadcrumb">
        <a href="#/shop">Shop</a><span aria-hidden="true">/</span>
        <a href={`#/shop?category=${p.category}`}>{categoryName(p.category)}</a><span aria-hidden="true">/</span>
        <span aria-current="page">{p.name}</span>
      </nav>

      <div className="lx-pdp__layout">
        <ProductGallery product={p} />

        <div className="lx-pdp__info">
          <h1>{p.name}</h1>
          <Stars rating={p.rating} count={p.reviewCount}
            onClick={() => { setOpen((o) => ({ ...o, reviews: true })); setTimeout(() => reviewsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }} />
          <PriceFormatter inr={p.price} compareAt={p.compareAt} size="lg" />
          <p className="lx-pdp__tax">
            {rule?.included ? `Price includes ${rule.label}.` : rule ? `${rule.label} is added at checkout.` : "Taxes and duties are calculated at payment."}
          </p>
          <p className="lx-pdp__desc">{p.description}</p>

          <dl className="lx-pdp__specs">
            {Object.entries(p.specs).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>

          {p.variants.length > 1 && <VariantPicker variants={p.variants} value={variant} onChange={setVariant} />}

          <div className="lx-row">
            <QtyStepper value={qty} onChange={(q) => setQty(Math.max(1, Math.min(q, p.stock || 1)))} max={Math.max(1, p.stock)} />
            <Availability stock={p.stock} />
          </div>

          <div className="lx-pdp__buy">
            <button type="button" className="lx-btn lx-btn--ghost lx-btn--grow" disabled={soldOut} onClick={() => add(p.id, variant, qty)}>
              {soldOut ? "Sold out" : "Add to cart"}
            </button>
            <button type="button" className="lx-btn lx-btn--grow" disabled={soldOut}
              onClick={() => { if (add(p.id, variant, qty, { openDrawer: false })) navigate("/checkout"); }}>Buy now</button>
            <button type="button" className={`lx-btn lx-btn--icon lx-btn--ghost ${wished ? "is-on" : ""}`} onClick={() => toggleWish(p.id)}
              aria-pressed={wished} aria-label={wished ? "Remove from wishlist" : "Save to wishlist"}>
              <Icon name="heart" fill={wished ? "currentColor" : "none"} />
            </button>
          </div>

          <p className="lx-pdp__ship"><Icon name="truck" size={18} />
            Delivers to {zone.label} in {zone.methods[0].days[0]}–{zone.methods[0].days[1]} days. Free standard shipping over {price(zone.freeOver)}.
          </p>

          <div className="lx-accs">
            <Accordion title="Product description" open={!!open.description} onToggle={() => toggle("description")}>
              <p>{p.description}</p>
              <p>Every LUXOVIA essential is chosen for everyday use: practical materials, a quiet design and lasting quality.</p>
            </Accordion>
            <Accordion title="Product features" open={!!open.features} onToggle={() => toggle("features")}>
              <ul className="lx-list">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
            </Accordion>
            <Accordion title="Specifications" open={!!open.specs} onToggle={() => toggle("specs")}>
              <dl className="lx-pdp__specs lx-pdp__specs--full">
                {Object.entries(p.specs).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                <div><dt>Options</dt><dd>{p.variants.join(", ")}</dd></div>
              </dl>
            </Accordion>
            <Accordion title="Shipping information" open={!!open.shipping} onToggle={() => toggle("shipping")}>
              <ul className="lx-list">
                {zone.methods.map((m) => (
                  <li key={m.id}><strong>{m.name}</strong>: {price(m.price)}, {m.days[0]}–{m.days[1]} business days ({etaRange(m.days)})</li>
                ))}
              </ul>
              <p>Free standard shipping to {zone.label} on orders over {price(zone.freeOver)}. Import duties, where applicable, are shown before you pay.</p>
            </Accordion>
            <Accordion title="Return & refund policy" open={!!open.returns} onToggle={() => toggle("returns")}>
              <ul className="lx-list">{RETURN_POLICY.map((r) => <li key={r}>{r}</li>)}</ul>
            </Accordion>
            <div ref={reviewsRef}>
              <Accordion title={`title="Customer reviews" (${p.reviewCount})`} open={!!open.reviews} onToggle={() => toggle("reviews")}>
                <ProductReviews key={p.id} product={p} />
              </Accordion>
            </div>
          </div>
        </div>
      </div>

      <section ref={relRef} className={`lx-related lx-reveal ${relShown ? "is-in" : ""}`} aria-labelledby="lx-related-h">
        <h2 id="lx-related-h">You may also like</h2>
        <ProductGrid products={related} />
      </section>
    </section>
  );
}

function Reviews({ product }) {
  const [state, setState] = useState({ status: API ? "loading" : "idle", items: [] });
  useEffect(() => {
    if (!API) return;
    setState({ status: "loading", items: [] });
    api(`/api/products/${product.id}/reviews`)
      .then((d) => setState({ status: "ok", items: d.items || [] }))
      .catch(() => setState({ status: "error", items: [] }));
  }, [product.id]);
  return (
    <div className="lx-reviews">
      <div className="lx-reviews__score">
        <strong>{product.rating.toFixed(1)}</strong>
        <Stars rating={product.rating} />
        <span className="lx-muted">Based on {product.reviewCount} ratings</span>
      </div>
      {state.status === "loading" && <p className="lx-muted">Loading reviews…</p>}
      {state.status === "error" && <p className="lx-muted">Written reviews couldn’t be loaded. Please try again later.</p>}
      {(state.status === "idle" || (state.status === "ok" && !state.items.length)) && <p className="lx-muted">No written reviews yet.</p>}
      {state.items.map((r) => (
        <article key={r.id} className="lx-review">
          <Stars rating={r.rating} />
          <h4>{r.title}</h4>
          <p>{r.body}</p>
          <span className="lx-muted">{r.author}, {new Date(r.date).toLocaleDateString()}</span>
        </article>
      ))}
    </div>
  );
}

/* ==========================================================================
   WISHLIST
   ========================================================================== */
export function Wishlist() {
  const { wishlist, toggleWish, add, user, products } = useShop();
  const items = wishlist.map((id) => products.find((p) => p.id === String(id))).filter(Boolean);
  if (!items.length) {
    return <section className="lx-page"><EmptyState title="Your wishlist is empty" text="Tap the heart on any product to save it here for later." action="Discover products" /></section>;
  }
  return (
    <section className="lx-page lx-wish">
      <header className="lx-page__head">
        <h1>Wishlist</h1>
        <p className="lx-muted">{items.length} saved {items.length === 1 ? "item" : "items"}. {user ? "Synced to your account." : <><a className="lx-link" href="#/account">Sign in</a> to keep it across devices.</>}</p>
      </header>
      <ul className="lx-wish__list">
        {items.map((p) => (
          <li key={p.id} className="lx-wish__item">
            <a href={`#/product/${p.slug}`} className="lx-wish__thumb"><ProductImage src={p.image} alt={p.name} name={p.name} /></a>
            <div className="lx-wish__info">
              <a href={`#/product/${p.slug}`} className="lx-wish__name">{p.name}</a>
              <PriceFormatter inr={p.price} compareAt={p.compareAt} size="sm" />
              <Availability stock={p.stock} />
            </div>
            <div className="lx-wish__actions">
              <button type="button" className="lx-btn lx-btn--sm" disabled={p.stock <= 0} onClick={() => add(p.id, p.variants[0])}>
                {p.stock <= 0 ? "Sold out" : "Add to cart"}
              </button>
              <button type="button" className="lx-link" onClick={() => toggleWish(p.id)}>Remove</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ==========================================================================
   CART (line, drawer, page)
   ========================================================================== */
function CartLine({ line, compact = false }) {
  const { setQty, remove, closeDrawer } = useShop();
  const { convert, format } = useCurrency();
  const p = line.product;
  return (
    <li className={`lx-line ${compact ? "lx-line--compact" : ""}`}>
      <a href={`#/product/${p.slug}`} className="lx-line__thumb" onClick={closeDrawer}>
        <ProductImage src={p.image} alt={p.name} name={p.name} />
      </a>
      <div className="lx-line__info">
        <a href={`#/product/${p.slug}`} className="lx-line__name" onClick={closeDrawer}>{p.name}</a>
        <span className="lx-line__variant">{line.variant}</span>
        <span className="lx-line__unit">
          {format(convert(p.price))}{!compact && p.compareAt && <s>{format(convert(p.compareAt))}</s>}
        </span>
        <div className="lx-line__controls">
          <QtyStepper small value={line.qty} min={0} max={p.stock} onChange={(q) => setQty(line.key, q)} />
          <button type="button" className="lx-link" onClick={() => remove(line.key)}>Remove</button>
        </div>
      </div>
      <span className="lx-line__total">{format(convert(p.price) * line.qty)}</span>
    </li>
  );
}

export function CartDrawer() {
  const { drawer, closeDrawer, lines, count } = useShop();
  const { format } = useCurrency();
  const t = useTotals(lines);
  useEscape(closeDrawer, drawer);
  return (
    <div className={`lx-drawer ${drawer ? "is-open" : ""}`}>
      <div className="lx-drawer__scrim" onClick={closeDrawer} />
      <aside className="lx-drawer__panel" role="dialog" aria-modal="true" aria-label="Shopping bag">
        <header className="lx-drawer__head">
          <h2>Your bag <span>({count})</span></h2>
          <button type="button" className="lx-icon-btn" onClick={closeDrawer} aria-label="Close bag"><Icon name="close" /></button>
        </header>
        {lines.length === 0 ? (
          <EmptyState title="Your bag is empty" text="Add a few essentials and they’ll appear here." onAction={closeDrawer} />
        ) : (
          <>
            <FreeShipBar t={t} />
            <ul className="lx-lines lx-drawer__lines">{lines.map((l) => <CartLine key={l.key} line={l} compact />)}</ul>
            <footer className="lx-drawer__foot">
              <div className="lx-drawer__sub"><span>Subtotal</span><strong>{format(t.subtotal)}</strong></div>
              <p className="lx-note">Shipping and taxes are calculated at checkout.</p>
              <button type="button" className="lx-btn lx-btn--block" onClick={() => { closeDrawer(); navigate("/checkout"); }}>Checkout</button>
              <button type="button" className="lx-btn lx-btn--ghost lx-btn--block" onClick={() => { closeDrawer(); navigate("/cart"); }}>View bag</button>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}

export function Cart() {
  const { lines, count } = useShop();
  const t = useTotals(lines);
  if (!lines.length) {
    return <section className="lx-page"><EmptyState title="Your bag is empty" text="Everyday essentials, thoughtfully chosen, are waiting in the shop." /></section>;
  }
  return (
    <section className="lx-page lx-cart">
      <header className="lx-page__head"><h1>Your bag</h1><p className="lx-muted">{count} {count === 1 ? "item" : "items"}</p></header>
      <div className="lx-split">
        <div>
          <FreeShipBar t={t} />
          <ul className="lx-lines">{lines.map((l) => <CartLine key={l.key} line={l} />)}</ul>
        </div>
        <aside className="lx-panel">
          <h2>Order summary</h2>
          <SummaryRows t={t} />
          <button type="button" className="lx-btn lx-btn--block" onClick={() => navigate("/checkout")}>Proceed to checkout</button>
          <button type="button" className="lx-btn lx-btn--ghost lx-btn--block" onClick={() => navigate("/shop")}>Continue shopping</button>
          <p className="lx-note"><Icon name="lock" size={14} /> Secure payment. Shipping estimated for your selected country.</p>
        </aside>
      </div>
    </section>
  );
}

/* ==========================================================================
   CHECKOUT
   ========================================================================== */
function Field({ label, name, value, onChange, error, type = "text", autoComplete, as, children, full, inputMode }) {
  const id = `lx-f-${name}`;
  return (
    <div className={`lx-field ${full ? "lx-field--full" : ""} ${error ? "has-error" : ""}`}>
      <label htmlFor={id}>{label}</label>
      {as === "select"
        ? <select id={id} name={name} value={value} onChange={onChange} autoComplete={autoComplete}>{children}</select>
        : <input id={id} name={name} type={type} value={value} onChange={onChange} autoComplete={autoComplete} inputMode={inputMode}
            aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined} />}
      {error && <em id={`${id}-e`}>{error}</em>}
    </div>
  );
}

const validate = (f) => {
  const e = {};
  if (f.name.trim().length < 2) e.name = "Enter your full name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "Enter a valid email address.";
  if (f.phone.replace(/\D/g, "").length < 7) e.phone = "Enter a phone number including country code.";
  if (!f.state.trim()) e.state = "Enter your state, province or region.";
  if (!f.city.trim()) e.city = "Enter your city.";
  if (f.address.trim().length < 5) e.address = "Enter your full street address.";
  if (!f.postal.trim()) e.postal = "Enter your postal code.";
  return e;
};

export function Checkout() {
  const { lines, clear } = useShop();
  const { country, currency, format, convert } = useCurrency();
  const [form, setForm] = useState(() => ({
    name: "", email: "", phone: "", state: "", city: "", address: "", postal: "",
    ...store.get(K.draft, {}),
    country,
  }));
  const [method, setMethod] = useState("standard");
  const [errors, setErrors] = useState({});
  const [pay, setPay] = useState({ status: API ? "loading" : "unconfigured" });
  const [payMethod, setPayMethod] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const t = useTotals(lines, form.country, method);

  useEffect(() => { store.set(K.draft, form); }, [form]);

  // Changing country in the floating selector also updates the delivery destination.
  useEffect(() => { setForm((f) => (f.country === country ? f : { ...f, country })); }, [country]);

  
const loadPayments = useCallback(async () => {
    if (!API) {
        setPay({
            status: "error",
            error: "Payment server is not configured."
        });
        return;
    }

    setPay({ status: "loading" });
    setPayMethod("");

    const query = new URLSearchParams({
        country: String(form.country || country || "IN").toUpperCase(),
        currency: String(currency || "INR").toUpperCase()
    });

    const MAX_ATTEMPTS = 3;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
            const config = await api(
                `/api/payments/config?${query.toString()}`
            );

            if (!config || !Array.isArray(config.methods)) {
                throw new Error("Invalid payment server response.");
            }

            if (config.methods.length === 0) {
                throw new Error("No payment methods are available.");
            }

           setPay({
    status: "ready",
    config: config
});
            setPayMethod(config.methods[0].id);
            return;

        } catch (error) {
            console.error(
                `Payment configuration attempt ${attempt} failed:`,
                error
            );

            if (attempt < MAX_ATTEMPTS) {
                await new Promise(resolve =>
                    setTimeout(resolve, 1000 * attempt)
                );
            } else {
                setPay({
                    status: "error",
                    error: "Unable to connect to the payment server. Please try again."
                });
            }
        }
    }
}, [form.country, currency, country]);

useEffect(() => {
    loadPayments();
}, [loadPayments]);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length) {
      setTimeout(() => document.querySelector(".lx-field.has-error input, .lx-field.has-error select")?.focus(), 0);
      return;
    }
    if (pay.status !== "ready" || !payMethod) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const base = `${window.location.origin}${window.location.pathname}`;
      const res = await api("/api/checkout/session", {
        method: "POST",
        body: JSON.stringify({
          items: lines.map((l) => ({ id: l.id, variant: l.variant, qty: l.qty })),
          customer: form, shippingMethod: method, paymentMethod: payMethod, displayCurrency: currency,
          successUrl: `${base}#/order/{ORDER_ID}`, cancelUrl: `${base}#/checkout`,
        }),
      });
      // Bank Transfer orders are created directly by the backend.
      if (res.paymentMethod === "BANK_TRANSFER" && res.orderId) {
        clear();
        store.del(K.draft);
        navigate(`/order/${encodeURIComponent(res.orderId)}`);
        return;
      }

      // PayPal returns its hosted approval URL.
      if (res.paymentMethod === "PAYPAL" && res.url) {
        window.location.assign(res.url);
        return;
      }

      throw new Error(res.message || "The payment page could not be opened. Please try again.");
    } catch (err) {
      setSubmitError(err.message);
      setSubmitting(false);
    }
  };

  if (!lines.length) {
    return <section className="lx-page"><EmptyState title="Nothing to check out yet" text="Your bag is empty. Add products to continue." /></section>;
  }

  const zone = getZone(form.country);
  const charge = pay.config?.chargeCurrency;

  return (
    <section className="lx-page lx-checkout">
      <header className="lx-page__head"><h1>Checkout</h1></header>
      <form className="lx-split" onSubmit={submit} noValidate>
        <div className="lx-checkout__form">
          <fieldset className="lx-fs">
            <legend>Contact</legend>
            <div className="lx-fields">
              <Field label="Full name" name="name" value={form.name} onChange={onChange} error={errors.name} autoComplete="name" full />
              <Field label="Email" name="email" type="email" value={form.email} onChange={onChange} error={errors.email} autoComplete="email" />
              <Field label="Phone number" name="phone" type="tel" value={form.phone} onChange={onChange} error={errors.phone} autoComplete="tel" inputMode="tel" />
            </div>
          </fieldset>

          <fieldset className="lx-fs">
            <legend>Delivery address</legend>
            <div className="lx-fields">
              <Field label="Country" name="country" as="select" value={form.country} onChange={onChange} autoComplete="country" full>
                {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </Field>
              <Field label="Complete address" name="address" value={form.address} onChange={onChange} error={errors.address} autoComplete="street-address" full />
              <Field label="City" name="city" value={form.city} onChange={onChange} error={errors.city} autoComplete="address-level2" />
              <Field label="State / province" name="state" value={form.state} onChange={onChange} error={errors.state} autoComplete="address-level1" />
              <Field label="Postal code" name="postal" value={form.postal} onChange={onChange} error={errors.postal} autoComplete="postal-code" />
            </div>
          </fieldset>

          <fieldset className="lx-fs">
            <legend>Shipping to {zone.label}</legend>
            <div className="lx-options">
              {zone.methods.map((m) => {
                const free = m.id === "standard" && t.qualifies;
                return (
                  <label key={m.id} className={`lx-option ${method === m.id ? "is-active" : ""}`}>
                    <input type="radio" name="ship" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} />
                    <span className="lx-option__main"><strong>{m.name}</strong><small>Estimated delivery {etaRange(m.days)}</small></span>
                    <span className="lx-option__price">{free ? "Free" : format(convert(m.price))}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="lx-fs">
            <legend>Payment</legend>
            {pay.status === "unconfigured" && (
              <div className="lx-notice">Online payment isn’t connected yet. Set <code>VITE_API_URL</code> to your LUXOVIA backend with a payment gateway to accept orders.</div>
            )}
            {pay.status === "loading" && <p className="lx-muted">Checking payment methods available in your country…</p>}
            {pay.status === "error" && (
              <div className="lx-notice lx-notice--error">
                Payment methods couldn’t be loaded: {pay.error}{" "}
                <button type="button" className="lx-link" onClick={loadPayments}>Try again</button>
              </div>
            )}
            {pay.status === "ready" && (
              pay.config.methods?.length ? (
                <>
                  <div className="lx-options">
                    {pay.config.methods.map((m) => (
                      <label key={m.id} className={`lx-option ${payMethod === m.id ? "is-active" : ""}`}>
                        <input type="radio" name="pay" value={m.id} checked={payMethod === m.id} onChange={() => setPayMethod(m.id)} />
                        <span className="lx-option__main"><strong>{m.label}</strong>{m.note && <small>{m.note}</small>}</span>
                      </label>
                    ))}
                  </div>
                  {payMethod === "BANK_TRANSFER" && pay.config.bankDetails && (
                    <div className="lx-bank-transfer" style={{ marginTop: 20, padding: 20, border: "1px solid #d8d0bd", borderRadius: 12, background: "#faf9f6" }}>
                      <h3 style={{ margin: "0 0 8px", color: "#25231e" }}>Direct Bank Transfer</h3>
                      <p style={{ color: "#777", fontSize: 13, lineHeight: 1.6 }}>Transfer the order amount in INR to the bank account below, even if your delivery country is outside India. Your order will remain pending until we verify that the payment has arrived.</p>
                      <div style={{ borderTop: "1px solid #e5e0d5", marginTop: 14 }}>
                        {[["Account Holder", pay.config.bankDetails.accountHolder], ["Bank Name", pay.config.bankDetails.bankName], ["Account Number", pay.config.bankDetails.accountNumber], ["IFSC Code", pay.config.bankDetails.ifsc], ["Branch", pay.config.bankDetails.branch]].map(([label, value]) => (
                          <div key={label} style={{ display: "flex", justifyContent: "space-between", gap: 14, padding: "12px 0", borderBottom: "1px solid #e5e0d5" }}>
                            <span style={{ color: "#777", fontSize: 13 }}>{label}</span>
                            <strong style={{ color: "#25231e", fontSize: 13, textAlign: "right", overflowWrap: "anywhere" }}>{value}</strong>
                          </div>
                        ))}
                      </div>
                      <p style={{ margin: "14px 0 0", padding: 12, background: "#f0eadc", borderRadius: 8, color: "#665536", fontSize: 12 }}>After placing your order, complete the transfer. We will confirm your payment after checking our bank account.</p>
                    </div>
                  )}
                  {payMethod === "PAYPAL" && (
                    <p className="lx-note"><Icon name="lock" size={14} /> You’ll complete payment on PayPal’s secure page. We never see your card details.</p>
                  )}
                  {payMethod === "BANK_TRANSFER" && <p className="lx-note">Your bank transfer will be manually verified before payment is confirmed.</p>}
                </>
              ) : <div className="lx-notice">Online payment isn’t available for {COUNTRIES.find((c) => c.code === form.country)?.name} yet. Please choose another delivery country or contact us.</div>
            )}
          </fieldset>
        </div>

        <aside className="lx-panel lx-checkout__summary">
          <h2>Order summary</h2>
          <ul className="lx-mini">
            {lines.map((l) => (
              <li key={l.key}>
                <span className="lx-mini__thumb"><ProductImage src={l.product.image} alt="" name={l.product.name} /><b>{l.qty}</b></span>
                <span className="lx-mini__name">{l.product.name}<small>{l.variant}</small></span>
                <span>{format(convert(l.product.price) * l.qty)}</span>
              </li>
            ))}
          </ul>
          <SummaryRows t={t} />
          {submitError && <div className="lx-notice lx-notice--error" role="alert">{submitError}</div>}
          <button type="submit" className="lx-btn lx-btn--block" disabled={pay.status !== "ready" || !payMethod || submitting}>
            {submitting ? "Opening secure payment…" : `Continue to payment, ${format(t.total)}`}
          </button>
          <a className="lx-link lx-center" href="#/cart">Return to bag</a>
        </aside>
      </form>
    </section>
  );
}

/* ==========================================================================
   ORDER CONFIRMATION  (data comes from the backend, verified by webhook)
   ========================================================================== */
function OrderConfirmation({ id }) {
  const { clear, products } = useShop();
  const [state, setState] = useState({ status: "loading" });
  const load = useCallback(() => {
    if (!API) { setState({ status: "error", error: "The order service isn’t connected yet." }); return; }
    setState({ status: "loading" });
    api(`/api/orders/${encodeURIComponent(id)}`)
      .then((response) => {
        // The backend responds with { success, order }. Normalize its schema
        // to the fields used by this page while supporting older responses.
        const raw = response?.order || response;
        const customer = raw.customer || raw.shippingAddress || {};
        const normalized = {
          ...raw,
          number: raw.orderNumber || raw.number || raw._id,
          shippingAddress: customer,
          items: (raw.items || []).map((item) => {
            const qty = Number(item.qty ?? item.quantity ?? 1);
            const price = Number(item.price ?? 0);
            return {
              ...item,
              id: String(item.id || item.productId || item._id || ""),
              qty,
              total: Number(item.total ?? price * qty),
              image: item.image || "",
            };
          }),
        };
        setState({ status: "ok", order: normalized });
        // Bank Transfer orders are placed even while payment is pending.
        if (normalized.paymentStatus === "paid" || normalized.paymentMethod === "BANK_TRANSFER") {
          clear();
          store.del(K.draft);
        }
      })
      .catch((e) => setState({ status: "error", error: e.message }));
  }, [id, clear]);
  useEffect(() => { load(); }, [load]);

  if (state.status === "loading") return <section className="lx-page lx-narrow"><p className="lx-muted">Confirming your order…</p></section>;
  if (state.status === "error") {
    return (
      <section className="lx-page lx-narrow">
        <h1>We couldn’t load this order</h1>
        <p className="lx-muted">{state.error} If you were charged, your confirmation email has the details.</p>
        <button type="button" className="lx-btn" onClick={load}>Try again</button>
      </section>
    );
  }
  const o = state.order;
  const cur = o.currency;
  const paid = o.paymentStatus === "paid";
  const bankTransfer = o.paymentMethod === "BANK_TRANSFER";
  const a = o.shippingAddress || {};
  return (
    <section className="lx-page lx-order">
      <header className="lx-order__head">
        <span className={`lx-order__mark ${(paid || bankTransfer) ? "" : "is-pending"}`}><Icon name={(paid || bankTransfer) ? "check" : "lock"} size={26} /></span>
        <h1>{bankTransfer ? "Your order has been placed" : paid ? "Thank you for your order" : "Your payment is being confirmed"}</h1>
        <p className="lx-muted">Order {o.number}{a.email ? `. Order details: ${a.email}.` : ""}</p>
      </header>
      <div className="lx-split">
        <div className="lx-order__blocks">
          <div className="lx-panel">
            <h2>Items</h2>
            <ul className="lx-mini">
              {(o.items || []).map((it) => {
                const p = products.find((item) => item.id === String(it.id));
                return (
                  <li key={`${it.id}-${it.variant}`}>
                    <span className="lx-mini__thumb"><ProductImage src={it.image ? absoluteImageUrl(it.image) : p?.image} alt="" name={it.name} /><b>{it.qty}</b></span>
                    <span className="lx-mini__name">{it.name}<small>{it.variant}</small></span>
                    <span>{formatIn(it.total, cur)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="lx-order__grid">
            <div className="lx-panel">
              <h2>Payment</h2>
              <p>{bankTransfer ? "Direct Bank Transfer — payment verification pending" : paid ? "Paid" : o.paymentStatus === "failed" ? "Payment failed" : "Pending"}{o.paymentMethod && !bankTransfer ? `, ${o.paymentMethod}` : ""}</p>
            </div>
            <div className="lx-panel">
              <h2>Delivery</h2>
              <address>{a.name}<br />{a.address}<br />{a.city}{a.state ? `, ${a.state}` : ""} {a.postal}<br />{COUNTRIES.find((c) => c.code === a.country)?.name || a.country}</address>
              {o.estimatedDelivery && <p className="lx-muted">Estimated delivery {new Date(o.estimatedDelivery.from).toLocaleDateString()} – {new Date(o.estimatedDelivery.to).toLocaleDateString()}</p>}
            </div>
          </div>
        </div>
        <aside className="lx-panel">
          <h2>Order summary</h2>
          <dl className="lx-sum">
            <div><dt>Subtotal</dt><dd>{formatIn(o.subtotal, cur)}</dd></div>
            {o.discount > 0 && <div className="lx-sum__save"><dt>Discount</dt><dd>−{formatIn(o.discount, cur)}</dd></div>}
            <div><dt>Shipping</dt><dd>{o.shipping ? formatIn(o.shipping, cur) : "Free"}</dd></div>
            <div><dt>Taxes & duties</dt><dd>{formatIn(o.tax || 0, cur)}</dd></div>
            <div className="lx-sum__total"><dt>Total paid</dt><dd>{formatIn(o.total, cur)}</dd></div>
          </dl>
          <button type="button" className="lx-btn lx-btn--block" onClick={() => navigate("/shop")}>Continue shopping</button>
        </aside>
      </div>
    </section>
  );
}

/* ==========================================================================
   ACCOUNT
   ========================================================================== */
function Account() {
  const { user, login, register, logout, wishlist, count } = useShop();
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (user) {
    return (
      <section className="lx-page lx-narrow">
        <h1>Hello, {user.name || user.email}</h1>
        <p className="lx-muted">Your wishlist and bag are saved to your account and sync across devices.</p>
        <div className="lx-row">
          <a className="lx-btn" href="#/wishlist">Wishlist ({wishlist.length})</a>
          <a className="lx-btn lx-btn--ghost" href="#/cart">Bag ({count})</a>
          <button type="button" className="lx-link" onClick={logout}>Sign out</button>
        </div>
      </section>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      if (mode === "login") await login(f.email, f.password);
      else await register(f.name, f.email, f.password);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const on = (e) => setF((x) => ({ ...x, [e.target.name]: e.target.value }));

  return (
    <section className="lx-page lx-narrow">
      <h1>{mode === "login" ? "Sign in" : "Create account"}</h1>
      <p className="lx-muted">As a guest, your wishlist and bag are saved on this device. Sign in to keep them everywhere.</p>
      <form className="lx-fields lx-account" onSubmit={submit}>
        {mode === "register" && <Field label="Full name" name="name" value={f.name} onChange={on} autoComplete="name" full />}
        <Field label="Email" name="email" type="email" value={f.email} onChange={on} autoComplete="email" full />
        <Field label="Password" name="password" type="password" value={f.password} onChange={on} autoComplete={mode === "login" ? "current-password" : "new-password"} full />
        {error && <div className="lx-notice lx-notice--error lx-field--full" role="alert">{error}</div>}
        <button type="submit" className="lx-btn lx-btn--block lx-field--full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
        <button type="button" className="lx-link lx-field--full" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(null); }}>
          {mode === "login" ? "New to LUXOVIA? Create an account" : "Already have an account? Sign in"}
        </button>
      </form>
    </section>
  );
}

function NotFound() {
  return (
    <section className="lx-page lx-narrow">
      <h1>This product isn’t available</h1>
      <p className="lx-muted">It may have moved or sold through. Browse the full collection instead.</p>
      <a className="lx-btn" href="#/shop">Back to shop</a>
    </section>
  );
}

function ShopFooter() {
  const { fx, country, currency } = useCurrency();
  const c = COUNTRIES.find((x) => x.code === country);
  return (
    <footer className="lx-foot">
      <div className="lx-foot__inner">
        <a className="lx-logo lx-logo--sm" href="#/">LUXOVIA</a>
        <p className="lx-muted">Prices are converted from {BASE_CURRENCY} using live exchange rates{fx.updatedAt ? ` (updated ${new Date(fx.updatedAt).toLocaleString()})` : ""}. Your charge currency is confirmed at payment.</p>
        <p className="lx-foot__cur"><Flag code={country} /> {c?.name}, {currency} <ChangeCurrency /></p>
      </div>
    </footer>
  );
}

/* ==========================================================================
   SHOP ROUTER — default export
   ========================================================================== */
export default function LuxoviaShop({ withNav = true }) {
  const route = useRoute();
  const [root, param] = route.parts;
  let view = null;
  switch (root) {
    case "shop": view = <ShopListing route={route} />; break;
    case "product": view = <ProductDetails slug={param} />; break;
    case "wishlist": view = <Wishlist />; break;
    case "cart": view = <Cart />; break;
    case "checkout": view = <Checkout />; break;
    case "order": view = <OrderConfirmation id={param} />; break;
    case "account": view = <Account />; break;
    default: return null; // home route → your existing hero page renders
  }
  return (
    <div className="lx-root">
      {withNav && <ShopNav />}
      <CountryDetection />
      <div className="lx-floatcur-anchor" data-lx-float-anchor="" aria-hidden="true" />
      <main key={route.path} className="lx-view">{view}</main>
      <ShopFooter />
    </div>
  );
}
