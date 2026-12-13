import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./Contact.css";

/* ------------------------------------------------------------------
   CONFIGURE YOUR DETAILS HERE
   Replace the bracketed placeholders. No details are invented.
   - whatsapp: full number with country code, digits only or with + / spaces
   - email:    your customer support email
   - instagram / facebook: full profile URLs (https://...)
------------------------------------------------------------------- */
const CONTACT_CONFIG = {
  whatsapp: "[ADD WHATSAPP NUMBER]",
  email: "[ADD EMAIL ADDRESS]",
  instagram: "[ADD INSTAGRAM LINK]",
  facebook: "[ADD FACEBOOK LINK]",
};

const SUBJECTS = [
  "Order Inquiry",
  "Product Information",
  "Shipping & Delivery",
  "Returns & Refunds",
  "Payment Support",
  "General Inquiry",
];

/* ---------- helpers ---------- */
const isSet = (v) => Boolean(v) && !/^\[.*\]$/.test(v.trim());
const waNumber = () => CONTACT_CONFIG.whatsapp.replace(/\D/g, "");

const buildWhatsApp = (text) =>
  isSet(CONTACT_CONFIG.whatsapp) && waNumber()
    ? `https://wa.me/${waNumber()}?text=${encodeURIComponent(text)}`
    : "";

const buildMailto = (subject, body) =>
  isSet(CONTACT_CONFIG.email)
    ? `mailto:${CONTACT_CONFIG.email.trim()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    : "";

const formatDetails = (f) =>
  [
    `Name: ${f.name.trim()}`,
    `Email: ${f.email.trim()}`,
    `Phone: ${f.phone.trim()}`,
    `Subject: ${f.subject}`,
    "",
    "Message:",
    f.message.trim(),
  ].join("\n");

const validate = (f) => {
  const e = {};
  if (f.name.trim().length < 2) e.name = "Please enter your full name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = "Please enter a valid email address.";
  const digits = f.phone.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15 || !/^[+\d\s().-]+$/.test(f.phone.trim()))
    e.phone = "Please enter a valid phone number.";
  if (!f.subject) e.subject = "Please select a subject.";
  if (f.message.trim().length < 10) e.message = "Please tell us a little more (at least 10 characters).";
  return e;
};

/* ---------- icons ---------- */
const Svg = ({ children, ...p }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" {...p}>{children}</svg>
);
const WhatsAppIcon = () => (
  <Svg><path d="M4 20l1.2-4.100A8 8 0 1112 20a8 8 0 01-3.9-1z" /><path d="M9 8.500c0 3 2.5 5.5 5.5 5.500l1-1.2-1.8-1-.8.600a3.5 3.5 0 01-1.6-1.600l.6-.8-1-1.800z" /></Svg>
);
const MailIcon = () => (
  <Svg><rect x="3.5" y="5.5" width="17" height="13" rx="1.5" /><path d="M4 7l8 6 8-6" /></Svg>
);
const ClockIcon = () => (
  <Svg><circle cx="12" cy="12" r="8.5" /><path d="M12 7.500V12l3 2" /></Svg>
);
const InstagramIcon = () => (
  <Svg><rect x="4" y="4" width="16" height="16" rx="4.5" /><circle cx="12" cy="12" r="3.6" /><circle cx="16.8" cy="7.2" r="0.6" /></Svg>
);
const FacebookIcon = () => (
  <Svg><path d="M14 8.500h2V5.500h-2.400A3.6 3.6 0 0010 9.100V11H8v3h2v5.500h3V14h2.200l.5-3H13V9.300c0-.5.3-.8 1-.8z" /></Svg>
);
const Arrow = () => <span className="ct-arrow" aria-hidden="true">→</span>;

/* a link that works when configured and explains itself when not */
const Action = ({ href, label, missing, className, children, external, onMissing }) => (
  <a
    className={className}
    href={href || "#"}
    {...(external && href ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    onClick={(e) => {
      if (!href) {
        e.preventDefault();
        onMissing(`Add ${missing} in CONTACT_CONFIG (Contact.jsx) to enable this button.`);
      }
    }}
    aria-label={label}
  >
    {children}
  </a>
);

/* ------------------------------------------------------------------
   PAGE
------------------------------------------------------------------- */
const empty = { name: "", email: "", phone: "", subject: "", message: "" };

export default function Contact() {
  const root = useRef(null);
  const success = useRef(null);
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(false);
  const [notice, setNotice] = useState("");

  /* scroll animations */
  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    gsap.registerPlugin(ScrollTrigger);
    const k = window.innerWidth < 768 ? 0.5 : 1;

    const ctx = gsap.context(() => {
      gsap.utils.toArray("[data-lines]").forEach((el) => {
        gsap.from(el.querySelectorAll(".ct-ln-in"), {
          yPercent: 110, duration: 1.1, ease: "expo.out", stagger: 0.1,
          delay: parseFloat(el.dataset.delay) || 0,
          scrollTrigger: { trigger: el, start: "top 92%", once: true },
        });
      });
      gsap.utils.toArray("[data-group]").forEach((g) => {
        gsap.from(g.querySelectorAll("[data-item]"), {
          y: 30 * k, opacity: 0, duration: 0.9, ease: "power3.out", stagger: 0.1,
          scrollTrigger: { trigger: g, start: "top 88%", once: true },
        });
      });
      gsap.utils.toArray("[data-fade]").forEach((el) => {
        gsap.from(el, {
          y: 22 * k, opacity: 0, duration: 0.9, ease: "power3.out",
          delay: parseFloat(el.dataset.delay) || 0,
          scrollTrigger: { trigger: el, start: "top 92%", once: true },
        });
      });
      gsap.utils.toArray("[data-parallax]").forEach((el) => {
        gsap.fromTo(el, { yPercent: -12 * k }, {
          yPercent: 12 * k, ease: "none",
          scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: 0.6 },
        });
      });
    }, root);

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh);
    return () => { window.removeEventListener("load", refresh); ctx.revert(); };
  }, []);

  /* success panel entrance + refresh trigger positions after layout change */
  useEffect(() => {
    if (sent && success.current) {
      const items = success.current.querySelectorAll("[data-pop]");
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.fromTo(items, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, ease: "power3.out", stagger: 0.08 });
      }
      success.current.focus({ preventScroll: true });
    }
    ScrollTrigger.refresh();
  }, [sent]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: undefined }));
  };

  const onSubmit = (e) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) {
      const first = Object.keys(found)[0];
      root.current?.querySelector(`[name="${first}"]`)?.focus();
      return;
    }
    setSent(true);
  };

  const reset = () => { setForm(empty); setErrors({}); setSent(false); };

  /* link targets */
  const details = formatDetails(form);
  const waHref = buildWhatsApp(`Hello LUXOVIA team,\n\n${details}`);
  const mailHref = buildMailto(
    `${form.subject} – ${form.name.trim()}`,
    `Hello LUXOVIA team,\n\n${details}\n\nKind regards,\n${form.name.trim()}`
  );
  const quickWa = buildWhatsApp("Hello LUXOVIA team, I need some assistance.");
  const quickMail = buildMailto("LUXOVIA Customer Support", "Hello LUXOVIA team,\n\nI need some assistance with:\n\n");

  const field = (name, label, props = {}) => (
    <div className={`ct-field ${errors[name] ? "has-error" : ""}`}>
      <input
        id={`ct-${name}`} name={name} value={form[name]} onChange={onChange}
        placeholder=" " aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `ct-${name}-err` : undefined} {...props}
      />
      <label htmlFor={`ct-${name}`}>{label}</label>
      <span className="ct-line" />
      {errors[name] && <p className="ct-error" id={`ct-${name}-err`} role="alert">{errors[name]}</p>}
    </div>
  );

  return (
    <main className="ct" ref={root}>
      {/* HERO */}
      <section className="ct-hero">
        <span className="ct-ring" aria-hidden="true" data-parallax />
        <div className="ct-wrap ct-hero-grid">
          <div>
            <p className="ct-eyebrow">Get in Touch</p>
            <h1 className="ct-title" data-lines>
              <span className="ct-ln"><span className="ct-ln-in">We&rsquo;re Here</span></span>
              <span className="ct-ln"><span className="ct-ln-in">to <em>Help.</em></span></span>
            </h1>
            <p className="ct-desc" data-fade data-delay="0.2">
              Have a question or need assistance? Our customer care team is always ready to help you.
            </p>
          </div>
          <div className="ct-badge" data-fade data-delay="0.35">
            <span className="ct-badge-dot" aria-hidden="true" />
            <span><strong>24/7</strong> Customer Support</span>
          </div>
        </div>
      </section>

      {/* FORM + CARE */}
      <section className="ct-main">
        <div className="ct-wrap ct-main-grid">
          <div className="ct-formcard" data-fade>
            {!sent ? (
              <form onSubmit={onSubmit} noValidate>
                <h2 className="ct-h3">Send us a message</h2>
                <div className="ct-row">
                  {field("name", "Full Name", { type: "text", autoComplete: "name" })}
                  {field("email", "Email Address", { type: "email", autoComplete: "email" })}
                </div>
                <div className="ct-row">
                  {field("phone", "Phone Number", { type: "tel", autoComplete: "tel", inputMode: "tel" })}
                  <div className={`ct-field ct-select ${errors.subject ? "has-error" : ""} ${form.subject ? "filled" : ""}`}>
                    <select id="ct-subject" name="subject" value={form.subject} onChange={onChange}
                      aria-invalid={Boolean(errors.subject)} aria-describedby={errors.subject ? "ct-subject-err" : undefined}>
                      <option value="" disabled hidden />
                      {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <label htmlFor="ct-subject">Subject</label>
                    <span className="ct-chevron" aria-hidden="true" />
                    <span className="ct-line" />
                    {errors.subject && <p className="ct-error" id="ct-subject-err" role="alert">{errors.subject}</p>}
                  </div>
                </div>
                <div className={`ct-field ${errors.message ? "has-error" : ""}`}>
                  <textarea id="ct-message" name="message" rows={4} value={form.message} onChange={onChange}
                    placeholder=" " aria-invalid={Boolean(errors.message)}
                    aria-describedby={errors.message ? "ct-message-err" : undefined} />
                  <label htmlFor="ct-message">Your Message</label>
                  <span className="ct-line" />
                  {errors.message && <p className="ct-error" id="ct-message-err" role="alert">{errors.message}</p>}
                </div>
                <button type="submit" className="ct-btn ct-btn--dark">
                  <span>Send Message</span><Arrow />
                </button>
              </form>
            ) : (
              <div className="ct-success" ref={success} tabIndex={-1} role="status" aria-live="polite">
                <span className="ct-tick" data-pop aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M5 12.500l4.5 4.500L19 7.5" /></svg>
                </span>
                <h2 className="ct-h3" data-pop>Thank you, {form.name.trim().split(" ")[0]}.</h2>
                <p className="ct-desc" data-pop>
                  Your message is ready. Choose how you&rsquo;d like to send it to our team &mdash; your details are
                  already filled in.
                </p>
                <div className="ct-summary" data-pop>
                  <span>{form.subject}</span>
                  <span>{form.email}</span>
                </div>
                <div className="ct-actions" data-pop>
                  <Action onMissing={setNotice} className="ct-btn ct-btn--dark" href={waHref} missing="your WhatsApp number" external>
                    <WhatsAppIcon /><span>Continue with WhatsApp</span>
                  </Action>
                  <Action onMissing={setNotice} className="ct-btn ct-btn--light" href={mailHref} missing="your support email address">
                    <MailIcon /><span>Send through Email</span>
                  </Action>
                </div>
                <button type="button" className="ct-link" data-pop onClick={reset}>Edit or write a new message</button>
              </div>
            )}
          </div>

          <aside className="ct-care" data-group>
            <h2 className="ct-h2" data-item>
              Customer Care, <em>Anytime.</em>
            </h2>
            <p className="ct-care-desc" data-item>
              Our support team is available 24/7 to assist you with your questions, orders and shopping experience.
            </p>
            <ul className="ct-care-list">
              <li data-item>
                <span className="ct-ico"><WhatsAppIcon /></span>
                <div><h3>WhatsApp Support</h3><p>Chat with us instantly.</p></div>
                <Action onMissing={setNotice} className="ct-chip" href={quickWa} missing="your WhatsApp number" external label="Open WhatsApp support">
                  Chat <Arrow />
                </Action>
              </li>
              <li data-item>
                <span className="ct-ico"><MailIcon /></span>
                <div><h3>Email Support</h3><p>Write to our care team.</p></div>
                <Action onMissing={setNotice} className="ct-chip" href={quickMail} missing="your support email address" label="Email customer support">
                  Email <Arrow />
                </Action>
              </li>
              <li data-item>
                <span className="ct-ico"><ClockIcon /></span>
                <div><h3>24/7 Customer Assistance</h3><p>Help is always within reach.</p></div>
              </li>
            </ul>
          </aside>
        </div>
      </section>

      {/* FOLLOW US */}
      <section className="ct-social">
        <div className="ct-wrap">
          <header className="ct-social-head">
            <h2 className="ct-h2" data-lines>
              <span className="ct-ln"><span className="ct-ln-in">Stay Connected <em>With Us.</em></span></span>
            </h2>
            <span className="ct-rule" />
          </header>
          <div className="ct-social-grid" data-group>
            <article className="ct-soc" data-item>
              <span className="ct-ico ct-ico--lg"><InstagramIcon /></span>
              <h3>Instagram</h3>
              <p>Follow LUXOVIA for updates, inspiration and new arrivals.</p>
              <Action onMissing={setNotice} className="ct-btn ct-btn--line" href={isSet(CONTACT_CONFIG.instagram) ? CONTACT_CONFIG.instagram.trim() : ""} missing="your Instagram URL" external>
                <span>Follow on Instagram</span><Arrow />
              </Action>
            </article>
            <article className="ct-soc" data-item>
              <span className="ct-ico ct-ico--lg"><FacebookIcon /></span>
              <h3>Facebook</h3>
              <p>Stay connected with our latest updates and announcements.</p>
              <Action onMissing={setNotice} className="ct-btn ct-btn--line" href={isSet(CONTACT_CONFIG.facebook) ? CONTACT_CONFIG.facebook.trim() : ""} missing="your Facebook URL" external>
                <span>Follow on Facebook</span><Arrow />
              </Action>
            </article>
          </div>
        </div>
      </section>

      {notice && <div className="ct-toast" role="status">{notice}</div>}
    </main>
  );
}