import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { catToy, petBowl, groomingGlove, lipBalm, spectacles, watch, makeupSponge, snowBrush } from "./assets";
import "./CategoryShowcase.css";

gsap.registerPlugin(ScrollTrigger);

const I = {
  paw: <><circle cx="7" cy="9" r="1.8" /><circle cx="12" cy="6.5" r="1.8" /><circle cx="17" cy="9" r="1.8" /><path d="M8 17c0-3 1.8-5 4-5s4 2 4 5c0 1.5-2 2-4 1.4C10 19 8 18.5 8 17Z" /></>,
  bowl: <><path d="M4 10h16l-2 8H6l-2-8Z" /><path d="M9 10c.5-2 1.5-3 3-3s2.5 1 3 3" /></>,
  hand: <><path d="M7 12V6.5a1.3 1.3 0 0 1 2.6 0V11M9.6 11V5a1.3 1.3 0 0 1 2.6 0v6M12.2 11V5.8a1.3 1.3 0 0 1 2.6 0V12M14.8 12V8.3a1.3 1.3 0 0 1 2.6 0V14c0 4-2.4 7-6 7-2.5 0-4-1.5-5.3-3.6L4 14.5a1.4 1.4 0 0 1 2.3-1.5L7 14" /></>,
  lips: <><path d="M3 12c3-4 6-4 9-2 3-2 6-2 9 2-3 4-6 6-9 6s-6-2-9-6Z" /><path d="M3 12h18" /></>,
  glasses: <><circle cx="6.5" cy="13" r="3.5" /><circle cx="17.5" cy="13" r="3.5" /><path d="M10 13h4M3 13 2 9M21 13l1-4" /></>,
  watch: <><circle cx="12" cy="12" r="5" /><path d="M9 7.5 9.5 3h5l.5 4.5M9 16.5 9.5 21h5l.5-4.5M12 10v2l1.3 1" /></>,
  drop: <path d="M12 3c3.5 4.5 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6.5 6-11Z" />,
  snow: <path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2" />,
};

const categories = [
  { name: "Cat Toys", img: catToy, icon: I.paw },
  { name: "Pet Bowls", img: petBowl, icon: I.bowl },
  { name: "Grooming Gloves", img: groomingGlove, icon: I.hand },
  { name: "Lip Balms", img: lipBalm, icon: I.lips },
  { name: "Spectacles", img: spectacles, icon: I.glasses },
  { name: "Watches", img: watch, icon: I.watch },
  { name: "Makeup Sponges", img: makeupSponge, icon: I.drop },
  { name: "Snow Remover Brush", img: snowBrush, icon: I.snow },
];

export default function CategoryShowcase() {
  const root = useRef(null);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".cats__card", {
          opacity: 0, y: 36, duration: .9, ease: "power3.out", stagger: .07,
          scrollTrigger: { trigger: root.current, start: "top 85%", once: true },
        });
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section className="cats" id="categories" ref={root} aria-label="Shop by category">
      <ul className="cats__track">
        {categories.map((c) => (
          <li key={c.name} className="cats__card">
            <a href={`#${c.name.toLowerCase().replace(/\s+/g, "-")}`}>
              <div className="cats__media">
                <img src={c.img} alt={c.name} loading="lazy" />
              </div>
              <p className="cats__label">
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{c.icon}</svg>
                <span>{c.name}</span>
              </p>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}