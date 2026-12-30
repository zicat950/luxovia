import { useEffect, useState } from "react";

import Navbar from "./Navbar.jsx";
import Hero from "./Hero.jsx";
import About from "./About.jsx";
import Contact from "./Contact.jsx";

import LuxoviaShop, {
  LuxoviaProvider,
  useProducts,
  useRoute,
  useShop,
  isShopRoute,
  navigate,
  ProductGrid,
} from "./Product.jsx";

import OffersPage, { OfferPromo } from "./Offer.jsx";
import Admin from "./Admin.jsx";

import "./App.css";
import { CATEGORIES } from "./Product.js";

function HomeShop() {
  const [category, setCategory] = useState("all");

  const {
    products,
    productsLoading,
    productsError,
    refreshProducts,
  } = useProducts();

  const list =
    category === "all"
      ? products
      : products.filter((product) => product.category === category);

  return (
    <section
      className="lx-root"
      id="collection"
      data-lx-shop-section=""
    >
      <div className="lx-page lx-shop">

        <header className="lx-shop__head">
          <h1>Discover Everyday Essentials</h1>
          <p>
            Thoughtfully selected products for your everyday lifestyle.
          </p>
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
          {productsLoading
            ? "Loading products..."
            : `${list.length} ${
                list.length === 1 ? "product" : "products"
              }`}
        </div>

        {productsError && (
          <p role="status">{productsError}</p>
        )}

        {productsLoading ? (
          <p>Loading the latest collection...</p>
        ) : (
          <ProductGrid products={list} />
        )}

        {productsError && (
          <button type="button" onClick={refreshProducts}>
            Retry
          </button>
        )}

      </div>
    </section>
  );
}

function AppContent() {
  const route = useRoute();
  const { user } = useShop();

  const onAdminPage = route.parts[0] === "admin";
  const onAccountPage = route.parts[0] === "account";
  const onShopPage = isShopRoute(route);
  const onOffersPage = route.parts[0] === "offers";

  // CUSTOMER LOGIN PROTECTION
  useEffect(() => {
    // Admin dashboard uses its own authentication.
    if (onAdminPage) return;

    // Not logged in: redirect every customer page to login.
    if (!user && !onAccountPage) {
      navigate("/account");
      return;
    }

  }, [user, onAdminPage, onAccountPage]);

  // Homepage scroll navigation.
  useEffect(() => {
    if (
      onAdminPage ||
      onAccountPage ||
      onShopPage ||
      onOffersPage ||
      !user
    ) {
      return undefined;
    }

    const scrollToHash = () => {
      const id = window.location.hash
        .replace(/^#\/?/, "")
        .split("?")[0];

      if (id) {
        document
          .getElementById(id)
          ?.scrollIntoView({ behavior: "smooth" });
      }
    };

    scrollToHash();

    window.addEventListener("hashchange", scrollToHash);

    return () => {
      window.removeEventListener("hashchange", scrollToHash);
    };
  }, [
    user,
    onAdminPage,
    onAccountPage,
    onShopPage,
    onOffersPage,
  ]);

  // Prevent the customer website from flashing before redirect.
  if (!onAdminPage && !user && !onAccountPage) {
    return null;
  }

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