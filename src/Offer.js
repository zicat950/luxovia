/* LUXOVIA – Today's Exclusive Offers: products + 24h countdown.
   Keep next to Offer.jsx in src/. Images go in src/assets/product/ (same folder as your other product images). */
import { useEffect, useState } from "react";

/* Missing images show a placeholder, so the app never breaks. */
const found = import.meta.glob("./assets/{product,products}/*.{png,jpg,jpeg,webp}", { eager: true, import: "default" });
const placeholder = (label) =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#ffffff"/><text x="300" y="300" text-anchor="middle" font-family="Georgia" font-size="26" fill="#777">${label}</text><text x="300" y="336" text-anchor="middle" font-family="Arial" font-size="15" fill="#aaa">Replace with your image</text></svg>`
  );
const img = (file, label) => {
  const key = Object.keys(found).find((p) => p.endsWith("/" + file));
  return key ? found[key] : placeholder(label);
};

/* ---------- OFFER PRODUCTS (edit freely) ----------
   price = offer price, compareAt = original price.
   Prices are in INR (₹), the same base currency as product.js – the site converts them
   to USD, GBP, EUR, AED… automatically. */
const make = (slug, name, compareAt, price, file) => ({
  id: slug, slug, name, compareAt, price,
  image: img(file, name),
  category: "offers",
  stock: 20,
});

export const OFFER_PRODUCTS = [
  make("premium-lint-roller", "Premium Lint Roller", 1499, 999, "lint-roller.png"),
  make("luxury-storage-organizer", "Luxury Storage Organizer", 1999, 1299, "organizer.png"),
  make("premium-kitchen-set", "Premium Kitchen Set", 2499, 1799, "kitchen-set.png"),
  make("home-cleaning-kit", "Home Cleaning Kit", 1299, 899, "cleaning-kit.png"),
  make("luxury-sofa-cushion-set", "Luxury Sofa Cushion Set", 1799, 1199, "sofa-cushion.png"),
  make("premium-home-essentials", "Premium Home Essentials", 2999, 1999, "home-essentials.png"),
];

// Discount % is calculated from the base prices, so it never changes with currency.
export const discountOf = (p) => Math.round((1 - p.price / p.compareAt) * 100);

/* ---------- daily 24-hour countdown ----------
   A new offer starts every day at OFFER_START_HOUR and runs for 24 hours (until the same time next day).
   At 10:00 AM the timer jumps back to 24:00:00 and the offers renew automatically. Refresh-safe: no saved state needed.
   The cycle follows OFFER_UTC_OFFSET_MIN so every visitor sees the same timer.
   330 = India time (IST, UTC+5:30). Set it to null to use each visitor's own local time. */
export const OFFER_START_HOUR = 10;
export const OFFER_UTC_OFFSET_MIN = 330;
export const OFFER_START_LABEL = "10:00 AM" + (OFFER_UTC_OFFSET_MIN === 330 ? " IST" : "");

const DAY = 24 * 60 * 60 * 1000;
const pad = (n) => String(n).padStart(2, "0");

// milliseconds until the next daily start time (10:00 AM)
export const msUntilNextStart = (now = Date.now()) => {
  const offsetMin = OFFER_UTC_OFFSET_MIN ?? -new Date(now).getTimezoneOffset();
  const shift = offsetMin * 60000;               // move "now" into the offer timezone
  const sinceStart = (((now + shift) - OFFER_START_HOUR * 3600000) % DAY + DAY) % DAY;
  return DAY - sinceStart;                       // 24:00:00 exactly at 10:00 AM, counting down to 00:00:00
};

export function useCountdown() {
  const [left, setLeft] = useState(() => msUntilNextStart());

  useEffect(() => {
    const tick = () => setLeft(msUntilNextStart());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  const s = Math.ceil(left / 1000);
  return {
    h: pad(Math.floor(s / 3600)),
    m: pad(Math.floor((s % 3600) / 60)),
    s: pad(s % 60),
    expired: false,        // offers renew automatically at 10:00 AM
    restart: () => {},
  };
}