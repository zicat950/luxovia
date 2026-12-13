// Run from your project root:  npm run reviews   (safe after manual edits)
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
const file = process.argv[2] || "src/Product.jsx";
const original = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
let s = original;

const full = 'import ProductReviews, { useRating, useReviewVersion, getRating } from "./Reviews.jsx";';
s = s.replace(/import ProductReviews[^\n]*from "\.\/Reviews\.jsx";\n/g, "");
s = s.replace('import "./Product.css";', () => `import "./Product.css";\n${full}`);
s = s.replace(/function Reviews\(\{ product \}\) \{[\s\S]*?(?=\/\* =+\n\s+WISHLIST)/, "");
s = s.replace("<Reviews product={p} />", "<ProductReviews key={p.id} product={p} />");
s = s.replace(/<Stars rating=\{p\.rating\} count=\{p\.reviewCount\}/g, "<Rating id={p.id}");
if (!s.includes("function Rating(")) {
  s = s.replace("function Availability(", () => `function Rating({ id, onClick }) {
  const { average, count } = useRating(id);
  if (count) return <Stars rating={average} count={count} onClick={onClick} />;
  return onClick
    ? <button type="button" className="lx-link" onClick={onClick}>Write the first review</button>
    : <span className="lx-stars">No reviews yet</span>;
}

function Availability(`);
}
s = s.replace(/<Accordion title=.*?open=\{!!open\.reviews\}/, '<Accordion title="Customer reviews" open={!!open.reviews}');
s = s.replace("(a, b) => b.rating - a.rating }", "(a, b) => getRating(b.id).average - getRating(a.id).average }");
if (!s.includes("const reviewVersion")) {
  s = s.replace('useState("featured");', 'useState("featured");\n  const reviewVersion = useReviewVersion();');
  s = s.replace("[cat, deals, sort]);", "[cat, deals, sort, reviewVersion]);");
}

const missing = [full, "function Rating(", "<ProductReviews ", 'title="Customer reviews"'].filter((x) => !s.includes(x));
if (missing.length) { console.log("Nothing changed. Could not apply: " + missing.join(" | ")); process.exit(1); }
if (s === original) { console.log("Already up to date."); process.exit(0); }
copyFileSync(file, file + ".backup");
writeFileSync(file, s);
console.log("Done. Previous version saved as " + file + ".backup");