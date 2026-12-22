import { useCallback, useEffect, useMemo, useState } from "react";
import "./Admin.css";

// Set VITE_API_URL in the FRONTEND project root .env file (same folder as package.json).
// Example: VITE_API_URL=http://127.0.0.1:5000
const API = String(import.meta.env.VITE_API_URL || "http://127.0.0.1:5000")
  .trim()
  .replace(/^["']|["']$/g, "")
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");

console.log("LUXOVIA API URL:", API);

// Read as text first so HTML error pages produce a useful message,
// instead of the confusing "Unexpected token '<'" JSON error.
async function readApiResponse(response) {
  const raw = await response.text();
  let data;

  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    const preview = raw.slice(0, 160).replace(/\\s+/g, " ");
    throw new Error(
      `The API returned HTML or invalid JSON (HTTP ${response.status}). ` +
      `Check that VITE_API_URL points to the backend, not the Vite frontend. ` +
      `Response: ${preview}`
    );
  }

  if (!response.ok) {
    throw new Error(data.message || `API request failed (HTTP ${response.status}).`);
  }

  return data;
}

const CATEGORIES = [
  { id: "home-cleaning", name: "Home & Cleaning" },
  { id: "beauty", name: "Beauty & Accessories" },
  { id: "pet", name: "Pet Supplies" },
  { id: "car", name: "Car Accessories" },
  { id: "fashion-travel", name: "Fashion & Travel" },
  { id: "kitchen-garden", name: "Kitchen & Garden" },
];

const initialForm = {
  name: "",
  description: "",
  category: "home-cleaning",
  brand: "",
  price: "",
  originalPrice: "",
  offerPrice: "",
  stock: "",
  variants: "",
  features: "",
  isFeatured: false,
};

function getImageUrl(image) {
  if (!image) return "";

  if (image.startsWith("http://") || image.startsWith("https://")) {
    return image;
  }

  if (image.startsWith("blob:")) return image;

  return `${API}${image.startsWith("/") ? "" : "/"}${image}`;
}

function Icon({ name, size = 20 }) {
  const icons = {
    dashboard: "M3 3h8v8H3z M13 3h8v5h-8z M13 10h8v11h-8z M3 13h8v8H3z",
    products: "M3 7h18l-2 13H5L3 7z M3 7l2-4h14l2 4 M9 11v5 M15 11v5",
    plus: "M12 5v14 M5 12h14",
    search: "M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16z M21 21l-4.4-4.4",
    image: "M3 5h18v14H3z M8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4 M3 16l5-5 4 4 3-3 6 6",
    box: "M3 7l9-4 9 4-9 5-9-5z M3 7v10l9 4 9-4V7 M12 12v9",
    menu: "M4 6h16 M4 12h16 M4 18h16",
    close: "M18 6 6 18 M6 6l12 12",
    arrow: "M5 12h14 M13 6l6 6-6 6",
    upload: "M12 16V4 M7 9l5-5 5 5 M4 16v4h16v-4",
    check: "M20 6 9 17l-5-5",
    refresh: "M20 7v5h-5 M4 17v-5h5 M5.6 9a7 7 0 0 1 12-2L20 12 M4 12l2.4 5a7 7 0 0 0 12-2",
    trash: "M3 6h18 M8 6V4h8v2 M19 6l-1 14H6L5 6 M10 11v5 M14 11v5",
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name] || icons.box} />
    </svg>
  );
}

export default function Admin() {
  const [activePage, setActivePage] = useState("dashboard");
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState("checking");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [images, setImages] = useState([]);
  const [previews, setPreviews] = useState([]);

  const loadProducts = useCallback(async () => {
    if (!API) {
      setError("VITE_API_URL is missing. Configure your backend URL in the frontend .env file.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API}/api/products`, {
        method: "GET",
        headers: { Accept: "application/json" },
      });

      const data = await readApiResponse(response);

      setProducts(Array.isArray(data.products) ? data.products : []);
      setConnectionStatus("connected");
    } catch (err) {
      console.error("Load products error:", err);
      setConnectionStatus("disconnected");
      setError(
        err instanceof TypeError
          ? `Cannot connect to ${API}. Start the backend server and confirm that it is listening on port 5000.`
          : err.message || "Unable to connect to the backend."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    return () => {
      previews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previews]);

  const stats = useMemo(() => {
    return {
      total: products.length,
      active: products.filter((p) => p.isActive !== false).length,
      featured: products.filter((p) => p.isFeatured).length,
      stock: products.reduce((sum, p) => sum + Number(p.stock || 0), 0),
      outOfStock: products.filter((p) => Number(p.stock || 0) <= 0).length,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch =
        product.name?.toLowerCase().includes(search.toLowerCase()) ||
        product.brand?.toLowerCase().includes(search.toLowerCase());

      const matchesCategory =
        filterCategory === "all" ||
        product.category === filterCategory;

      return matchesSearch && matchesCategory;
    });
  }, [products, search, filterCategory]);

  const updateField = (e) => {
    const { name, value, type, checked } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleImageChange = (e) => {
    const selected = Array.from(e.target.files || []);

    if (!selected.length) return;

    const validImages = selected.filter((file) =>
      file.type.startsWith("image/")
    );

    if (validImages.length !== selected.length) {
      setError("Please select image files only.");
      return;
    }

    if (images.length + validImages.length > 10) {
      setError("You can upload a maximum of 10 images.");
      return;
    }

    const nextImages = [...images, ...validImages];
    const nextPreviews = [
      ...previews,
      ...validImages.map((file) => URL.createObjectURL(file)),
    ];

    setImages(nextImages);
    setPreviews(nextPreviews);
    setError("");

    e.target.value = "";
  };

  const removeImage = (index) => {
    URL.revokeObjectURL(previews[index]);

    setImages((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    setForm(initialForm);
    setImages([]);
    setPreviews([]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!API) {
      setError("Please configure VITE_API_URL first.");
      return;
    }

    if (!form.name.trim() || !form.description.trim() || form.price === "") {
      setError("Please complete all required fields.");
      return;
    }

    if (Number(form.price) < 0 || Number(form.stock || 0) < 0) {
      setError("Price and stock cannot be negative.");
      return;
    }

    if (form.originalPrice && Number(form.originalPrice) < 0) {
      setError("Original price cannot be negative.");
      return;
    }

    if (form.offerPrice && Number(form.offerPrice) < 0) {
      setError("Offer price cannot be negative.");
      return;
    }

    if (
      form.offerPrice &&
      Number(form.offerPrice) > 0 &&
      Number(form.offerPrice) > Number(form.price)
    ) {
      setError("Offer price should not be greater than the regular price.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const formData = new FormData();

      formData.append("name", form.name.trim());
      formData.append("description", form.description.trim());
      formData.append("category", form.category);
      formData.append("brand", form.brand);
      formData.append("price", form.price);
      formData.append("originalPrice", form.originalPrice || "0");
      formData.append("offerPrice", form.offerPrice || "0");
      formData.append("stock", form.stock || "0");
      formData.append("isFeatured", String(form.isFeatured));

      form.variants
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean)
        .forEach((variant) => formData.append("variants", variant));

      form.features
        .split("\n")
        .map((v) => v.trim())
        .filter(Boolean)
        .forEach((feature) => formData.append("features", feature));

      images.forEach((image) => {
        formData.append("images", image);
      });

      const response = await fetch(`${API}/api/products`, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: formData,
      });

      const data = await readApiResponse(response);

      setConnectionStatus("connected");
      setSuccess(data.message || "Product successfully added to MongoDB!");

      resetForm();

      await loadProducts();

      setActivePage("products");

    } catch (err) {
      console.error("Create product error:", err);
      if (err instanceof TypeError) setConnectionStatus("disconnected");
      setError(
        err instanceof TypeError
          ? `Cannot connect to ${API}. Make sure the backend is running and CORS allows this frontend origin.`
          : err.message || "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  };

  const showAddProduct = () => {
    setActivePage("add");
    setError("");
    setSuccess("");
    setSidebarOpen(false);
  };

  const showProducts = () => {
    setActivePage("products");
    setError("");
    setSidebarOpen(false);
  };

  const showDashboard = () => {
    setActivePage("dashboard");
    setError("");
    setSidebarOpen(false);
  };

  const categoryLabel = (id) =>
    CATEGORIES.find((c) => c.id === id)?.name || id || "Uncategorised";

  return (
    <div className="lx-admin">

      {sidebarOpen && (
        <button
          className="lx-admin-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        />
      )}

      <aside className={`lx-admin-sidebar ${sidebarOpen ? "is-open" : ""}`}>

        <div className="lx-admin-brand">
          <div className="lx-admin-brand-mark">L</div>
          <div>
            <h2>LUXOVIA</h2>
            <span>ADMINISTRATION</span>
          </div>

          <button
            className="lx-admin-mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="lx-admin-nav-label">MAIN MENU</div>

        <nav className="lx-admin-nav">

          <button
            className={activePage === "dashboard" ? "active" : ""}
            onClick={showDashboard}
          >
            <Icon name="dashboard" />
            <span>Dashboard</span>
          </button>

          <button
            className={activePage === "products" ? "active" : ""}
            onClick={showProducts}
          >
            <Icon name="products" />
            <span>All Products</span>
            <small>{products.length}</small>
          </button>

          <button
            className={activePage === "add" ? "active" : ""}
            onClick={showAddProduct}
          >
            <Icon name="plus" />
            <span>Add Product</span>
          </button>

        </nav>

        <div className="lx-admin-sidebar-bottom">
          <div className="lx-admin-profile">
            <div className="lx-admin-avatar">A</div>
            <div>
              <strong>Administrator</strong>
              <span>LUXOVIA Store</span>
            </div>
          </div>

          <button
            className="lx-admin-view-site"
            onClick={() => {
              window.location.hash = "/";
            }}
          >
            <Icon name="arrow" size={17} />
            View Website
          </button>
        </div>

      </aside>


      <section className="lx-admin-main">

        <header className="lx-admin-topbar">

          <div className="lx-admin-top-left">
            <button
              className="lx-admin-menu-toggle"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Icon name="menu" />
            </button>

            <div>
              <span className="lx-admin-breadcrumb">LUXOVIA / ADMIN</span>
              <h1>
                {activePage === "dashboard"
                  ? "Dashboard"
                  : activePage === "products"
                  ? "Products"
                  : "Add New Product"}
              </h1>
            </div>
          </div>

          <div className="lx-admin-top-right">
            <span className={`lx-admin-status ${connectionStatus === "disconnected" ? "is-disconnected" : ""}`}>
              <i />
              {connectionStatus === "checking"
                ? "Checking Store..."
                : connectionStatus === "connected"
                ? "Store Connected"
                : "Store Disconnected"}
            </span>

            <div className="lx-admin-top-avatar">A</div>
          </div>

        </header>


        <div className="lx-admin-content">

          {error && (
            <div className="lx-admin-alert error">
              {error}
              <button onClick={() => setError("")}>
                <Icon name="close" size={16} />
              </button>
            </div>
          )}

          {success && (
            <div className="lx-admin-alert success">
              <Icon name="check" size={18} />
              {success}
              <button onClick={() => setSuccess("")}>
                <Icon name="close" size={16} />
              </button>
            </div>
          )}


          {/* DASHBOARD */}

          {activePage === "dashboard" && (
            <>

              <div className="lx-admin-welcome">
                <div>
                  <span>STORE OVERVIEW</span>
                  <h2>Welcome back, Administrator.</h2>
                  <p>
                    Manage your products and keep your LUXOVIA store updated.
                  </p>
                </div>

                <button onClick={showAddProduct}>
                  <Icon name="plus" size={17} />
                  Add New Product
                </button>
              </div>


              <div className="lx-admin-stats">

                <div className="lx-admin-stat">
                  <div className="lx-admin-stat-icon purple">
                    <Icon name="products" />
                  </div>
                  <span>Total Products</span>
                  <strong>{stats.total}</strong>
                  <small>Products in catalogue</small>
                </div>

                <div className="lx-admin-stat">
                  <div className="lx-admin-stat-icon green">
                    <Icon name="check" />
                  </div>
                  <span>Active Products</span>
                  <strong>{stats.active}</strong>
                  <small>Available catalogue entries</small>
                </div>

                <div className="lx-admin-stat">
                  <div className="lx-admin-stat-icon gold">
                    <Icon name="box" />
                  </div>
                  <span>Total Inventory</span>
                  <strong>{stats.stock}</strong>
                  <small>Units in stock</small>
                </div>

                <div className="lx-admin-stat">
                  <div className="lx-admin-stat-icon red">
                    <Icon name="image" />
                  </div>
                  <span>Out of Stock</span>
                  <strong>{stats.outOfStock}</strong>
                  <small>Products needing restock</small>
                </div>

              </div>


              <div className="lx-admin-section-heading">
                <div>
                  <h2>Recently Added Products</h2>
                  <p>Your latest products from MongoDB.</p>
                </div>

                <button onClick={showProducts}>
                  View All <Icon name="arrow" size={16} />
                </button>
              </div>


              <ProductTable
                products={products.slice(0, 5)}
                loading={loading}
                categoryLabel={categoryLabel}
              />

            </>
          )}


          {/* ALL PRODUCTS */}

          {activePage === "products" && (
            <>

              <div className="lx-admin-page-intro">
                <div>
                  <h2>Product Management</h2>
                  <p>Manage and monitor your complete product catalogue.</p>
                </div>

                <button onClick={showAddProduct}>
                  <Icon name="plus" size={17} />
                  Add Product
                </button>
              </div>


              <div className="lx-admin-filter-bar">

                <div className="lx-admin-search">
                  <Icon name="search" size={18} />
                  <input
                    type="text"
                    placeholder="Search products or brands..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                >
                  <option value="all">All Categories</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <button
                  className="lx-admin-refresh"
                  onClick={loadProducts}
                  title="Refresh products"
                >
                  <Icon name="refresh" size={18} />
                </button>

              </div>


              <ProductTable
                products={filteredProducts}
                loading={loading}
                categoryLabel={categoryLabel}
              />

            </>
          )}


          {/* ADD PRODUCT */}

          {activePage === "add" && (
            <>

              <div className="lx-admin-page-intro">
                <div>
                  <h2>Create New Product</h2>
                  <p>
                    Add a product to your LUXOVIA online store.
                  </p>
                </div>

                <button
                  className="lx-admin-secondary"
                  onClick={showProducts}
                >
                  Back to Products
                </button>
              </div>


              <form
                className="lx-admin-form"
                onSubmit={handleSubmit}
              >

                <div className="lx-admin-form-layout">

                  <div className="lx-admin-form-main">

                    <div className="lx-admin-card">

                      <div className="lx-admin-card-heading">
                        <div>
                          <h3>General Information</h3>
                          <p>Enter the basic details of your product.</p>
                        </div>
                      </div>


                      <div className="lx-admin-field">
                        <label>Product Name <b>*</b></label>
                        <input
                          name="name"
                          value={form.name}
                          onChange={updateField}
                          placeholder="Enter product name"
                          required
                        />
                      </div>


                      <div className="lx-admin-field">
                        <label>Description <b>*</b></label>
                        <textarea
                          name="description"
                          value={form.description}
                          onChange={updateField}
                          placeholder="Describe your product..."
                          rows="6"
                          required
                        />
                      </div>


                      <div className="lx-admin-two-fields">

                        <div className="lx-admin-field">
                          <label>Category <b>*</b></label>
                          <select
                            name="category"
                            value={form.category}
                            onChange={updateField}
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="lx-admin-field">
                          <label>Brand</label>
                          <input
                            name="brand"
                            value={form.brand}
                            onChange={updateField}
                            placeholder="Enter brand name"
                          />
                        </div>

                      </div>

                    </div>


                    <div className="lx-admin-card">

                      <div className="lx-admin-card-heading">
                        <div>
                          <h3>Product Images</h3>
                          <p>
                            Upload up to 10 product images.
                          </p>
                        </div>
                        <span>{images.length}/10</span>
                      </div>


                      <label className="lx-admin-upload">

                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleImageChange}
                          disabled={images.length >= 10}
                        />

                        <div className="lx-admin-upload-icon">
                          <Icon name="upload" size={25} />
                        </div>

                        <strong>Click to upload images</strong>
                        <span>PNG, JPG, WEBP supported · Maximum 10 images</span>

                      </label>


                      {previews.length > 0 && (
                        <div className="lx-admin-image-grid">

                          {previews.map((src, index) => (
                            <div
                              className="lx-admin-image-preview"
                              key={`${src}-${index}`}
                            >
                              <img src={src} alt={`Product ${index + 1}`} />

                              {index === 0 && (
                                <span className="lx-admin-primary-image">
                                  Main
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() => removeImage(index)}
                                aria-label="Remove image"
                              >
                                <Icon name="trash" size={15} />
                              </button>
                            </div>
                          ))}

                        </div>
                      )}

                    </div>


                    <div className="lx-admin-card">

                      <div className="lx-admin-card-heading">
                        <div>
                          <h3>Pricing Information</h3>
                          <p>Set your product selling price and offer.</p>
                        </div>
                      </div>


                      <div className="lx-admin-three-fields">

                        <div className="lx-admin-field">
                          <label>Regular Price (₹) <b>*</b></label>
                          <input
                            type="number"
                            name="price"
                            min="0"
                            step="0.01"
                            value={form.price}
                            onChange={updateField}
                            placeholder="999"
                            required
                          />
                        </div>

                        <div className="lx-admin-field">
                          <label>Original Price (₹)</label>
                          <input
                            type="number"
                            name="originalPrice"
                            min="0"
                            step="0.01"
                            value={form.originalPrice}
                            onChange={updateField}
                            placeholder="1299"
                          />
                        </div>

                        <div className="lx-admin-field">
                          <label>Offer Price (₹)</label>
                          <input
                            type="number"
                            name="offerPrice"
                            min="0"
                            step="0.01"
                            value={form.offerPrice}
                            onChange={updateField}
                            placeholder="799"
                          />
                        </div>

                      </div>

                      <div className="lx-admin-hint">
                        The shop uses the offer price when it is greater than zero; otherwise it uses the regular price.
                      </div>

                    </div>


                    <div className="lx-admin-card">

                      <div className="lx-admin-card-heading">
                        <div>
                          <h3>Additional Information</h3>
                          <p>Variants and product features.</p>
                        </div>
                      </div>


                      <div className="lx-admin-field">
                        <label>Product Variants</label>
                        <input
                          name="variants"
                          value={form.variants}
                          onChange={updateField}
                          placeholder="Small, Medium, Large"
                        />
                        <small>Separate variants using commas.</small>
                      </div>


                      <div className="lx-admin-field">
                        <label>Product Features</label>
                        <textarea
                          name="features"
                          value={form.features}
                          onChange={updateField}
                          placeholder={"Premium quality\nDurable material\nEasy to use"}
                          rows="4"
                        />
                        <small>Enter one feature per line.</small>
                      </div>

                    </div>

                  </div>


                  <div className="lx-admin-form-side">

                    <div className="lx-admin-card">

                      <div className="lx-admin-card-heading">
                        <div>
                          <h3>Inventory</h3>
                          <p>Manage product availability.</p>
                        </div>
                      </div>


                      <div className="lx-admin-field">
                        <label>Stock Quantity</label>
                        <input
                          type="number"
                          name="stock"
                          min="0"
                          value={form.stock}
                          onChange={updateField}
                          placeholder="100"
                        />
                      </div>

                    </div>


                    <div className="lx-admin-card">

                      <div className="lx-admin-card-heading">
                        <div>
                          <h3>Product Visibility</h3>
                          <p>Choose product placement.</p>
                        </div>
                      </div>


                      <label className="lx-admin-checkbox">
                        <input
                          type="checkbox"
                          name="isFeatured"
                          checked={form.isFeatured}
                          onChange={updateField}
                        />

                        <span>
                          <strong>Featured Product</strong>
                          <small>
                            Highlight this product in your store.
                          </small>
                        </span>
                      </label>

                    </div>


                    <div className="lx-admin-preview-card">
                      <span>LIVE PREVIEW</span>

                      <div className="lx-admin-preview-image">
                        {previews[0] ? (
                          <img src={previews[0]} alt="Preview" />
                        ) : (
                          <Icon name="image" size={34} />
                        )}
                      </div>

                      <h3>{form.name || "Your Product Name"}</h3>

                      <p>
                        {form.category
                          ? categoryLabel(form.category)
                          : "Product category"}
                      </p>

                      <strong>
                        ₹{Number(
                          form.offerPrice > 0
                            ? form.offerPrice
                            : form.price || 0
                        ).toLocaleString("en-IN")}
                      </strong>

                    </div>

                  </div>

                </div>


                <div className="lx-admin-form-actions">

                  <button
                    type="button"
                    className="lx-admin-secondary"
                    onClick={resetForm}
                    disabled={saving}
                  >
                    Reset Form
                  </button>

                  <button
                    type="submit"
                    className="lx-admin-submit"
                    disabled={saving}
                  >
                    {saving ? "Saving Product..." : "Publish Product"}
                    {!saving && <Icon name="arrow" size={17} />}
                  </button>

                </div>

              </form>

            </>

          )}

        </div>

      </section>

    </div>
  );
}


/* =========================================================
   REUSABLE PRODUCT TABLE
========================================================= */

function ProductTable({ products, loading, categoryLabel }) {
  return (
    <div className="lx-admin-table-card">

      <div className="lx-admin-table-wrap">

        <table className="lx-admin-table">

          <thead>
            <tr>
              <th>PRODUCT</th>
              <th>CATEGORY</th>
              <th>PRICE</th>
              <th>STOCK</th>
              <th>STATUS</th>
            </tr>
          </thead>

          <tbody>

            {loading ? (
              <tr>
                <td colSpan="5" className="lx-admin-table-empty">
                  Loading products from MongoDB...
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan="5" className="lx-admin-table-empty">
                  No products found.
                </td>
              </tr>
            ) : (
              products.map((product) => {

                const image = product.images?.[0];
                const price =
                  Number(product.offerPrice) > 0
                    ? product.offerPrice
                    : product.price;

                const stock = Number(product.stock || 0);

                return (
                  <tr key={product._id}>

                    <td>
                      <div className="lx-admin-product-cell">

                        <div className="lx-admin-product-image">
                          {image ? (
                            <img
                              src={getImageUrl(image)}
                              alt={product.name}
                            />
                          ) : (
                            <Icon name="image" />
                          )}
                        </div>

                        <div>
                          <strong>{product.name}</strong>
                          <small>{product.brand || "No brand"}</small>
                        </div>

                      </div>
                    </td>

                    <td>
                      <span className="lx-admin-category">
                        {categoryLabel(product.category)}
                      </span>
                    </td>

                    <td>
                      <strong>
                        ₹{Number(price || 0).toLocaleString("en-IN")}
                      </strong>
                    </td>

                    <td>
                      <span className={stock <= 0 ? "stock-out" : stock <= 8 ? "stock-low" : "stock-good"}>
                        {stock}
                      </span>
                    </td>

                    <td>
                      <span className={`lx-admin-badge ${stock > 0 ? "available" : "unavailable"}`}>
                        {stock > 0 ? "In Stock" : "Out of Stock"}
                      </span>
                    </td>

                  </tr>
                );
              })
            )}

          </tbody>

        </table>

      </div>

      <div className="lx-admin-table-footer">
        Showing {loading ? 0 : products.length} products
      </div>

    </div>
  );
}
