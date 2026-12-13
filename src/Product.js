/* ==========================================================================
   LUXOVIA — product.js
   Central catalogue + commerce settings.

   PRICES: every `price` / `compareAt` below is a TEMPORARY placeholder in INR
   (the base currency). Edit them freely. `compareAt` is the original price;
   set it to null when a product is not discounted.

   EXCHANGE RATES are NOT stored here. They are fetched live and cached in
   Product.jsx, so prices in USD / EUR / AED etc. always come from real rates.

   RATINGS: `rating` and `reviewCount` are placeholders so the layout can be
   reviewed. Replace them with real review data before launch.
   ========================================================================== */

/* ── Product images ──────────────────────────────────────────────────
   Keep these imports matching your real files in src/assets/product/.
   The paths are relative to THIS file and assume product.js is in src/.
   If product.js lives in src/components/, use "../assets/product/..." */
import heroImage from "./assets/product/hero.png";

/* Home & Cleaning */
import reusableLintRoller from "./assets/product/lint-roller.png";
import microfiberCleaningCloths from "./assets/product/cleaning-cloths.png";
import cableOrganizerClips from "./assets/product/cable-clips.png";
import reusableFoodStorageBags from "./assets/product/food-storage.png";
import spongeHolder from "./assets/product/spong.png";
import reusableDishcloths from "./assets/product/dish-cloths.png";
import kitchenBagClips from "./assets/product/bag-clips.png";

/* Beauty & Accessories */
import makeupSponges from "./assets/product/makeup-sponges.png";
import hairScrunchies from "./assets/product/hair.png";
import makeupRemoverPads from "./assets/product/makeup-pads.png";
import compactMirrors from "./assets/product/mirror.png";
import cosmeticPouches from "./assets/product/pouches.png";
import nailFilesAndBufferBlocks from "./assets/product/nail.png";

/* Pet Supplies */
import petGroomingGloves from "./assets/product/pet-glove.png";
import collapsiblePetBowls from "./assets/product/pet-bowl.png";
import petWasteBagRolls from "./assets/product/bag-rolls.png";
import catTeaserWands from "./assets/product/wands.png";
import dogTennisBalls from "./assets/product/tennis-ball.png";

/* Car Accessories */
import iceScraperWithBrush from "./assets/product/brush.png";
import carAirFresheners from "./assets/product/car-air.png";
import carOrganizers from "./assets/product/organize.png";
import carCleaningAccessories from "./assets/product/cleaning.png";

/* Fashion & Travel */
import foldableShoppingBags from "./assets/product/shopping-bags.png";
import travelCosmeticBags from "./assets/product/cosmetic-bags.png";
import socksMultipacks from "./assets/product/socks.png";
import basicCaps from "./assets/product/caps.png";
import drawstringGymBags from "./assets/product/bags.png";

/* Kitchen & Garden */
import siliconeSpatulas from "./assets/product/spatulas.png";
import vegetablePeelers from "./assets/product/peelers.png";
import gardenGloves from "./assets/product/garden-gloves.png";

export const BASE_CURRENCY = "INR";

export const CATEGORIES = [
  { id: "all", name: "All" },
  { id: "home-cleaning", name: "Home & Cleaning" },
  { id: "beauty", name: "Beauty & Accessories" },
  { id: "pet", name: "Pet Supplies" },
  { id: "car", name: "Car Accessories" },
  { id: "fashion-travel", name: "Fashion & Travel" },
  { id: "kitchen-garden", name: "Kitchen & Garden" },
];

const slugify = (s) =>
  s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/* Fallback photo, used only if a product has no entry below. */
export const TEMP_PRODUCT_IMAGE = heroImage;

export const PRODUCT_IMAGES = {
  /* Home & Cleaning */
  "reusable-lint-roller": reusableLintRoller,
  "microfiber-cleaning-cloths": microfiberCleaningCloths,
  "cable-organizer-clips": cableOrganizerClips,
  "reusable-food-storage-bags": reusableFoodStorageBags,
  "sponge-holder": spongeHolder,
  "reusable-dishcloths": reusableDishcloths,
  "kitchen-bag-clips": kitchenBagClips,
  /* Beauty & Accessories */
  "makeup-sponges": makeupSponges,
  "hair-scrunchies": hairScrunchies,
  "makeup-remover-pads": makeupRemoverPads,
  "compact-mirrors": compactMirrors,
  "cosmetic-pouches": cosmeticPouches,
  "nail-files-and-buffer-blocks": nailFilesAndBufferBlocks,
  /* Pet Supplies */
  "pet-grooming-gloves": petGroomingGloves,
  "collapsible-pet-bowls": collapsiblePetBowls,
  "pet-waste-bag-rolls": petWasteBagRolls,
  "cat-teaser-wands": catTeaserWands,
  "dog-tennis-balls": dogTennisBalls,
  /* Car Accessories */
  "ice-scraper-with-brush": iceScraperWithBrush,
  "car-air-fresheners": carAirFresheners,
  "car-organizers": carOrganizers,
  "car-cleaning-accessories": carCleaningAccessories,
  /* Fashion & Travel */
  "foldable-shopping-bags": foldableShoppingBags,
  "travel-cosmetic-bags": travelCosmeticBags,
  "socks-multipacks": socksMultipacks,
  "basic-caps": basicCaps,
  "drawstring-gym-bags": drawstringGymBags,
  /* Kitchen & Garden */
  "silicone-spatulas": siliconeSpatulas,
  "vegetable-peelers": vegetablePeelers,
  "garden-gloves": gardenGloves,
};

/* Optional extra photos per product, e.g. "reusable-lint-roller": [lintRoller2, lintRoller3]
   The 2nd photo is also shown when hovering the product card. */
export const PRODUCT_GALLERY = {};

let seq = 0;
const P = (name, category, price, compareAt, rating, reviewCount, stock, variants, description, features, specs) => {
  seq += 1;
  const slug = slugify(name);
  const image = PRODUCT_IMAGES[slug] || TEMP_PRODUCT_IMAGE;
  return {
    id: `lx-${String(seq).padStart(3, "0")}`,
    slug, name, category, price, compareAt, rating, reviewCount, stock,
    variants, description, features, specs,
    image,                                         // main photo (cards, cart, wishlist, quick view)
    images: [image, ...(PRODUCT_GALLERY[slug] || [])], // product-details gallery
  };
};

export const PRODUCTS = [
  /* ── HOME & CLEANING ─────────────────────────────────────────────── */
  P("Reusable lint roller", "home-cleaning", 499, 699, 4.7, 128, 42, ["Stone", "Charcoal"],
    "A washable lint roller that lifts fluff and pet hair from fabric, then rinses clean under the tap. No sticky refill sheets, ever.",
    ["Rinses clean with water", "No disposable refills", "Compact travel handle"],
    { Material: "Washable gel roller, ABS handle", Size: "18 × 6 cm", Care: "Rinse and air dry" }),
  P("Microfiber cleaning cloths", "home-cleaning", 599, 799, 4.8, 214, 60, ["Set of 6", "Set of 12"],
    "Dense, lint-free microfiber that polishes glass, screens and counters without streaks or chemicals.",
    ["Streak-free on glass and steel", "Holds up to 7× its weight in water", "Machine washable"],
    { Material: "80% polyester, 20% polyamide", Size: "30 × 30 cm", Care: "Machine wash, no softener" }),
  P("Cable organizer clips", "home-cleaning", 349, null, 4.5, 96, 80, ["Set of 8", "Set of 16"],
    "Self-adhesive clips that keep charging cables tidy along desks, nightstands and walls.",
    ["Residue-free adhesive", "Holds cables up to 6 mm", "Soft silicone grip"],
    { Material: "Silicone", Fits: "Cables up to 6 mm", Pack: "8 or 16 clips" }),
  P("Reusable food storage bags", "home-cleaning", 799, 999, 4.6, 152, 35, ["Set of 4", "Set of 8"],
    "Leak-proof silicone bags for snacks, leftovers and marinades. Freezer, microwave and dishwasher safe.",
    ["Food-grade, BPA-free silicone", "Airtight press seal", "Stands upright when filled"],
    { Material: "Platinum silicone", Capacity: "500 ml – 1.5 L", Temperature: "−40 °C to 220 °C" }),
  P("Sponge holder", "home-cleaning", 449, null, 4.4, 71, 28, ["Ivory", "Black"],
    "A self-draining sink caddy that keeps sponges dry, upright and out of standing water.",
    ["Quick-drain base", "Suction mount or freestanding", "Holds sponge and brush"],
    { Material: "Stainless steel, silicone", Size: "12 × 8 × 6 cm", Care: "Dishwasher safe" }),
  P("Reusable dishcloths", "home-cleaning", 549, 699, 4.7, 103, 50, ["Set of 5"],
    "Absorbent plant-based cloths that replace paper towels and dry quickly between uses.",
    ["Absorbs 15× its weight", "Compostable at end of life", "Washable 200+ times"],
    { Material: "Cellulose and cotton", Size: "20 × 17 cm", Pack: "5 cloths" }),
  P("Kitchen bag clips", "home-cleaning", 299, null, 4.5, 88, 90, ["Set of 10"],
    "Airtight clips that keep snacks, coffee and grains fresh after opening.",
    ["Airtight seal", "Comfortable spring grip", "Three useful sizes"],
    { Material: "Recycled ABS", Sizes: "6, 9 and 11 cm", Pack: "10 clips" }),

  /* ── BEAUTY & ACCESSORIES ────────────────────────────────────────── */
  P("Makeup sponges", "beauty", 449, 599, 4.6, 187, 64, ["Blush", "Nude"],
    "Latex-free blending sponges that expand when damp for a smooth, even finish.",
    ["Latex-free foam", "Precision tip and flat edge", "Expands 1.5× when damp"],
    { Material: "Hydrophilic polyurethane", Pack: "4 sponges", Care: "Wash after each use" }),
  P("Hair scrunchies", "beauty", 399, null, 4.8, 142, 70, ["Silk", "Velvet", "Linen"],
    "Soft, wide scrunchies that hold securely without creasing or pulling hair.",
    ["Gentle on hair", "No metal joins", "Set of three neutral tones"],
    { Material: "Silk blend", Pack: "3 scrunchies", Care: "Hand wash cold" }),
  P("Makeup-remover pads", "beauty", 499, 649, 4.7, 119, 45, ["Set of 10", "Set of 20"],
    "Reusable bamboo-velour rounds that lift makeup with just water or your cleanser.",
    ["Replaces 1,000+ cotton pads", "Includes laundry bag", "Soft on sensitive skin"],
    { Material: "Bamboo velour", Diameter: "8 cm", Care: "Machine wash in bag" }),
  P("Compact mirrors", "beauty", 699, 899, 4.6, 64, 22, ["Gold", "Silver"],
    "A slim, double-sided compact with a true-view mirror and 2× magnification.",
    ["1× and 2× mirrors", "Slim metal case", "Pocket sized"],
    { Material: "Zinc alloy, glass", Diameter: "7 cm", Weight: "85 g" }),
  P("Cosmetic pouches", "beauty", 899, null, 4.7, 77, 30, ["Sand", "Black"],
    "A structured zip pouch with a wipe-clean lining for everyday essentials.",
    ["Water-resistant lining", "Smooth metal zip", "Fits in any handbag"],
    { Material: "Vegan leather", Size: "20 × 12 × 6 cm", Care: "Wipe clean" }),
  P("Nail files and buffer blocks", "beauty", 349, 449, 4.5, 58, 55, ["Set of 6"],
    "A salon-grade set of files and four-sided buffers for shaping, smoothing and shine.",
    ["Four-step buffing", "Washable files", "For natural and acrylic nails"],
    { Grit: "100/180 and 240/400", Pack: "3 files, 3 buffers", Care: "Rinse and dry" }),

  /* ── PET SUPPLIES ────────────────────────────────────────────────── */
  P("Pet grooming gloves", "pet", 699, 899, 4.6, 133, 40, ["One size"],
    "Gentle rubber-tipped gloves that remove loose fur while your pet enjoys a massage.",
    ["255 soft grooming tips", "Adjustable wrist strap", "Use wet or dry"],
    { Material: "Silicone, breathable mesh", Fits: "Most hand sizes", Pack: "1 pair" }),
  P("Collapsible pet bowls", "pet", 549, null, 4.7, 98, 36, ["Small", "Large"],
    "Fold-flat silicone bowls for food and water on walks, hikes and travel.",
    ["Folds to 1.5 cm", "Carabiner clip included", "Dishwasher safe"],
    { Material: "Food-grade silicone", Capacity: "350 ml / 1 L", Pack: "2 bowls" }),
  P("Pet waste-bag rolls", "pet", 399, 499, 4.8, 201, 120, ["8 rolls", "16 rolls"],
    "Thick, leak-proof bags on easy-tear rolls that fit standard dispensers.",
    ["Leak-proof and thick", "Easy-open perforation", "Fits standard dispensers"],
    { Material: "Plant-based film", Count: "15 bags per roll", Size: "23 × 33 cm" }),
  P("Cat teaser wands", "pet", 449, null, 4.5, 67, 0, ["Feather", "Ribbon"],
    "A flexible wand with replaceable toys that keeps indoor cats active and engaged.",
    ["Flexible 90 cm wand", "Two replaceable toys", "Safe, chew-resistant cord"],
    { Material: "Fibreglass rod, natural feathers", Length: "90 cm", Pack: "1 wand, 2 toys" }),
  P("Dog tennis balls", "pet", 499, 599, 4.6, 112, 48, ["Set of 3", "Set of 6"],
    "Durable, non-abrasive balls sized for fetch and gentle on teeth.",
    ["Non-abrasive felt", "Bouncy rubber core", "Floats on water"],
    { Diameter: "6.4 cm", Material: "Natural rubber, felt", Pack: "3 or 6 balls" }),

  /* ── CAR ACCESSORIES ─────────────────────────────────────────────── */
  P("Ice scraper with brush", "car", 799, 999, 4.5, 54, 26, ["Black"],
    "An extendable scraper with a soft brush that clears snow and ice without scratching glass.",
    ["Extends to 90 cm", "Scratch-free blade", "Insulated foam grip"],
    { Material: "Polycarbonate blade, aluminium shaft", Length: "65 – 90 cm", Weight: "420 g" }),
  P("Car air fresheners", "car", 399, null, 4.4, 91, 75, ["Cedar", "Linen", "Citrus"],
    "Discreet vent-clip diffusers with refined, long-lasting scents.",
    ["Lasts up to 45 days", "Adjustable intensity", "Fits most vents"],
    { Material: "Aluminium, scented pad", Duration: "Up to 45 days", Pack: "2 diffusers" }),
  P("Car organizers", "car", 1199, 1499, 4.7, 83, 18, ["Back seat", "Trunk"],
    "Structured organizers that keep the cabin or boot tidy, with sturdy pockets that hold their shape.",
    ["Reinforced walls", "Tablet and bottle pockets", "Folds flat when not in use"],
    { Material: "Oxford fabric, PU trim", Size: "60 × 40 cm", Fitting: "Adjustable straps" }),
  P("Car cleaning accessories", "car", 1299, 1599, 4.6, 61, 24, ["Starter kit"],
    "A considered kit of brushes, cloths and applicators for a detailed interior clean.",
    ["Soft detailing brushes", "Two microfiber towels", "Storage pouch included"],
    { Pack: "7 pieces", Material: "Microfiber, boar-hair brushes", Care: "Machine wash towels" }),

  /* ── FASHION & TRAVEL ────────────────────────────────────────────── */
  P("Foldable shopping bags", "fashion-travel", 499, null, 4.7, 156, 85, ["Sand", "Black", "Olive"],
    "A lightweight tote that folds into its own pocket and carries up to 15 kg.",
    ["Carries up to 15 kg", "Folds into its own pocket", "Water-resistant"],
    { Material: "Recycled nylon", Size: "42 × 38 cm unfolded", Weight: "60 g" }),
  P("Travel cosmetic bags", "fashion-travel", 1099, 1399, 4.8, 94, 20, ["Sand", "Black"],
    "A clamshell travel case that opens flat, with clear compartments for quick packing.",
    ["Opens flat", "Clear removable compartments", "Water-resistant shell"],
    { Material: "Coated canvas, TPU", Size: "24 × 16 × 10 cm", Care: "Wipe clean" }),
  P("Socks multipacks", "fashion-travel", 799, 999, 4.6, 178, 60, ["S / M", "L / XL"],
    "Soft combed-cotton socks with a cushioned sole, in an understated neutral palette.",
    ["Cushioned sole", "Seamless toe", "Five pairs per pack"],
    { Material: "Combed cotton blend", Pack: "5 pairs", Care: "Machine wash 30 °C" }),
  P("Basic caps", "fashion-travel", 699, null, 4.5, 72, 5, ["Black", "Stone", "Navy"],
    "A clean six-panel cap in brushed cotton twill with an adjustable strap.",
    ["Brushed cotton twill", "Adjustable back strap", "Unstructured fit"],
    { Material: "100% cotton", Fit: "Adjustable 55 – 60 cm", Care: "Hand wash" }),
  P("Drawstring gym bags", "fashion-travel", 599, 749, 4.5, 66, 38, ["Black", "Stone"],
    "A minimal drawstring bag with a zip pocket for keys and phone.",
    ["Zip front pocket", "Reinforced corners", "Comfortable cord straps"],
    { Material: "Recycled polyester", Size: "45 × 35 cm", Capacity: "14 L" }),

  /* ── KITCHEN & GARDEN ────────────────────────────────────────────── */
  P("Silicone spatulas", "kitchen-garden", 649, 799, 4.8, 167, 44, ["Set of 3"],
    "Seamless silicone spatulas that are heat-safe, non-scratch and easy to clean.",
    ["Heat-safe to 230 °C", "Seamless, hygienic design", "Safe on non-stick pans"],
    { Material: "Food-grade silicone, steel core", Pack: "3 sizes", Care: "Dishwasher safe" }),
  P("Vegetable peelers", "kitchen-garden", 349, null, 4.6, 109, 70, ["Y-peeler", "Straight"],
    "A precise stainless peeler with a sharp swivel blade and a balanced grip.",
    ["Sharp swivel blade", "Built-in potato eye remover", "Comfortable grip"],
    { Material: "Stainless steel", Length: "15 cm", Care: "Dishwasher safe" }),
  P("Garden gloves", "kitchen-garden", 549, 699, 4.5, 59, 33, ["S", "M", "L"],
    "Breathable gloves with a grippy coated palm for planting, pruning and weeding.",
    ["Breathable knit back", "Grippy coated palm", "Touchscreen fingertips"],
    { Material: "Nylon knit, nitrile coating", Sizes: "S, M, L", Care: "Hand wash" }),
];

/* ── Helpers ─────────────────────────────────────────────────────── */
export const getProduct = (id) => PRODUCTS.find((p) => p.id === id);
export const getProductBySlug = (slug) => PRODUCTS.find((p) => p.slug === slug);
export const categoryName = (id) => CATEGORIES.find((c) => c.id === id)?.name || "";
export const discountPercent = (price, compareAt) =>
  compareAt && compareAt > price ? Math.round((1 - price / compareAt) * 100) : 0;

/* ── Countries & currencies ──────────────────────────────────────────
   The ORDER of this list is the order shown in the country selector.
   United States (USD) is first and India (INR) is last.
   Add more rows as needed: [ISO country code, name, ISO currency code].
   Any currency returned by the live rate API will work.
   `flag` is kept for compatibility; the UI shows real flag images because
   Windows does not render flag emoji. */
const flagOf = (code) => String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0)));

export const COUNTRIES = [
  ["US", "United States", "USD"], ["GB", "United Kingdom", "GBP"],
  ["DE", "Germany", "EUR"], ["FR", "France", "EUR"], ["IT", "Italy", "EUR"], ["ES", "Spain", "EUR"],
  ["NL", "Netherlands", "EUR"], ["IE", "Ireland", "EUR"], ["AE", "United Arab Emirates", "AED"],
  ["SA", "Saudi Arabia", "SAR"], ["QA", "Qatar", "QAR"], ["KW", "Kuwait", "KWD"],
  ["AU", "Australia", "AUD"], ["CA", "Canada", "CAD"], ["SG", "Singapore", "SGD"],
  ["MY", "Malaysia", "MYR"], ["JP", "Japan", "JPY"], ["CN", "China", "CNY"],
  ["CH", "Switzerland", "CHF"], ["NZ", "New Zealand", "NZD"], ["HK", "Hong Kong", "HKD"],
  ["SE", "Sweden", "SEK"], ["ZA", "South Africa", "ZAR"], ["IN", "India", "INR"],
].map(([code, name, currency]) => ({ code, name, currency, flag: flagOf(code) }));

/* Rounding: whole-number currencies display without decimals (₹1,499, AED 75). */
const WHOLE = new Set(["INR", "JPY", "AED", "SAR", "QAR", "KRW"]);
const THREE = new Set(["KWD", "BHD", "OMR"]);
export const fractionDigits = (currency) => (WHOLE.has(currency) ? 0 : THREE.has(currency) ? 3 : 2);

/* ── Shipping zones (prices in INR, converted for display) ───────────
   These are ESTIMATES shown before payment. Your backend must recalculate
   shipping from the same table when it creates the payment session. */
export const SHIPPING_ZONES = {
  domestic: {
    label: "India", countries: ["IN"], freeOver: 1999,
    methods: [
      { id: "standard", name: "Standard", price: 99, days: [3, 6] },
      { id: "express", name: "Express", price: 249, days: [1, 3] },
    ],
  },
  gulf: {
    label: "Gulf", countries: ["AE", "SA", "QA", "KW", "BH", "OM"], freeOver: 7999,
    methods: [
      { id: "standard", name: "International standard", price: 899, days: [6, 10] },
      { id: "express", name: "International express", price: 1799, days: [3, 5] },
    ],
  },
  northAmerica: {
    label: "North America", countries: ["US", "CA"], freeOver: 8999,
    methods: [
      { id: "standard", name: "International standard", price: 1199, days: [7, 12] },
      { id: "express", name: "International express", price: 2499, days: [3, 6] },
    ],
  },
  europe: {
    label: "Europe & UK", countries: ["GB", "DE", "FR", "IT", "ES", "NL", "IE", "BE", "AT", "PT", "SE", "CH", "DK", "FI", "NO"], freeOver: 8999,
    methods: [
      { id: "standard", name: "International standard", price: 1099, days: [7, 12] },
      { id: "express", name: "International express", price: 2299, days: [3, 6] },
    ],
  },
  asiaPacific: {
    label: "Asia Pacific", countries: ["AU", "NZ", "SG", "MY", "JP", "CN", "HK"], freeOver: 7999,
    methods: [
      { id: "standard", name: "International standard", price: 999, days: [6, 11] },
      { id: "express", name: "International express", price: 2099, days: [3, 6] },
    ],
  },
  rest: {
    label: "International", countries: [], freeOver: 9999,
    methods: [
      { id: "standard", name: "International standard", price: 1499, days: [10, 18] },
      { id: "express", name: "International express", price: 2999, days: [5, 8] },
    ],
  },
};
export const getZone = (country) =>
  Object.values(SHIPPING_ZONES).find((z) => z.countries.includes(country)) || SHIPPING_ZONES.rest;

/* ── Tax estimates (display only) ────────────────────────────────────
   `included: true` means catalogue prices already include the tax.
   Countries not listed (e.g. US, CA) show "Calculated at payment" because the
   rate depends on state/province. Final taxes and duties must be calculated by
   your payment provider or tax service. Confirm rates with your accountant. */
export const TAX_RULES = {
  IN: { rate: 0.18, label: "GST", included: true },
  AE: { rate: 0.05, label: "VAT" }, SA: { rate: 0.15, label: "VAT" },
  GB: { rate: 0.2, label: "VAT" }, DE: { rate: 0.19, label: "VAT" }, FR: { rate: 0.2, label: "VAT" },
  IT: { rate: 0.22, label: "VAT" }, ES: { rate: 0.21, label: "VAT" }, NL: { rate: 0.21, label: "VAT" },
  IE: { rate: 0.23, label: "VAT" }, AU: { rate: 0.1, label: "GST" }, NZ: { rate: 0.15, label: "GST" },
  SG: { rate: 0.09, label: "GST" }, JP: { rate: 0.1, label: "Consumption tax" }, CH: { rate: 0.081, label: "VAT" },
};

/* ── Policy copy (edit to match your real policy) ─────────────────── */
export const RETURN_POLICY = [
  "Returns are accepted within 30 days of delivery for unused items in original packaging.",
  "Refunds are issued to the original payment method within 5–10 business days after we receive your return.",
  "Hygiene items (makeup sponges, makeup-remover pads) can only be returned if unopened.",
];