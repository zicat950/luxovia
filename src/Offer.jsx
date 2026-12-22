import { useEffect, useMemo, useState } from "react";
import { PRODUCTS } from "./product.js";
import { ProductGrid } from "./Product.jsx";
import "./Offer.css";

const TIMER_KEY = "luxovia_exclusive_offer_expiry";
const OFFER_DURATION = 24 * 60 * 60 * 1000;

function getExpiry() {
  try {
    const saved = Number(localStorage.getItem(TIMER_KEY));
    if (saved && Number.isFinite(saved)) return saved;
    const expiry = Date.now() + OFFER_DURATION;
    localStorage.setItem(TIMER_KEY, String(expiry));
    return expiry;
  } catch {
    return Date.now() + OFFER_DURATION;
  }
}

function Countdown({ expiry, onExpire }) {
  const [remaining, setRemaining] = useState(() => Math.max(0, expiry - Date.now()));

  useEffect(() => {
    const tick = () => {
      const next = Math.max(0, expiry - Date.now());
      setRemaining(next);
      if (next <= 0) onExpire();
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [expiry, onExpire]);

  const totalSeconds = Math.floor(remaining / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return (
    <div className="lxo-countdown" aria-label={`${hours} hours ${minutes} minutes ${seconds} seconds remaining`}>
      <div><strong>{String(hours).padStart(2, "0")}</strong><span>Hours</span></div>
      <b>:</b>
      <div><strong>{String(minutes).padStart(2, "0")}</strong><span>Minutes</span></div>
      <b>:</b>
      <div><strong>{String(seconds).padStart(2, "0")}</strong><span>Seconds</span></div>
    </div>
  );
}

export default function OffersPage() {
  const [expiry] = useState(getExpiry);
  const [expired, setExpired] = useState(() => Date.now() >= expiry);
  const onExpire = () => setExpired(true);

  // This Product.jsx uses the local PRODUCTS catalogue, not a useProducts hook.
  // compareAt is the original price and price is the current offer price.
  const offerProducts = useMemo(
    () => PRODUCTS.filter((product) =>
      Number(product.compareAt) > Number(product.price) && Number(product.stock) > 0
    ),
    []
  );

  return (
    <div className="lx-root lxo-page">
      <section className="lxo-hero">
        <div className="lxo-hero__eyebrow"><span /> LUXOVIA PRIVATE SALE <span /></div>
        <p className="lxo-kicker">A little something, for a limited time</p>
        <h1>Today's Exclusive<br /><em>Offers</em></h1>
        <p className="lxo-copy">
          Discover selected everyday favourites at exceptional prices.
          Once this offer window closes, these savings are gone.
        </p>
        {!expired ? (
          <>
            <p className="lxo-count-label">THIS OFFER ENDS IN</p>
            <Countdown expiry={expiry} onExpire={onExpire} />
          </>
        ) : (
          <div className="lxo-expired">This 24-hour offer window has ended.</div>
        )}
        <a className="lxo-cta" href="#lxo-deals">Explore the offers <span>↓</span></a>
        <div className="lxo-hero__seal">24<br /><small>HOURS</small></div>
      </section>

      <section className="lxo-deals lx-page" id="lxo-deals">
        <header className="lxo-section-head">
          <div>
            <p className="lxo-overline">THE LIMITED EDITION</p>
            <h2>Exclusive savings</h2>
            <p>Handpicked pieces. Special prices. Available while the timer lasts.</p>
          </div>
          <span className="lxo-deal-count">{offerProducts.length} OFFERS</span>
        </header>

        {expired ? (
          <div className="lxo-empty">
            <h3>The offer has ended</h3>
            <p>Thank you for visiting LUXOVIA. Check back for our next exclusive event.</p>
          </div>
        ) : offerProducts.length ? (
          <ProductGrid products={offerProducts} />
        ) : (
          <div className="lxo-empty">
            <h3>New offers are being prepared</h3>
            <p>Add an original price (compareAt) higher than the selling price to a product in product.js to show it here.</p>
          </div>
        )}
      </section>

      <section className="lxo-note">
        <span>✦</span>
        <p>Curated with care. Offered for a limited time.</p>
        <span>✦</span>
      </section>
    </div>
  );
}
