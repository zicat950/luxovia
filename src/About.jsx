import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./About.css";

const VALUES = [
  { title: "Quality First", text: "Selecting products with care.", d: "M12 3l7 9-7 9-7-9z" },
  { title: "Customer Satisfaction", text: "Making your shopping experience our priority.", d: "M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" },
  { title: "Simplicity", text: "Making online shopping easy and convenient.", d: "M5 12h14M12 5v14" },
  { title: "Value", text: "Bringing you useful products at competitive prices.", d: "M12 4l2.4 5 5.6.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.6-.8z" },
];

const BENEFITS = [
  "Carefully selected products",
  "Convenient online shopping",
  "Secure checkout options",
  "Customer-focused service",
  "Growing collection of everyday essentials",
];

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);

const Eyebrow = ({ children }) => <p className="ab-eyebrow">{children}</p>;

export default function About() {
  const root = useRef(null);

  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    gsap.registerPlugin(ScrollTrigger);
    const k = window.innerWidth < 768 ? 0.5 : 1;

    const ctx = gsap.context(() => {
      const q = (s) => gsap.utils.toArray(s);

      /* Heading line reveal */
      q("[data-lines]").forEach((el) => {
        gsap.from(el.querySelectorAll(".ab-ln-in"), {
          yPercent: 110,
          duration: 1.1,
          ease: "expo.out",
          stagger: 0.1,
          delay: parseFloat(el.dataset.delay) || 0,
          scrollTrigger: { trigger: el, start: "top 92%", once: true },
        });
      });

      /* Fade-in / slide-up, grouped items stagger */
      q("[data-group]").forEach((g) => {
        gsap.from(g.querySelectorAll("[data-item]"), {
          y: 28 * k,
          opacity: 0,
          duration: 0.9,
          ease: "power3.out",
          stagger: 0.1,
          scrollTrigger: { trigger: g, start: "top 88%", once: true },
        });
      });
      q("[data-fade]").forEach((el) => {
        gsap.from(el, {
          y: 22 * k,
          opacity: 0,
          duration: 0.9,
          ease: "power3.out",
          delay: parseFloat(el.dataset.delay) || 0,
          scrollTrigger: { trigger: el, start: "top 92%", once: true },
        });
      });

      /* Drawn dividers */
      q("[data-draw]").forEach((el) => {
        gsap.from(el, {
          scaleX: 0,
          transformOrigin: "left center",
          duration: 1.2,
          ease: "expo.inOut",
          scrollTrigger: { trigger: el, start: "top 94%", once: true },
        });
      });

      /* Small parallax on background details */
      q("[data-parallax]").forEach((el) => {
        const s = (parseFloat(el.dataset.speed) || 1) * k;
        gsap.fromTo(
          el,
          { yPercent: -12 * s },
          {
            yPercent: 12 * s,
            ease: "none",
            scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: 0.6 },
          }
        );
      });
    }, root);

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh);
    return () => {
      window.removeEventListener("load", refresh);
      ctx.revert();
    };
  }, []);

  return (
    <main className="ab" ref={root}>
      {/* 1 — ABOUT */}
      <section className="ab-intro">
        <span className="ab-ring" aria-hidden="true" data-parallax data-speed="1" />
        <div className="ab-wrap ab-intro-grid">
          <div>
            <Eyebrow>About LUXOVIA</Eyebrow>
            <h1 className="ab-title" data-lines>
              <span className="ab-ln"><span className="ab-ln-in">Elevating</span></span>
              <span className="ab-ln"><span className="ab-ln-in"><em>Everyday</em> Shopping.</span></span>
            </h1>
          </div>
          <div className="ab-intro-copy" data-fade data-delay="0.2">
            <p className="ab-lead">
              Welcome to <strong>LUXOVIA</strong>, where everyday shopping meets simplicity, convenience and style.
            </p>
            <p className="ab-text">
              We bring together carefully selected quality products designed to make everyday life better.
            </p>
          </div>
        </div>
      </section>

      {/* 2 — MISSION & VISION */}
      <section className="ab-mv">
        <div className="ab-wrap ab-mv-grid" data-group>
          <article className="ab-card ab-card--dark" data-item>
            <span className="ab-card-mark" aria-hidden="true">M</span>
            <Eyebrow>Our Mission</Eyebrow>
            <p className="ab-card-text">
              To make online shopping <em>simple, accessible and enjoyable</em> by bringing practical and thoughtfully
              selected products to customers.
            </p>
          </article>
          <article className="ab-card ab-card--light" data-item>
            <span className="ab-card-mark" aria-hidden="true">V</span>
            <Eyebrow>Our Vision</Eyebrow>
            <p className="ab-card-text">
              To become a <em>trusted destination</em> for everyday essentials by delivering quality, convenience and
              value to every customer.
            </p>
          </article>
        </div>
      </section>

      {/* 3 — VALUES */}
      <section className="ab-values">
        <div className="ab-wrap">
          <header className="ab-head">
            <h2 className="ab-h2" data-lines>
              <span className="ab-ln"><span className="ab-ln-in">What We <em>Believe.</em></span></span>
            </h2>
            <span className="ab-rule" data-draw />
          </header>
          <div className="ab-values-grid" data-group>
            {VALUES.map((v) => (
              <article className="ab-value" key={v.title} data-item tabIndex={0}>
                <span className="ab-value-icon"><Icon d={v.d} /></span>
                <h3>{v.title}</h3>
                <p>{v.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4 — WHY */}
      <section className="ab-why">
        <div className="ab-wrap ab-why-grid">
          <header className="ab-why-head">
            <Eyebrow>The LUXOVIA Difference</Eyebrow>
            <h2 className="ab-h2" data-lines>
              <span className="ab-ln"><span className="ab-ln-in">Why</span></span>
              <span className="ab-ln"><span className="ab-ln-in"><em>LUXOVIA?</em></span></span>
            </h2>
          </header>
          <ul className="ab-list" data-group>
            {BENEFITS.map((b) => (
              <li className="ab-list-item" key={b} data-item>
                <span className="ab-check"><Icon d="M5 12.5l4.5 4.5L19 7.5" /></span>
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 5 — CLOSING */}
      <section className="ab-close">
        <span className="ab-close-word" aria-hidden="true" data-parallax data-speed="0.6">LUXOVIA</span>
        <div className="ab-wrap ab-close-inner">
          <h2 className="ab-title ab-title--sm" data-lines>
            <span className="ab-ln"><span className="ab-ln-in">Thank You for</span></span>
            <span className="ab-ln"><span className="ab-ln-in"><em>Choosing</em> Us.</span></span>
          </h2>
          <p className="ab-text" data-fade data-delay="0.15">
            Every order means something to us. Thank you for being part of the LUXOVIA journey.
          </p>
          <p className="ab-sign" data-fade data-delay="0.3">
            <strong>LUXOVIA</strong> <span aria-hidden="true" /> <em>Shop Smart. Live Better.</em>
          </p>
        </div>
      </section>
    </main>
  );
}