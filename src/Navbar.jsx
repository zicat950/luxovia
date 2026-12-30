import { useEffect, useState } from "react";
import "./Navbar.css";
import { useShop } from "./Product.jsx";

const Icon = ({ children, size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const SearchIcon = () => <Icon><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Icon>;
const BagIcon = () => <Icon><path d="M5 8h14l-1 13H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></Icon>;
const HeartIcon = () => <Icon><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.7 3.6 4.5 6.9 4.5c1.9 0 3.5 1 5.1 3 1.6-2 3.2-3 5.1-3 3.3 0 5.3 3.2 4.1 6.6-1.7 4.8-9.2 9.4-9.2 9.4Z" /></Icon>;
const UserIcon = () => <Icon><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.5-3.4 3.1-5.5 7-5.5s6.5 2.1 7 5.5" /></Icon>;
const Chevron = () => <Icon size={16}><path d="m6 9 6 6 6-6" /></Icon>;

const links = [
  { label: "Shop", href: "#/shop", dropdown: true },
  { label: "Categories", href: "#collection" },
  { label: "Today's Exclusive Offers", href: "#offers" },
  { label: "About", href: "#about" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { count, wishlist, setSearchOpen } = useShop();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  /* Clicking a section link (#offers, #about…) while already on that hash
     doesn't fire "hashchange", so scroll to it manually. */
  const onLink = (href) => {
    setOpen(false);
    if (!href.startsWith("#/") && window.location.hash === href) {
      document.getElementById(href.slice(1))?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <header className={`lxn ${scrolled ? "is-scrolled" : ""}`}>
      <nav className="lxn__inner" aria-label="Main">
        <button className="lxn__burger" aria-label="Toggle menu" aria-expanded={open}
          onClick={() => setOpen(!open)}>
          <span /><span />
        </button>

        <ul className={`lxn__links ${open ? "is-open" : ""}`}>
          {links.map((l) => (
            <li key={l.label}>
              <a href={l.href} onClick={() => onLink(l.href)}>
                {l.label}{l.dropdown && <Chevron />}
              </a>
            </li>
          ))}
        </ul>

        <a href="#/" className="lxn__logo">LUXOVIA<sup>®</sup></a>

        <div className="lxn__icons">
          <button type="button" aria-label="Search" className="lxn-hide-sm"
            onClick={() => setSearchOpen(true)}>
            <SearchIcon />
          </button>

          <a href="#/account" className="lxn__iconbtn" aria-label="My account" title="My account">
            <UserIcon />
          </a>

          <a href="#/wishlist" className="lxn__iconbtn"
            aria-label={`Wishlist, ${wishlist.length} items`}>
            <HeartIcon />
            {wishlist.length > 0 && <span className="lxn__count">{wishlist.length}</span>}
          </a>

          <a href="#/cart" className="lxn__iconbtn"
            aria-label={`Shopping bag, ${count} items`}>
            <BagIcon />
            {count > 0 && <span className="lxn__count">{count}</span>}
          </a>
        </div>
      </nav>
    </header>
  );
}