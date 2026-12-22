/* ==========================================================================
   LUXOVIA — product.js
   Central catalogue + commerce settings.
========================================================================== */

/* ── Product images ────────────────────────────────────────────────── */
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
  s.toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export const TEMP_PRODUCT_IMAGE = heroImage;

export const PRODUCT_IMAGES = {
  "reusable-lint-roller": reusableLintRoller,
  "microfiber-cleaning-cloths": microfiberCleaningCloths,
  "cable-organizer-clips": cableOrganizerClips,
  "reusable-food-storage-bags": reusableFoodStorageBags,
  "sponge-holder": spongeHolder,
  "reusable-dishcloths": reusableDishcloths,
  "kitchen-bag-clips": kitchenBagClips,

  "makeup-sponges": makeupSponges,
  "hair-scrunchies": hairScrunchies,
  "makeup-remover-pads": makeupRemoverPads,
  "compact-mirrors": compactMirrors,
  "cosmetic-pouches": cosmeticPouches,
  "nail-files-and-buffer-blocks": nailFilesAndBufferBlocks,

  "pet-grooming-gloves": petGroomingGloves,
  "collapsible-pet-bowls": collapsiblePetBowls,
  "pet-waste-bag-rolls": petWasteBagRolls,
  "cat-teaser-wands": catTeaserWands,
  "dog-tennis-balls": dogTennisBalls,

  "ice-scraper-with-brush": iceScraperWithBrush,
  "car-air-fresheners": carAirFresheners,
  "car-organizers": carOrganizers,
  "car-cleaning-accessories": carCleaningAccessories,

  "foldable-shopping-bags": foldableShoppingBags,
  "travel-cosmetic-bags": travelCosmeticBags,
  "socks-multipacks": socksMultipacks,
  "basic-caps": basicCaps,
  "drawstring-gym-bags": drawstringGymBags,

  "silicone-spatulas": siliconeSpatulas,
  "vegetable-peelers": vegetablePeelers,
  "garden-gloves": gardenGloves,
};

export const PRODUCT_GALLERY = {};

let seq = 0;

const P = (
  name,
  category,
  price,
  compareAt,
  rating,
  reviewCount,
  stock,
  variants,
  description,
  features,
  specs
) => {
  seq += 1;

  const slug = slugify(name);
  const image = PRODUCT_IMAGES[slug] || TEMP_PRODUCT_IMAGE;

  return {
    id: `lx-${String(seq).padStart(3, "0")}`,
    slug,
    name,
    category,
    price,
    compareAt,
    rating,
    reviewCount,
    stock,
    variants,
    description,
    features,
    specs,
    image,
    images: [image, ...(PRODUCT_GALLERY[slug] || [])],
  };
};

/* ── Static fallback products ─────────────────────────────────────── */

export const PRODUCTS = [
  /* HOME & CLEANING */

  P("Reusable lint roller", "home-cleaning", 499, 699, 4.7, 128, 42,
    ["Stone", "Charcoal"],
    "A washable lint roller that lifts fluff and pet hair from fabric, then rinses clean under the tap.",
    ["Rinses clean with water", "No disposable refills", "Compact travel handle"],
    { Material: "Washable gel roller, ABS handle", Size: "18 × 6 cm", Care: "Rinse and air dry" }),

  P("Microfiber cleaning cloths", "home-cleaning", 599, 799, 4.8, 214, 60,
    ["Set of 6", "Set of 12"],
    "Dense, lint-free microfiber that polishes glass, screens and counters without streaks.",
    ["Streak-free", "Highly absorbent", "Machine washable"],
    { Material: "80% polyester, 20% polyamide", Size: "30 × 30 cm" }),

  P("Cable organizer clips", "home-cleaning", 349, null, 4.5, 96, 80,
    ["Set of 8", "Set of 16"],
    "Self-adhesive clips that keep charging cables tidy.",
    ["Residue-free adhesive", "Soft silicone grip"],
    { Material: "Silicone", Pack: "8 or 16 clips" }),

  P("Reusable food storage bags", "home-cleaning", 799, 999, 4.6, 152, 35,
    ["Set of 4", "Set of 8"],
    "Leak-proof silicone bags for snacks and leftovers.",
    ["Food-grade silicone", "Airtight press seal"],
    { Material: "Platinum silicone", Capacity: "500 ml – 1.5 L" }),

  P("Sponge holder", "home-cleaning", 449, null, 4.4, 71, 28,
    ["Ivory", "Black"],
    "A self-draining sink caddy that keeps sponges dry.",
    ["Quick-drain base", "Freestanding design"],
    { Material: "Stainless steel, silicone" }),

  P("Reusable dishcloths", "home-cleaning", 549, 699, 4.7, 103, 50,
    ["Set of 5"],
    "Absorbent plant-based cloths that replace paper towels.",
    ["Absorbent", "Washable", "Quick drying"],
    { Material: "Cellulose and cotton", Pack: "5 cloths" }),

  P("Kitchen bag clips", "home-cleaning", 299, null, 4.5, 88, 90,
    ["Set of 10"],
    "Airtight clips that keep snacks and grains fresh.",
    ["Airtight seal", "Spring grip"],
    { Material: "Recycled ABS", Pack: "10 clips" }),

  /* BEAUTY & ACCESSORIES */

  P("Makeup sponges", "beauty", 449, 599, 4.6, 187, 64,
    ["Blush", "Nude"],
    "Latex-free blending sponges for a smooth finish.",
    ["Latex-free foam", "Precision tip"],
    { Material: "Polyurethane", Pack: "4 sponges" }),

  P("Hair scrunchies", "beauty", 399, null, 4.8, 142, 70,
    ["Silk", "Velvet", "Linen"],
    "Soft scrunchies that hold securely without pulling hair.",
    ["Gentle on hair", "No metal joins"],
    { Material: "Silk blend", Pack: "3 scrunchies" }),

  P("Makeup-remover pads", "beauty", 499, 649, 4.7, 119, 45,
    ["Set of 10", "Set of 20"],
    "Reusable bamboo-velour makeup-remover rounds.",
    ["Reusable", "Includes laundry bag"],
    { Material: "Bamboo velour", Diameter: "8 cm" }),

  P("Compact mirrors", "beauty", 699, 899, 4.6, 64, 22,
    ["Gold", "Silver"],
    "A slim double-sided compact mirror.",
    ["1× and 2× mirrors", "Pocket sized"],
    { Material: "Zinc alloy, glass" }),

  P("Cosmetic pouches", "beauty", 899, null, 4.7, 77, 30,
    ["Sand", "Black"],
    "A structured zip pouch with a wipe-clean lining.",
    ["Water-resistant lining", "Smooth metal zip"],
    { Material: "Vegan leather" }),

  P("Nail files and buffer blocks", "beauty", 349, 449, 4.5, 58, 55,
    ["Set of 6"],
    "A salon-grade set of files and buffer blocks.",
    ["Four-step buffing", "Washable files"],
    { Pack: "3 files, 3 buffers" }),

  /* PET SUPPLIES */

  P("Pet grooming gloves", "pet", 699, 899, 4.6, 133, 40,
    ["One size"],
    "Gentle grooming gloves that remove loose fur.",
    ["Soft grooming tips", "Adjustable wrist strap"],
    { Material: "Silicone, breathable mesh" }),

  P("Collapsible pet bowls", "pet", 549, null, 4.7, 98, 36,
    ["Small", "Large"],
    "Fold-flat silicone bowls for food and water.",
    ["Folds flat", "Carabiner included"],
    { Material: "Food-grade silicone" }),

  P("Pet waste-bag rolls", "pet", 399, 499, 4.8, 201, 120,
    ["8 rolls", "16 rolls"],
    "Thick, leak-proof bags on easy-tear rolls.",
    ["Leak-proof", "Easy-open perforation"],
    { Material: "Plant-based film" }),

  P("Cat teaser wands", "pet", 449, null, 4.5, 67, 0,
    ["Feather", "Ribbon"],
    "A flexible wand that keeps indoor cats active.",
    ["Flexible wand", "Replaceable toys"],
    { Length: "90 cm" }),

  P("Dog tennis balls", "pet", 499, 599, 4.6, 112, 48,
    ["Set of 3", "Set of 6"],
    "Durable balls for fetch and play.",
    ["Non-abrasive felt", "Bouncy rubber core"],
    { Diameter: "6.4 cm" }),

  /* CAR ACCESSORIES */

  P("Ice scraper with brush", "car", 799, 999, 4.5, 54, 26,
    ["Black"],
    "An extendable scraper with a soft brush.",
    ["Scratch-free blade", "Insulated grip"],
    { Length: "65 – 90 cm" }),

  P("Car air fresheners", "car", 399, null, 4.4, 91, 75,
    ["Cedar", "Linen", "Citrus"],
    "Discreet vent-clip diffusers with refined scents.",
    ["Long lasting", "Adjustable intensity"],
    { Duration: "Up to 45 days" }),

  P("Car organizers", "car", 1199, 1499, 4.7, 83, 18,
    ["Back seat", "Trunk"],
    "Structured organizers that keep the cabin tidy.",
    ["Reinforced walls", "Folds flat"],
    { Material: "Oxford fabric" }),

  P("Car cleaning accessories", "car", 1299, 1599, 4.6, 61, 24,
    ["Starter kit"],
    "A kit of brushes, cloths and applicators.",
    ["Soft detailing brushes", "Microfiber towels"],
    { Pack: "7 pieces" }),

  /* FASHION & TRAVEL */

  P("Foldable shopping bags", "fashion-travel", 499, null, 4.7, 156, 85,
    ["Sand", "Black", "Olive"],
    "A lightweight tote that folds into its own pocket.",
    ["Carries up to 15 kg", "Water-resistant"],
    { Material: "Recycled nylon" }),

  P("Travel cosmetic bags", "fashion-travel", 1099, 1399, 4.8, 94, 20,
    ["Sand", "Black"],
    "A travel case with clear compartments.",
    ["Opens flat", "Water-resistant"],
    { Material: "Coated canvas" }),

  P("Socks multipacks", "fashion-travel", 799, 999, 4.6, 178, 60,
    ["S / M", "L / XL"],
    "Soft combed-cotton socks.",
    ["Cushioned sole", "Seamless toe"],
    { Pack: "5 pairs" }),

  P("Basic caps", "fashion-travel", 699, null, 4.5, 72, 5,
    ["Black", "Stone", "Navy"],
    "A clean six-panel cap in brushed cotton.",
    ["Adjustable strap", "Cotton twill"],
    { Material: "100% cotton" }),

  P("Drawstring gym bags", "fashion-travel", 599, 749, 4.5, 66, 38,
    ["Black", "Stone"],
    "A minimal drawstring bag with a zip pocket.",
    ["Zip front pocket", "Reinforced corners"],
    { Material: "Recycled polyester" }),

  /* KITCHEN & GARDEN */

  P("Silicone spatulas", "kitchen-garden", 649, 799, 4.8, 167, 44,
    ["Set of 3"],
    "Seamless silicone spatulas that are heat-safe.",
    ["Heat-safe", "Easy to clean"],
    { Material: "Food-grade silicone" }),

  P("Vegetable peelers", "kitchen-garden", 349, null, 4.6, 109, 70,
    ["Y-peeler", "Straight"],
    "A stainless peeler with a sharp swivel blade.",
    ["Sharp blade", "Comfortable grip"],
    { Material: "Stainless steel" }),

  P("Garden gloves", "kitchen-garden", 549, 699, 4.5, 59, 33,
    ["S", "M", "L"],
    "Breathable gloves for gardening.",
    ["Breathable knit", "Grippy palm"],
    { Material: "Nylon knit" }),
];

/* ── Product helpers ─────────────────────────────────────────────── */

export const getProduct = (id) =>
  PRODUCTS.find((p) => p.id === id);

export const getProductBySlug = (slug) =>
  PRODUCTS.find((p) => p.slug === slug);

export const categoryName = (id) =>
  CATEGORIES.find((c) => c.id === id)?.name || "";

export const discountPercent = (price, compareAt) =>
  compareAt && compareAt > price
    ? Math.round((1 - price / compareAt) * 100)
    : 0;

/* ── Countries & currencies ──────────────────────────────────────── */

const flagOf = (code) =>
  String.fromCodePoint(
    ...[...code].map((c) => 127397 + c.charCodeAt(0))
  );

export const COUNTRIES = [
  ["US", "United States", "USD"],
  ["GB", "United Kingdom", "GBP"],
  ["DE", "Germany", "EUR"],
  ["FR", "France", "EUR"],
  ["IT", "Italy", "EUR"],
  ["ES", "Spain", "EUR"],
  ["NL", "Netherlands", "EUR"],
  ["IE", "Ireland", "EUR"],
  ["AE", "United Arab Emirates", "AED"],
  ["SA", "Saudi Arabia", "SAR"],
  ["QA", "Qatar", "QAR"],
  ["KW", "Kuwait", "KWD"],
  ["AU", "Australia", "AUD"],
  ["CA", "Canada", "CAD"],
  ["SG", "Singapore", "SGD"],
  ["MY", "Malaysia", "MYR"],
  ["JP", "Japan", "JPY"],
  ["CN", "China", "CNY"],
  ["CH", "Switzerland", "CHF"],
  ["NZ", "New Zealand", "NZD"],
  ["HK", "Hong Kong", "HKD"],
  ["SE", "Sweden", "SEK"],
  ["ZA", "South Africa", "ZAR"],
  ["IN", "India", "INR"],
].map(([code, name, currency]) => ({
  code,
  name,
  currency,
  flag: flagOf(code),
}));

/* ── Currency formatting ─────────────────────────────────────────── */

const WHOLE = new Set(["INR", "JPY", "AED", "SAR", "QAR", "KRW"]);
const THREE = new Set(["KWD", "BHD", "OMR"]);

export const fractionDigits = (currency) =>
  WHOLE.has(currency) ? 0 : THREE.has(currency) ? 3 : 2;

/* ── Shipping zones ──────────────────────────────────────────────── */

export const SHIPPING_ZONES = {
  domestic: {
    label: "India",
    countries: ["IN"],
    freeOver: 1999,
    methods: [
      { id: "standard", name: "Standard", price: 99, days: [3, 6] },
      { id: "express", name: "Express", price: 249, days: [1, 3] },
    ],
  },

  gulf: {
    label: "Gulf",
    countries: ["AE", "SA", "QA", "KW", "BH", "OM"],
    freeOver: 7999,
    methods: [
      { id: "standard", name: "International standard", price: 899, days: [6, 10] },
      { id: "express", name: "International express", price: 1799, days: [3, 5] },
    ],
  },

  northAmerica: {
    label: "North America",
    countries: ["US", "CA"],
    freeOver: 8999,
    methods: [
      { id: "standard", name: "International standard", price: 1199, days: [7, 12] },
      { id: "express", name: "International express", price: 2499, days: [3, 6] },
    ],
  },

  europe: {
    label: "Europe & UK",
    countries: ["GB", "DE", "FR", "IT", "ES", "NL", "IE", "BE", "AT", "PT", "SE", "CH", "DK", "FI", "NO"],
    freeOver: 8999,
    methods: [
      { id: "standard", name: "International standard", price: 1099, days: [7, 12] },
      { id: "express", name: "International express", price: 2299, days: [3, 6] },
    ],
  },

  asiaPacific: {
    label: "Asia Pacific",
    countries: ["AU", "NZ", "SG", "MY", "JP", "CN", "HK"],
    freeOver: 7999,
    methods: [
      { id: "standard", name: "International standard", price: 999, days: [6, 11] },
      { id: "express", name: "International express", price: 2099, days: [3, 6] },
    ],
  },

  rest: {
    label: "International",
    countries: [],
    freeOver: 9999,
    methods: [
      { id: "standard", name: "International standard", price: 1499, days: [10, 18] },
      { id: "express", name: "International express", price: 2999, days: [5, 8] },
    ],
  },
};

export const getZone = (country) =>
  Object.values(SHIPPING_ZONES).find((z) =>
    z.countries.includes(country)
  ) || SHIPPING_ZONES.rest;

/* ── Tax rules ───────────────────────────────────────────────────── */

export const TAX_RULES = {
  IN: { rate: 0.18, label: "GST", included: true },
  AE: { rate: 0.05, label: "VAT" },
  SA: { rate: 0.15, label: "VAT" },
  GB: { rate: 0.2, label: "VAT" },
  DE: { rate: 0.19, label: "VAT" },
  FR: { rate: 0.2, label: "VAT" },
  IT: { rate: 0.22, label: "VAT" },
  ES: { rate: 0.21, label: "VAT" },
  NL: { rate: 0.21, label: "VAT" },
  IE: { rate: 0.23, label: "VAT" },
  AU: { rate: 0.1, label: "GST" },
  NZ: { rate: 0.15, label: "GST" },
  SG: { rate: 0.09, label: "GST" },
  JP: { rate: 0.1, label: "Consumption tax" },
  CH: { rate: 0.081, label: "VAT" },
};

/* ── Return policy ───────────────────────────────────────────────── */

export const RETURN_POLICY = [
  "Returns are accepted within 30 days of delivery for unused items in original packaging.",
  "Refunds are issued to the original payment method within 5–10 business days after we receive your return.",
  "Hygiene items (makeup sponges, makeup-remover pads) can only be returned if unopened.",
];