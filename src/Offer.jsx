import { useMemo } from "react";
import { ProductGrid, useProducts } from "./Product.jsx";
import "./Offer.css";

function isOfferAvailable(product, now) {
  if (product.isOffer !== true || Number(product.stock) <= 0) return false;

  const start = product.offerStartAt ? new Date(product.offerStartAt).getTime() : null;
  const end = product.offerEndAt ? new Date(product.offerEndAt).getTime() : null;

  if (start !== null && Number.isFinite(start) && now < start) return false;
  if (end !== null && Number.isFinite(end) && now > end) return false;
  return true;
}

export default function OffersPage() {
  const { products, productsLoading, productsError, refreshProducts } = useProducts();

  const offerProducts = useMemo(() => {
    const now = Date.now();
    return products.filter((product) => isOfferAvailable(product, now));
  }, [products]);

  return (
    <div className="lx-root lxo-page">
      <section className="lxo-hero">
        <div className="lxo-hero__eyebrow"><span /> LUXOVIA PRIVATE SALE <span /></div>
        <p className="lxo-kicker">A little something, for a limited time</p>
        <h1>Today's Exclusive<br /><em>Offers</em></h1>
        <p className="lxo-copy">
          Discover selected everyday favourites at exceptional prices.
          Explore the latest offers curated by LUXOVIA.
        </p>
        <p className="lxo-count-label">LIMITED-TIME DEALS</p>
        <a className="lxo-cta" href="#lxo-deals">Explore the offers <span>↓</span></a>
        <div className="lxo-hero__seal">EX<br /><small>CLUSIVE</small></div>
      </section>

      <section className="lxo-deals lx-page" id="lxo-deals">
        <header className="lxo-section-head">
          <div>
            <p className="lxo-overline">THE LIMITED EDITION</p>
            <h2>Exclusive savings</h2>
            <p>Handpicked pieces. Special prices. Available for a limited time.</p>
          </div>
          <span className="lxo-deal-count">{offerProducts.length} OFFERS</span>
        </header>

        {productsLoading ? (
          <div className="lxo-empty">
            <h3>Loading exclusive offers...</h3>
            <p>Please wait while we fetch the latest offers.</p>
          </div>
        ) : productsError && offerProducts.length === 0 ? (
          <div className="lxo-empty">
            <h3>Offers are temporarily unavailable</h3>
            <p>We couldn't load the latest offers. Please try again.</p>
            <button type="button" className="lxo-cta" onClick={refreshProducts}>Try again</button>
          </div>
        ) : offerProducts.length ? (
          <ProductGrid products={offerProducts} />
        ) : (
          <div className="lxo-empty">
            <h3>New offers are being prepared</h3>
            <p>Please check back soon for the latest LUXOVIA offers.</p>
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


// Compact homepage entry point; the full OffersPage remains available at #/offers.
export function OfferPromo() {
  const { products } = useProducts();
  const count = products.filter((product) => isOfferAvailable(product, Date.now())).length;
  return (
    <section className="lxo-note" aria-label="Today's exclusive offers">
      <span>✦</span>
      <p>{count ? `${count} exclusive ${count === 1 ? "offer" : "offers"} available today.` : "Discover our latest exclusive offers."}</p>
      <a className="lxo-cta" href="#/offers">Explore offers <span>→</span></a>
      <span>✦</span>
    </section>
  );
}
