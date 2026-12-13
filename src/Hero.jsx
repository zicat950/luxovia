import { useEffect, useRef } from "react";
import "./Hero.css";

// ONE image for the whole hero product showcase (your existing combined image)
import heroProducts from "./assets/main.png";

// Separate category images — src/assets/categories/
import catToys from "./assets/categories/cat-toy.png";
import petBowls from "./assets/categories/bowl.png";
import groomingGloves from "./assets/categories/gloves.png";
import lipBalms from "./assets/categories/lip.png";
import spectacles from "./assets/categories/spec.png";
import watches from "./assets/categories/watch.png";
import makeupSponges from "./assets/categories/spong.png";
import snowBrush from "./assets/categories/snow.png";

const Svg = ({ children, sw = 1.4 }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

const trust = [
  { line1: "Free Shipping", line2: "on Orders $50+",
    icon: <Svg><path d="M2.5 6.5h11v10h-11z" /><path d="M13.5 9.5h4l3.5 3.5v3.5h-7.5" /><circle cx="6.5" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></Svg> },
  { line1: "Trusted", line2: "Quality",
    icon: <Svg><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z" /><path d="m9 12 2 2 4-4" /></Svg> },
  { line1: "Easy", line2: "Returns",
    icon: <Svg><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v4h4" /></Svg> },
];

const categories = [
  { name: "Cat Toys", img: catToys,
    icon: <Svg><circle cx="12" cy="15" r="3.5" /><circle cx="6.5" cy="10" r="1.8" /><circle cx="17.5" cy="10" r="1.8" /><circle cx="9.5" cy="6" r="1.8" /><circle cx="14.5" cy="6" r="1.8" /></Svg> },
  { name: "Pet Bowls", img: petBowls,
    icon: <Svg><path d="M4 9h16l-2 9H6L4 9Z" /><path d="M10 13.5a2 2 0 0 0 4 0" /></Svg> },
  { name: "Grooming Gloves", img: groomingGloves,
    icon: <Svg><path d="M8 21v-5l-3-4 1.5-1 2.5 2.5V5a1 1 0 0 1 2 0v6V4a1 1 0 0 1 2 0v7V5a1 1 0 0 1 2 0v6V7a1 1 0 0 1 2 0v8c0 2-1 4-2 6" /></Svg> },
  { name: "Lip Balms", img: lipBalms,
    icon: <Svg><path d="M3 12c3-4 6-5 9-3 3-2 6-1 9 3-3 4-6 5-9 5s-6-1-9-5Z" /><path d="M3 12h18" /></Svg> },
  { name: "Spectacles", img: spectacles,
    icon: <Svg><path d="M3 9h7v3a3.5 3.5 0 0 1-7 0V9ZM14 9h7v3a3.5 3.5 0 0 1-7 0V9Z" /><path d="M10 10h4" /></Svg> },
  { name: "Watches", img: watches,
    icon: <Svg><circle cx="12" cy="12" r="5" /><path d="M9 7.5 10 3h4l1 4.5M9 16.5 10 21h4l1-4.5M12 10v2l1.5 1" /></Svg> },
  { name: "Makeup Sponges", img: makeupSponges,
    icon: <Svg><path d="M12 3c3 4 6 8 6 12a6 6 0 0 1-12 0c0-4 3-8 6-12Z" /></Svg> },
  { name: "Snow Remover Brush", img: snowBrush,
    icon: <Svg><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7" /><path d="m9.5 3.5 2.5 2 2.5-2M9.5 20.5l2.5-2 2.5 2" /></Svg> },
];

const slug = (name) => name.toLowerCase().replace(/\s+/g, "-");

function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const els = ref.current?.querySelectorAll("[data-reveal]") ?? [];
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
      }),
      { threshold: 0.05 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return ref;
}

/* One set of category cards. The marquee renders it twice;
   the copy is hidden from screen readers and keyboard focus. */
function CategoryGroup({ hidden = false }) {
  return (
    <ul className="hx-marquee__group" aria-hidden={hidden || undefined}>
      {categories.map((c) => (
        <li key={c.name} className="hx-cat">
          <a href={`#${slug(c.name)}`} tabIndex={hidden ? -1 : undefined}>
            <div className="hx-cat__media">
              <img src={c.img} alt={hidden ? "" : c.name} draggable="false" />
            </div>
            <div className="hx-cat__label">
              <span className="hx-cat__icon">{c.icon}</span>
              <span className="hx-cat__name">{c.name}</span>
            </div>
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function Hero() {
  const pageRef = useReveal();

  return (
    <div className="hx-page" ref={pageRef}>

      <main className="hx-main">
        <section className="hx-hero" id="shop">
          <div className="hx-hero__text">
            <p className="hx-hero__eyebrow" data-reveal style={{ "--d": "0ms" }}>
              EVERYDAY ESSENTIALS <span className="hx-hero__line" />
            </p>

            <h1 className="hx-hero__title" data-reveal style={{ "--d": "120ms" }}>
              <span>All Your Essentials</span>
              <span>in One Place</span>
            </h1>

            <p className="hx-hero__desc" data-reveal style={{ "--d": "240ms" }}>
              From pet care to personal care, gadgets to home tools —<br className="hx-br" />
              discover quality products for everyday life.
            </p>

            <a href="#categories" className="hx-btn" data-reveal style={{ "--d": "360ms" }}>
              Shop Now <span className="hx-btn__arrow" aria-hidden="true">→</span>
            </a>

            <ul className="hx-trust">
              {trust.map((t, i) => (
                <li key={t.line1} data-reveal style={{ "--d": `${480 + i * 120}ms` }}>
                  {t.icon}
                  <div><span>{t.line1}</span><span>{t.line2}</span></div>
                </li>
              ))}
            </ul>
          </div>

          <div className="hx-hero__visual" data-reveal style={{ "--d": "200ms" }}>
            <img
              src={heroProducts}
              alt="Cat, pet bowl, grooming glove, watch, sunglasses, lip balm, makeup sponge and snow brush on display platforms"
              className="hx-hero__img"
            />
          </div>
        </section>

        {/* ===== Redesigned category showcase: infinite right-to-left marquee ===== */}
        <section className="hx-cats" id="categories" aria-label="Shop by category">
          <div className="hx-marquee" data-reveal style={{ "--d": "300ms" }}>
            <div className="hx-marquee__track">
              <CategoryGroup />
              <CategoryGroup hidden />
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}