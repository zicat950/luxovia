import { useState, useEffect } from "react";
import Navbar from "./Navbar.jsx";
import Hero from "./Hero.jsx";
import About from "./About.jsx";
import Contact from "./Contact.jsx";
import LuxoviaShop, { LuxoviaProvider, useRoute, isShopRoute, ProductGrid } from "./Product.jsx";
import { PRODUCTS, CATEGORIES } from "./product.js";
import "./App.css";

/* Product listing shown under the hero on the homepage */
function HomeShop() {
  const [category, setCategory] = useState("all");
  const list = category === "all" ? PRODUCTS : PRODUCTS.filter((p) => p.category === category);

  return (
    <div className="lx-root" id="collection" data-lx-shop-section="">
      {/* a div, not a section, so other pages' `section` styles can't affect it */}
      <div className="lx-page lx-shop">
        <header className="lx-shop__head">
          <h1>Discover Everyday Essentials</h1>
          <p>Thoughtfully selected products for your everyday lifestyle.</p>
        </header>

        <div className="lx-toolbar">
          <nav className="lx-cats" aria-label="Product categories">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={category === c.id ? "is-active" : ""}
                aria-pressed={category === c.id}
                onClick={() => setCategory(c.id)}
              >
                {c.name}
              </button>
            ))}
          </nav>
        </div>

        <p className="lx-results">{list.length} products</p>
        <ProductGrid key={category} products={list} />
      </div>
    </div>
  );
}

function AppContent() {
  const route = useRoute();
  const onShopPage = isShopRoute(route);

  /* Scroll to #about or #contact, even when coming from a shop page */
  useEffect(() => {
    if (onShopPage) return;

    const scrollToHash = () => {
      const id = window.location.hash.slice(1);
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    };

    scrollToHash();
    window.addEventListener("hashchange", scrollToHash);
    return () => window.removeEventListener("hashchange", scrollToHash);
  }, [onShopPage]);

  return (
    <div className="app">
      <Navbar />
      <main>
        {onShopPage ? (
          <LuxoviaShop withNav={false} />
        ) : (
          <>
            <Hero />
            <HomeShop />

            <div id="about">
              <About />
            </div>

            <div id="contact">
              <Contact />
            </div>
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