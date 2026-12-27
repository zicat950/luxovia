import { useEffect, useState } from "react";

import Navbar from "./Navbar.jsx";
import Hero from "./Hero.jsx";
import About from "./About.jsx";
import Contact from "./Contact.jsx";

import LuxoviaShop, {
  LuxoviaProvider,
  useProducts,
  useRoute,
  isShopRoute,
  ProductGrid,
} from "./Product.jsx";


import OffersPage, { OfferPromo } from "./Offer.jsx";
import Admin from "./Admin.jsx";

import "./App.css";
import { CATEGORIES } from "./Product.js";
function HomeShop() {
  const [category, setCategory] = useState("all");
  const { products, productsLoading, productsError, refreshProducts } = useProducts();

  const list = category === "all"
    ? products
    : products.filter((product) => product.category === category);

  return (
    <section className="lx-root" id="collection" data-lx-shop-section="">
      <div className="lx-page lx-shop">
        <header className="lx-shop__head">
          <h1>Discover Everyday Essentials</h1>
          <p>Thoughtfully selected products for your everyday lifestyle.</p>
        </header>

        <div className="lx-toolbar">
          <nav className="lx-cats" aria-label="Product categories">
            {CATEGORIES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={category === item.id ? "is-active" : ""}
                aria-pressed={category === item.id}
                onClick={() => setCategory(item.id)}
              >
                {item.name}
              </button>
            ))}
          </nav>
        </div>

        <div className="lx-results">
          {productsLoading ? "Loading products..." : `${list.length} ${list.length === 1 ? "product" : "products"}`}
        </div>

        {productsError && <p role="status">{productsError}</p>}
        {productsLoading ? <p>Loading the latest collection...</p> : <ProductGrid products={list} />}
        {productsError && <button type="button" onClick={refreshProducts}>Retry</button>}
      </div>
    </section>
  );
}

function AppContent() {
  const route = useRoute();
  const onAdminPage = route.parts[0] === "admin";
  const onShopPage = isShopRoute(route);
  const onOffersPage = route.parts[0] === "offers";

  useEffect(() => {
    if (onAdminPage || onShopPage || onOffersPage) return undefined;

    const scrollToHash = () => {
      const id = window.location.hash
        .replace(/^#\/?/, "")
        .split("?")[0];
      if (id) document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    };

    scrollToHash();
    window.addEventListener("hashchange", scrollToHash);
    return () => window.removeEventListener("hashchange", scrollToHash);
  }, [onAdminPage, onShopPage, onOffersPage]);

  return (
    <div className="app">
      {!onAdminPage && <Navbar />}
      <main>
        {onAdminPage ? (
          <Admin />
        ) : onShopPage ? (
          <LuxoviaShop withNav={false} />
        ) : onOffersPage ? (
          <OffersPage />
        ) : (
          <>
            <Hero />
            <HomeShop />
            <OfferPromo />
            <div id="about"><About /></div>
            <div id="contact"><Contact /></div>
          </>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <LuxoviaProvider>
      <AppContent />
    </LuxoviaProvider>
  );
}
