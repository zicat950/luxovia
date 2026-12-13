/* LUXOVIA — Shopping bag page. Keep next to Product.jsx.
   Uses the existing cart store (saved in localStorage, one line per product + option). */
import { useState } from "react";
import { useShop, useCurrency, navigate } from "./Product.jsx";
import { getZone, TAX_RULES, fractionDigits } from "./product.js";
import "./Cart.css";

function Line({ line, index }) {
  const { setQty, remove } = useShop();
  const { convert, format } = useCurrency();
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const p = line.product;
  const href = `#/product/${p.slug}`;
  const confirmRemove = () => {
    setLeaving(true);
    setTimeout(() => remove(line.key), 320);
  };

  return (
    <li className={`lxc-line ${leaving ? "is-leaving" : ""}`} style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}>
      <a href={href} className="lxc-thumb">{p.image && <img src={p.image} alt={p.name} />}</a>
      <div className="lxc-info">
        <a href={href} className="lxc-name">{p.name}</a>
        <span className="lxc-muted">{line.variant}</span>
        <span>{format(convert(p.price))}{p.compareAt && <s className="lxc-muted">{format(convert(p.compareAt))}</s>}</span>
        <div className="lxc-qty" role="group" aria-label={`Quantity of ${p.name}`}>
          <button type="button" aria-label="Decrease quantity" disabled={line.qty <= 1} onClick={() => setQty(line.key, line.qty - 1)}>−</button>
          <output aria-live="polite">{line.qty}</output>
          <button type="button" aria-label="Increase quantity" disabled={line.qty >= p.stock} onClick={() => setQty(line.key, line.qty + 1)}>+</button>
        </div>
        {line.qty >= p.stock && <span className="lxc-muted">Maximum available quantity</span>}
      </div>
      <div className="lxc-end">
        <strong>{format(convert(p.price) * line.qty)}</strong>
        {asking ? (
          <span className="lxc-confirm" role="alertdialog" aria-label={`Remove ${p.name}?`}>
            Remove this item?
            <button type="button" className="lxc-link" onClick={confirmRemove} disabled={leaving}>Yes, remove</button>
            <button type="button" className="lxc-link" autoFocus onClick={() => setAsking(false)}>Keep</button>
          </span>
        ) : (
          <button type="button" className="lxc-link" onClick={() => setAsking(true)}>Remove</button>
        )}
      </div>
    </li>
  );
}

export default function CartPage() {
  const { lines, count } = useShop();
  const { country, convert, format, currency } = useCurrency();

  if (!lines.length) {
    return (
      <section className="lx-page lxc lxc-empty">
        <svg viewBox="0 0 120 120" aria-hidden="true"><path d="M30 42h60l6 62H24zM46 42v-8a14 14 0 0 1 28 0v8" /></svg>
        <h1>Your Bag is Waiting.</h1>
        <p className="lxc-muted">Discover something you love and make it yours.</p>
        <button type="button" className="lxc-btn" onClick={() => navigate("/shop")}>Continue Shopping</button>
      </section>
    );
  }

  // Same rules as the checkout page (standard shipping).
  const d = fractionDigits(currency);
  const round = (n) => Math.round((n + Number.EPSILON) * 10 ** d) / 10 ** d;
  const zone = getZone(country);
  const sum = (get) => round(lines.reduce((s, l) => s + get(l.product) * l.qty, 0));
  const original = sum((p) => convert(p.compareAt || p.price));
  const subtotal = sum((p) => convert(p.price));
  const discount = round(original - subtotal);
  const baseSubtotal = lines.reduce((s, l) => s + l.product.price * l.qty, 0);
  const shipping = baseSubtotal >= zone.freeOver ? 0 : convert(zone.methods[0].price);
  const rule = TAX_RULES[country];
  const tax = rule ? round(rule.included ? subtotal - subtotal / (1 + rule.rate) : (subtotal + shipping) * rule.rate) : null;
  const total = round(subtotal + shipping + (rule && !rule.included ? tax : 0));

  return (
    <section className="lx-page lxc">
      <header className="lxc-head">
        <h1>Your Shopping Bag</h1>
        <span className="lxc-muted">{count} {count === 1 ? "item" : "items"}</span>
      </header>
      <div className="lxc-grid">
        <div>
          <ul className="lxc-lines">{lines.map((l, i) => <Line key={l.key} line={l} index={i} />)}</ul>
          <button type="button" className="lxc-link lxc-back" onClick={() => navigate("/shop")}>← Continue Shopping</button>
        </div>
        <aside className="lxc-summary" aria-label="Order summary">
          <h2>Order Summary</h2>
          <dl>
            <div><dt>Subtotal</dt><dd>{format(original)}</dd></div>
            {discount > 0 && <div><dt>Discount</dt><dd>−{format(discount)}</dd></div>}
            <div><dt>Shipping ({zone.label})</dt><dd>{shipping ? format(shipping) : "Free"}</dd></div>
            {rule && <div><dt>{rule.label}{rule.included ? " (included)" : " (estimated)"}</dt><dd>{format(tax)}</dd></div>}
            <div className="lxc-total"><dt>Total</dt><dd key={total}>{format(total)}</dd></div>
          </dl>
          {shipping > 0 && <p className="lxc-muted">Add {format(convert(zone.freeOver - baseSubtotal))} more for free shipping.</p>}
          {!rule && <p className="lxc-muted">Taxes and duties are calculated at payment.</p>}
          <button type="button" className="lxc-btn" onClick={() => navigate("/checkout")}>Proceed to Checkout →</button>
        </aside>
      </div>
    </section>
  );
}