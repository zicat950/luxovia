import { useCallback, useEffect, useMemo, useState } from "react";
import "./Admin.css";

// Backend API URL
const API = "https://luxovia.onrender.com";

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

  if (response.status === 401) {
    localStorage.removeItem("adminToken");
    window.dispatchEvent(new Event("luxovia-admin-unauthorized"));
    throw new Error(data.message || "Your admin session has expired. Please log in again.");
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
  const [token, setToken] = useState(() => localStorage.getItem("adminToken") || "");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [adminName, setAdminName] = useState(() => localStorage.getItem("adminName") || "Administrator");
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
  const [editingProductId, setEditingProductId] = useState("");
  const [existingImages, setExistingImages] = useState([]);
  const [offerForm, setOfferForm] = useState({ name: "", description: "", category: "home-cleaning", brand: "", originalPrice: "", offerPrice: "", stock: "", startAt: "", endAt: "" });
  const [offerImages, setOfferImages] = useState([]);
  const [offerPreviews, setOfferPreviews] = useState([]);
  // Order management state
  const [orders, setOrders] = useState([]);
  const [pendingBankTransfers, setPendingBankTransfers] = useState([]);
  const [verifyingBankOrderId, setVerifyingBankOrderId] = useState("");
  const [orderStats, setOrderStats] = useState(null);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderFilter, setOrderFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [updatingOrderId, setUpdatingOrderId] = useState("");
  const [trackingForm, setTrackingForm] = useState({
    orderStatus: "confirmed",
    courierName: "",
    trackingNumber: "",
    trackingUrl: "",
    estimatedDelivery: "",
    note: "",
  });
  const [savingTracking, setSavingTracking] = useState(false);
  // Customer management state
  const [customers, setCustomers] = useState([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");

  const ORDER_STATUSES = ["placed", "confirmed", "processing", "shipped", "out_for_delivery", "delivered", "cancelled"];
  const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"];

  const formatMoney = (amount, currency = "INR") => {
    try {
      return new Intl.NumberFormat("en-IN", { style: "currency", currency: String(currency || "INR").toUpperCase(), maximumFractionDigits: 2 }).format(Number(amount || 0));
    } catch {
      return `${currency || "INR"} ${Number(amount || 0).toLocaleString("en-IN")}`;
    }
  };

  const prettyStatus = (value = "") => String(value).replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());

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

  const loadOrders = useCallback(async () => {
    if (!token) return;
    setOrdersLoading(true);
    try {
      const headers = { Accept: "application/json", Authorization: `Bearer ${token}` };
      const [ordersResponse, statsResponse, bankResponse] = await Promise.all([
        fetch(`${API}/api/orders/admin/all`, { headers }),
        fetch(`${API}/api/orders/admin/dashboard`, { headers }),
        fetch(`${API}/api/orders/admin/bank-transfers/pending`, { headers }),
      ]);
      const [ordersData, statsData, bankData] = await Promise.all([
        readApiResponse(ordersResponse),
        readApiResponse(statsResponse),
        readApiResponse(bankResponse),
      ]);
      setOrders(Array.isArray(ordersData.orders) ? ordersData.orders : []);
      setPendingBankTransfers(Array.isArray(bankData.orders) ? bankData.orders : []);
      setOrderStats(statsData.stats || statsData);
      setConnectionStatus("connected");
    } catch (err) {
      console.error("Load orders error:", err);
      setError(err.message || "Unable to load orders. Check the admin order API routes.");
    } finally {
      setOrdersLoading(false);
    }
  }, [token]);

  const loadCustomers = useCallback(async () => {
    if (!token) return;
    setCustomersLoading(true);
    setError("");
    try {
      const response = await fetch(`${API}/api/admin/customers`, {
        method: "GET",
        headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      });
      const data = await readApiResponse(response);
      setCustomers(Array.isArray(data.customers) ? data.customers : []);
      setConnectionStatus("connected");
    } catch (err) {
      console.error("Load customers error:", err);
      setError(err.message || "Unable to load customers.");
    } finally {
      setCustomersLoading(false);
    }
  }, [token]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((customer) =>
      [customer.name, customer.email, customer.phone]
        .some((value) => String(value || "").toLowerCase().includes(q))
    );
  }, [customers, customerSearch]);

  const changeOrderStatus = async (orderId, orderStatus) => {
    setUpdatingOrderId(orderId);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(`${API}/api/orders/admin/status/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ orderStatus }),
      });
      const data = await readApiResponse(response);
      setSuccess(data.message || "Order status updated successfully.");
      await loadOrders();
      if (selectedOrder?._id === orderId) {
        setSelectedOrder((current) => current ? { ...current, orderStatus } : current);
      }
    } catch (err) {
      setError(err.message || "Unable to update order status.");
    } finally {
      setUpdatingOrderId("");
    }
  };

  const openOrderDetails = (order) => {
    setSelectedOrder(order);
    setTrackingForm({
      orderStatus: order.orderStatus || "placed",
      courierName: order.courierName || "",
      trackingNumber: order.trackingNumber || "",
      trackingUrl: order.trackingUrl || "",
      estimatedDelivery: order.estimatedDelivery
        ? new Date(order.estimatedDelivery).toISOString().slice(0, 10)
        : "",
      note: "",
    });
    setError("");
    setSuccess("");
  };

  const updateTrackingField = (event) => {
    const { name, value } = event.target;
    setTrackingForm((current) => ({ ...current, [name]: value }));
  };

  const saveOrderTracking = async (event) => {
    event.preventDefault();
    if (!selectedOrder?._id) return;

    setSavingTracking(true);
    setUpdatingOrderId(selectedOrder._id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API}/api/orders/admin/status/${selectedOrder._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          orderStatus: trackingForm.orderStatus,
          courierName: trackingForm.courierName.trim(),
          trackingNumber: trackingForm.trackingNumber.trim(),
          trackingUrl: trackingForm.trackingUrl.trim(),
          estimatedDelivery: trackingForm.estimatedDelivery || null,
          note: trackingForm.note.trim(),
        }),
      });

      const data = await readApiResponse(response);
      setSuccess(data.message || "Order tracking updated successfully.");
      await loadOrders();

      const updatedOrder = data.order || {
        ...selectedOrder,
        ...trackingForm,
        estimatedDelivery: trackingForm.estimatedDelivery || null,
      };
      setSelectedOrder(updatedOrder);
      setTrackingForm((current) => ({ ...current, note: "" }));
    } catch (err) {
      console.error("Save order tracking error:", err);
      setError(err.message || "Unable to save order tracking details.");
    } finally {
      setSavingTracking(false);
      setUpdatingOrderId("");
    }
  };

  const verifyBankTransfer = async (orderId) => {
    if (!window.confirm("Have you checked your bank account and confirmed that this payment was received?")) return;
    setVerifyingBankOrderId(orderId);
    setError(""); setSuccess("");
    try {
      const response = await fetch(`${API}/api/orders/admin/bank-transfers/${orderId}/verify`, {
        method: "PUT",
        headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      });
      const data = await readApiResponse(response);
      setSuccess(data.message || "Bank transfer verified.");
      await loadOrders();
    } catch (err) {
      setError(err.message || "Unable to verify bank transfer.");
    } finally {
      setVerifyingBankOrderId("");
    }
  };

  const filteredOrders = useMemo(() => orders.filter((order) => {
    const q = orderSearch.trim().toLowerCase();
    const matchesSearch = !q || [order.orderNumber, order.customer?.name, order.customer?.email, order.customer?.phone].some((v) => String(v || "").toLowerCase().includes(q));
    const matchesFilter = orderFilter === "all" || order.orderStatus === orderFilter;
    return matchesSearch && matchesFilter;
  }), [orders, orderSearch, orderFilter]);

  useEffect(() => {
    if (token) loadProducts();
    else setLoading(false);
  }, [token, loadProducts]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setToken("");
      setAdminName("Administrator");
      setLoginError("Your session expired. Please log in again.");
    };
    window.addEventListener("luxovia-admin-unauthorized", handleUnauthorized);
    return () => window.removeEventListener("luxovia-admin-unauthorized", handleUnauthorized);
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError("");
    try {
      const response = await fetch(`${API}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
      });
      const data = await readApiResponse(response);
      if (!data.token) throw new Error("Login response did not include a token.");
      localStorage.setItem("adminToken", data.token);
      localStorage.setItem("adminName", data.admin?.name || "Administrator");
      setAdminName(data.admin?.name || "Administrator");
      setToken(data.token);
      setLoginPassword("");
    } catch (err) {
      setLoginError(err.message || "Unable to log in. Check your email and password.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("adminToken");
    localStorage.removeItem("adminName");
    setToken("");
    setAdminName("Administrator");
    setProducts([]);
    setLoginEmail("");
    setLoginPassword("");
    setLoginError("");
  };

  useEffect(() => {
    return () => {
      previews.forEach((url) => URL.revokeObjectURL(url));
      offerPreviews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previews, offerPreviews]);

  const stats = useMemo(() => {
    return {
      total: products.length,
      active: products.filter((p) => p.isActive !== false).length,
      featured: products.filter((p) => p.isFeatured).length,
      stock: products.reduce((sum, p) => sum + Number(p.stock || 0), 0),
      outOfStock: products.filter((p) => Number(p.stock || 0) <= 0).length,
    };
  }, [products]);

  const offers = useMemo(() => products.filter((p) => p.isOffer === true), [products]);
  const offerDiscount = offerForm.originalPrice && Number(offerForm.originalPrice) > 0
    ? Math.max(0, Math.round((1 - Number(offerForm.offerPrice || 0) / Number(offerForm.originalPrice)) * 100))
    : 0;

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

    const validImages = selected.filter((file) => file.type.startsWith("image/"));
    if (validImages.length !== selected.length) {
      setError("Please select image files only.");
      return;
    }

    if (existingImages.length + images.length + validImages.length > 10) {
      setError("You can upload a maximum of 10 images in total.");
      return;
    }

    setImages((prev) => [...prev, ...validImages]);
    setPreviews((prev) => [...prev, ...validImages.map((file) => URL.createObjectURL(file))]);
    setError("");
    e.target.value = "";
  };

  const removeImage = (index) => {
    if (index < existingImages.length) {
      setExistingImages((prev) => prev.filter((_, i) => i !== index));
    } else {
      const newImageIndex = index - existingImages.length;
      const previewUrl = previews[index];
      if (previewUrl?.startsWith("blob:")) URL.revokeObjectURL(previewUrl);
      setImages((prev) => prev.filter((_, i) => i !== newImageIndex));
    }
    setPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    previews.forEach((url) => { if (url.startsWith("blob:")) URL.revokeObjectURL(url); });
    setForm(initialForm);
    setImages([]);
    setPreviews([]);
    setExistingImages([]);
    setEditingProductId("");
  };

  const handleEditProduct = (product) => {
    const productImages = Array.isArray(product.images) ? product.images : [];
    setEditingProductId(product._id);
    setExistingImages(productImages);
    setImages([]);
    setPreviews(productImages.map((image) => getImageUrl(image)));
    setForm({
      name: product.name || "",
      description: product.description || "",
      category: product.category || "home-cleaning",
      brand: product.brand || "",
      price: String(product.price ?? ""),
      originalPrice: String(product.originalPrice ?? ""),
      offerPrice: String(product.offerPrice ?? ""),
      stock: String(product.stock ?? ""),
      variants: Array.isArray(product.variants) ? product.variants.join(", ") : "",
      features: Array.isArray(product.features) ? product.features.join("\n") : "",
      isFeatured: Boolean(product.isFeatured),
    });
    setError("");
    setSuccess("");
    setActivePage("edit");
    setSidebarOpen(false);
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

      images.forEach((image) => formData.append("images", image));
      if (editingProductId) {
        formData.append("existingImages", JSON.stringify(existingImages));
      }

      const response = await fetch(
        editingProductId ? `${API}/api/products/${editingProductId}` : `${API}/api/products`,
        {
          method: editingProductId ? "PUT" : "POST",
          headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
          body: formData,
        }
      );

      const data = await readApiResponse(response);

      setConnectionStatus("connected");
      setSuccess(data.message || (editingProductId ? "Product updated successfully!" : "Product successfully added to MongoDB!"));

      resetForm();

      await loadProducts();

      setActivePage("products");

    } catch (err) {
      console.error(editingProductId ? "Update product error:" : "Create product error:", err);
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

  const updateOfferField = (e) => {
    const { name, value } = e.target;
    setOfferForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleOfferImageChange = (e) => {
    const selected = Array.from(e.target.files || []).filter((file) => file.type.startsWith("image/"));
    if (offerImages.length + selected.length > 10) { setError("You can upload a maximum of 10 offer images."); return; }
    setOfferImages((prev) => [...prev, ...selected]);
    setOfferPreviews((prev) => [...prev, ...selected.map((file) => URL.createObjectURL(file))]);
    e.target.value = "";
  };

  const resetOfferForm = () => {
    offerPreviews.forEach((url) => URL.revokeObjectURL(url));
    setOfferForm({ name: "", description: "", category: "home-cleaning", brand: "", originalPrice: "", offerPrice: "", stock: "", startAt: "", endAt: "" });
    setOfferImages([]); setOfferPreviews([]);
  };

  const handleCreateOffer = async (e) => {
    e.preventDefault();
    if (!offerForm.name.trim() || !offerForm.description.trim() || !offerForm.originalPrice || !offerForm.offerPrice) {
      setError("Please enter offer name, description, original price and discounted price."); return;
    }
    const original = Number(offerForm.originalPrice), discounted = Number(offerForm.offerPrice);
    if (original <= 0 || discounted <= 0 || discounted >= original) { setError("Discounted price must be greater than zero and lower than the original price."); return; }
    if (offerForm.startAt && offerForm.endAt && new Date(offerForm.endAt) <= new Date(offerForm.startAt)) { setError("Offer end date must be after the start date."); return; }
    try {
      setSaving(true); setError(""); setSuccess("");
      const fd = new FormData();
      fd.append("name", offerForm.name.trim()); fd.append("description", offerForm.description.trim());
      fd.append("category", offerForm.category); fd.append("brand", offerForm.brand);
      fd.append("price", String(discounted)); fd.append("offerPrice", String(discounted));
      fd.append("originalPrice", String(original)); fd.append("stock", offerForm.stock || "0");
      fd.append("isFeatured", "false"); fd.append("isOffer", "true");
      if (offerForm.startAt) fd.append("offerStartAt", new Date(offerForm.startAt).toISOString());
      if (offerForm.endAt) fd.append("offerEndAt", new Date(offerForm.endAt).toISOString());
      offerImages.forEach((file) => fd.append("images", file));
      const response = await fetch(`${API}/api/products`, { method: "POST", headers: { Accept: "application/json", Authorization: `Bearer ${token}` }, body: fd });
      const data = await readApiResponse(response);
      setSuccess(data.message || "Offer created successfully."); resetOfferForm(); await loadProducts();
    } catch (err) { setError(err.message || "Unable to create offer."); }
    finally { setSaving(false); }
  };

  const toggleOfferStatus = async (product) => {
    try {
      setError(""); setSuccess("");
      const response = await fetch(`${API}/api/products/offers/${product._id}/status`, {
        method: "PATCH", headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ isActive: product.isActive === false })
      });
      const data = await readApiResponse(response);
      setSuccess(data.message || "Offer status updated."); await loadProducts();
    } catch (err) { setError(err.message || "Unable to update offer status. Check that the offers status route is installed in the backend."); }
  };

  const showAddProduct = () => {
    resetForm();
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

  if (!token) {
    return (
      <div className="lx-admin-login-page">
        <form className="lx-admin-login-card" onSubmit={handleLogin}>
          <div className="lx-admin-login-mark">L</div>
          <span className="lx-admin-login-eyebrow">LUXOVIA STORE</span>
          <h1>Admin Login</h1>
          <p>Sign in to manage your store dashboard.</p>
          {loginError && <div className="lx-admin-login-error" role="alert">{loginError}</div>}
          <label htmlFor="admin-email">Email address</label>
          <input id="admin-email" type="email" autoComplete="username" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} placeholder="Enter admin email" required />
          <label htmlFor="admin-password">Password</label>
          <input id="admin-password" type="password" autoComplete="current-password" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="Enter password" required />
          <button type="submit" disabled={loginLoading}>{loginLoading ? "Signing in..." : "Sign In to Dashboard"}</button>
          <small>Authorised administrators only</small>
        </form>
      </div>
    );
  }

  return (
    <div className="lx-admin">
      <style>{orderManagementStyles}</style>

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
            className={activePage === "orders" ? "active" : ""}
            onClick={() => { setActivePage("orders"); setError(""); setSuccess(""); setSidebarOpen(false); loadOrders(); }}
          >
            <Icon name="box" />
            <span>Orders</span>
            <small>{orders.length}</small>
          </button>

          <button
            className={activePage === "customers" ? "active" : ""}
            onClick={() => {
              setActivePage("customers");
              setError("");
              setSuccess("");
              setSidebarOpen(false);
              loadCustomers();
            }}
          >
            <Icon name="dashboard" />
            <span>Customers</span>
            <small>{customers.length}</small>
          </button>

          <button
            className={activePage === "offers" ? "active" : ""}
            onClick={() => { setActivePage("offers"); setError(""); setSuccess(""); setSidebarOpen(false); }}
          >
            <Icon name="box" />
            <span>Offers</span>
            <small>{offers.length}</small>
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
              <strong>{adminName}</strong>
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
                  : activePage === "offers"
                  ? "Offers Management"
                  : activePage === "orders"
                  ? "Order Management"
                  : activePage === "customers"
                  ? "Customer Management"
                  : activePage === "edit"
                  ? "Edit Product"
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

            <button type="button" className="lx-admin-logout" onClick={handleLogout}>Logout</button>
            <div className="lx-admin-top-avatar">{(adminName || "A").charAt(0).toUpperCase()}</div>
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
                onEdit={handleEditProduct}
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
                onEdit={handleEditProduct}
              />

            </>
          )}


          {/* ORDER MANAGEMENT */}
          {activePage === "orders" && (
            <section className="lx-orders-page">
              <div className="lx-admin-page-intro">
                <div><h2>Order Management</h2><p>View customer orders, payment details and update delivery progress.</p></div>
                <button type="button" onClick={loadOrders}><Icon name="refresh" size={17} /> Refresh Orders</button>
              </div>

              <div className="lx-admin-stats lx-order-stats">
                {[
                  ["Verified Orders", orderStats?.totalOrders ?? orders.length],
                  ["Paid Orders", orderStats?.paidOrders ?? orders.length],
                  ["Pending Bank Transfers", orderStats?.pendingBankTransfers ?? pendingBankTransfers.length],
                  ["Failed / Refunded", `${orderStats?.failedOrders ?? 0} / ${orderStats?.refundedOrders ?? 0}`],
                ].map(([label, value]) => <div className="lx-admin-stat" key={label}><span>{label}</span><strong>{value}</strong><small>Live order records</small></div>)}
              </div>
              <div className="lx-admin-section-heading" style={{marginTop:24}}>
                <div><h2>Bank Transfer Verification</h2><p>These orders are not visible in the main Orders list until you verify the payment.</p></div>
              </div>
              <div className="lx-admin-table-card"><div className="lx-admin-table-wrap">
                <table className="lx-admin-table lx-orders-table"><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>DATE</th><th>AMOUNT</th><th>PAYMENT METHOD</th><th>ACTION</th></tr></thead>
                  <tbody>
                    {ordersLoading ? <tr><td colSpan="6" className="lx-admin-table-empty">Loading payment checks...</td></tr> : pendingBankTransfers.length === 0 ? <tr><td colSpan="6" className="lx-admin-table-empty">No bank transfers waiting for verification.</td></tr> : pendingBankTransfers.map(order => (
                      <tr key={order._id}>
                        <td><strong>{order.orderNumber || order._id}</strong></td>
                        <td><strong>{order.customer?.name || "Guest"}</strong><small style={{display:"block"}}>{order.customer?.email || "—"}</small></td>
                        <td>{order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-IN") : "—"}</td>
                        <td><strong>{formatMoney(order.total, order.currency)}</strong></td>
                        <td>Bank Transfer · Pending</td>
                        <td><button type="button" className="lx-admin-secondary" disabled={verifyingBankOrderId === order._id} onClick={() => verifyBankTransfer(order._id)}>{verifyingBankOrderId === order._id ? "Verifying..." : "Verify Payment"}</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div><div className="lx-admin-table-footer">{pendingBankTransfers.length} bank transfer(s) awaiting verification</div></div>

              <div className="lx-admin-section-heading" style={{marginTop:28}}><div><h2>Verified Orders</h2><p>Only successfully verified payments appear in this list.</p></div></div>
              <div className="lx-admin-filter-bar">
                <div className="lx-admin-search"><Icon name="search" size={18} /><input value={orderSearch} onChange={e => setOrderSearch(e.target.value)} placeholder="Search order number, customer, email or phone..." /></div>
                <select value={orderFilter} onChange={e => setOrderFilter(e.target.value)}>
                  <option value="all">All Verified Orders</option>
                  <optgroup label="Delivery status">{ORDER_STATUSES.map(s => <option key={s} value={s}>{prettyStatus(s)}</option>)}</optgroup>
                </select>
              </div>
              <div className="lx-admin-table-card"><div className="lx-admin-table-wrap">
                <table className="lx-admin-table lx-orders-table"><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>DATE</th><th>TOTAL</th><th>PAYMENT</th><th>DELIVERY STATUS</th><th>DETAILS</th></tr></thead>
                  <tbody>
                    {ordersLoading ? <tr><td colSpan="7" className="lx-admin-table-empty">Loading orders...</td></tr> : filteredOrders.length === 0 ? <tr><td colSpan="7" className="lx-admin-table-empty">No orders found.</td></tr> : filteredOrders.map(order => (
                      <tr key={order._id}>
                        <td><strong>{order.orderNumber || order._id}</strong></td>
                        <td><strong>{order.customer?.name || "Guest"}</strong><small style={{display:"block"}}>{order.customer?.email || "—"}</small></td>
                        <td>{order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-IN") : "—"}</td>
                        <td><strong>{formatMoney(order.total, order.currency)}</strong></td>
                        <td><span className={`lx-admin-badge ${order.paymentStatus === "paid" ? "available" : "unavailable"}`}>{prettyStatus(order.paymentStatus)}</span></td>
                        <td><select aria-label={`Delivery status for ${order.orderNumber}`} value={order.orderStatus || "placed"} disabled={updatingOrderId === order._id} onChange={e => changeOrderStatus(order._id, e.target.value)}>{ORDER_STATUSES.map(s => <option key={s} value={s}>{prettyStatus(s)}</option>)}</select></td>
                        <td><button type="button" className="lx-admin-secondary" onClick={() => openOrderDetails(order)}>View</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div><div className="lx-admin-table-footer">Showing {filteredOrders.length} verified orders</div></div>

              {selectedOrder && <div className="lx-order-modal-backdrop" role="presentation" onClick={() => setSelectedOrder(null)}>
                <div className="lx-order-modal" role="dialog" aria-modal="true" aria-label="Order details" onClick={e => e.stopPropagation()}>
                  <div className="lx-order-modal-head"><div><span>ORDER DETAILS</span><h2>{selectedOrder.orderNumber || "Order"}</h2></div><button type="button" onClick={() => setSelectedOrder(null)} aria-label="Close">×</button></div>
                  <div className="lx-order-detail-grid">
                    <div><h3>Customer</h3><p><b>{selectedOrder.customer?.name || "—"}</b><br/>{selectedOrder.customer?.email || "—"}<br/>{selectedOrder.customer?.phone || "—"}</p><p>{[selectedOrder.customer?.address, selectedOrder.customer?.city, selectedOrder.customer?.state, selectedOrder.customer?.postal, selectedOrder.customer?.country].filter(Boolean).join(", ") || "No delivery address"}</p></div>
                    <div><h3>Payment & Delivery</h3><p>Method: <b>{selectedOrder.paymentMethod || "—"}</b><br/>Payment: <b>{prettyStatus(selectedOrder.paymentStatus)}</b><br/>Delivery: <b>{prettyStatus(selectedOrder.orderStatus)}</b><br/>Date: {selectedOrder.createdAt ? new Date(selectedOrder.createdAt).toLocaleString("en-IN") : "—"}</p></div>
                  </div>
                  <h3>Items</h3><div className="lx-order-items">{(selectedOrder.items || []).map((item, index) => <div className="lx-order-item" key={`${item.productId || item.name}-${index}`}>
                    {item.image ? <img src={getImageUrl(item.image)} alt={item.name} /> : <div className="lx-order-no-image">No image</div>}
                    <div><b>{item.name}</b><small>{item.variant || ""} · Qty {item.quantity}</small></div><strong>{formatMoney(Number(item.price || 0) * Number(item.quantity || 0), selectedOrder.currency)}</strong>
                  </div>)}</div>
                  <div className="lx-order-totals">{[["Subtotal", selectedOrder.subtotal], ["Shipping", selectedOrder.shipping], ["Tax", selectedOrder.tax], ["Discount", selectedOrder.discount]].map(([label, value]) => <div key={label}><span>{label}</span><span>{formatMoney(value, selectedOrder.currency)}</span></div>)}<div className="lx-order-grand-total"><b>Total</b><b>{formatMoney(selectedOrder.total, selectedOrder.currency)}</b></div></div>
                  <form className="lx-order-tracking-form" onSubmit={saveOrderTracking}>
                    <div className="lx-order-tracking-heading">
                      <div><h3>Shipment & Tracking Details</h3><p>Update delivery progress and share tracking information with the customer.</p></div>
                    </div>
                    <div className="lx-order-tracking-grid">
                      <label>Delivery Status
                        <select name="orderStatus" value={trackingForm.orderStatus} onChange={updateTrackingField} required>
                          {ORDER_STATUSES.map(status => <option key={status} value={status}>{prettyStatus(status)}</option>)}
                        </select>
                      </label>
                      <label>Courier Company
                        <input name="courierName" value={trackingForm.courierName} onChange={updateTrackingField} placeholder="e.g. Delhivery, Blue Dart" />
                      </label>
                      <label>Tracking Number
                        <input name="trackingNumber" value={trackingForm.trackingNumber} onChange={updateTrackingField} placeholder="Enter shipment tracking number" />
                      </label>
                      <label>Tracking URL
                        <input name="trackingUrl" type="url" value={trackingForm.trackingUrl} onChange={updateTrackingField} placeholder="https://courier.com/track/..." />
                      </label>
                      <label>Estimated Delivery Date
                        <input name="estimatedDelivery" type="date" value={trackingForm.estimatedDelivery} onChange={updateTrackingField} />
                      </label>
                      <label className="lx-order-tracking-note">Status Update Note
                        <textarea name="note" rows="3" value={trackingForm.note} onChange={updateTrackingField} placeholder="e.g. Parcel handed over to courier." />
                      </label>
                    </div>
                    <div className="lx-order-tracking-actions">
                      <button type="submit" className="lx-order-save-tracking" disabled={savingTracking || updatingOrderId === selectedOrder._id}>
                        {savingTracking ? "Saving Tracking..." : "Save Tracking Details"}
                      </button>
                      <button type="button" className="lx-admin-secondary" onClick={() => setSelectedOrder(null)}>Close</button>
                    </div>
                  </form>
                  {Array.isArray(selectedOrder.trackingHistory) && selectedOrder.trackingHistory.length > 0 && (
                    <div className="lx-order-tracking-history">
                      <h3>Tracking History</h3>
                      {[...selectedOrder.trackingHistory].reverse().map((entry, index) => (
                        <div className="lx-order-history-entry" key={`${entry.updatedAt || "history"}-${index}`}>
                          <span className="lx-order-history-dot" />
                          <div><b>{prettyStatus(entry.status)}</b>{entry.note && <p>{entry.note}</p>}<small>{entry.updatedAt ? new Date(entry.updatedAt).toLocaleString("en-IN") : ""}</small></div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>}
            </section>
          )}

          {/* CUSTOMER MANAGEMENT */}
          {activePage === "customers" && (
            <section className="lx-orders-page">
              <div className="lx-admin-page-intro">
                <div>
                  <h2>Registered Customers</h2>
                  <p>Customer accounts registered on your LUXOVIA store.</p>
                </div>
                <button type="button" onClick={loadCustomers}>
                  <Icon name="refresh" size={17} /> Refresh Customers
                </button>
              </div>

              <div className="lx-admin-stats lx-order-stats">
                <div className="lx-admin-stat">
                  <span>Total Registered Customers</span>
                  <strong>{customers.length}</strong>
                  <small>Customer accounts</small>
                </div>
                <div className="lx-admin-stat">
                  <span>Customers With Paid Orders</span>
                  <strong>{customers.filter((c) => Number(c.totalOrders || 0) > 0).length}</strong>
                  <small>At least one paid order</small>
                </div>
                <div className="lx-admin-stat">
                  <span>Total Paid Orders</span>
                  <strong>{customers.reduce((sum, c) => sum + Number(c.totalOrders || 0), 0)}</strong>
                  <small>Linked to customer accounts</small>
                </div>
                <div className="lx-admin-stat">
                  <span>Total Customer Revenue</span>
                  <strong>{formatMoney(customers.reduce((sum, c) => sum + Number(c.totalSpent || 0), 0), "INR")}</strong>
                  <small>Paid order totals</small>
                </div>
              </div>

              <div className="lx-admin-filter-bar">
                <div className="lx-admin-search">
                  <Icon name="search" size={18} />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search customer name, email or phone..."
                  />
                </div>
              </div>

              <div className="lx-admin-table-card">
                <div className="lx-admin-table-wrap">
                  <table className="lx-admin-table lx-orders-table">
                    <thead>
                      <tr>
                        <th>CUSTOMER</th>
                        <th>PHONE</th>
                        <th>REGISTERED</th>
                        <th>PAID ORDERS</th>
                        <th>AMOUNT SPENT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customersLoading ? (
                        <tr><td colSpan="5" className="lx-admin-table-empty">Loading customers...</td></tr>
                      ) : filteredCustomers.length === 0 ? (
                        <tr><td colSpan="5" className="lx-admin-table-empty">No registered customers found.</td></tr>
                      ) : filteredCustomers.map((customer) => (
                        <tr key={customer._id || customer.id}>
                          <td>
                            <strong>{customer.name || "—"}</strong>
                            <small style={{ display: "block" }}>{customer.email || "—"}</small>
                          </td>
                          <td>{customer.phone || "—"}</td>
                          <td>{customer.joinedDate ? new Date(customer.joinedDate).toLocaleDateString("en-IN") : "—"}</td>
                          <td>{Number(customer.totalOrders || 0)}</td>
                          <td><strong>{formatMoney(customer.totalSpent, "INR")}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="lx-admin-table-footer">
                  Showing {customersLoading ? 0 : filteredCustomers.length} customer(s)
                </div>
              </div>
            </section>
          )}

          {/* OFFERS MANAGEMENT */}
          {activePage === "offers" && (
            <>
              <div className="lx-admin-page-intro">
                <div><h2>Create & Manage Offers</h2><p>Offers are stored in MongoDB and displayed separately from regular products.</p></div>
              </div>
              <form className="lx-admin-card lx-admin-offer-form" onSubmit={handleCreateOffer}>
                <div className="lx-admin-card-heading"><div><h3>New Offer</h3><p>Add product images, pricing and an optional offer schedule.</p></div></div>
                <div className="lx-admin-two-fields">
                  <div className="lx-admin-field"><label>Offer / Product Name *</label><input name="name" value={offerForm.name} onChange={updateOfferField} required placeholder="Enter offer name" /></div>
                  <div className="lx-admin-field"><label>Brand</label><input name="brand" value={offerForm.brand} onChange={updateOfferField} placeholder="Brand name" /></div>
                </div>
                <div className="lx-admin-field"><label>Description *</label><textarea name="description" rows="3" value={offerForm.description} onChange={updateOfferField} required placeholder="Describe this offer" /></div>
                <div className="lx-admin-three-fields">
                  <div className="lx-admin-field"><label>Category</label><select name="category" value={offerForm.category} onChange={updateOfferField}>{CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
                  <div className="lx-admin-field"><label>Original Price (₹) *</label><input type="number" min="0.01" step="0.01" name="originalPrice" value={offerForm.originalPrice} onChange={updateOfferField} required /></div>
                  <div className="lx-admin-field"><label>Discounted Price (₹) *</label><input type="number" min="0.01" step="0.01" name="offerPrice" value={offerForm.offerPrice} onChange={updateOfferField} required /></div>
                </div>
                <div className="lx-admin-offer-summary">Discount: <strong>{offerDiscount}% OFF</strong> <span>•</span> You save ₹{Math.max(0, Number(offerForm.originalPrice || 0) - Number(offerForm.offerPrice || 0)).toLocaleString("en-IN")}</div>
                <div className="lx-admin-two-fields">
                  <div className="lx-admin-field"><label>Stock Quantity</label><input type="number" min="0" name="stock" value={offerForm.stock} onChange={updateOfferField} placeholder="100" /></div>
                  <div className="lx-admin-field"><label>Offer Images (up to 10)</label><input className="lx-admin-file-input" type="file" accept="image/*" multiple onChange={handleOfferImageChange} /></div>
                </div>
                {offerPreviews.length > 0 && <div className="lx-admin-image-grid">{offerPreviews.map((src, i) => <div className="lx-admin-image-preview" key={src}><img src={src} alt={`Offer ${i+1}`} /><button type="button" onClick={() => { URL.revokeObjectURL(src); setOfferPreviews(prev => prev.filter((_,j) => j !== i)); setOfferImages(prev => prev.filter((_,j) => j !== i)); }}><Icon name="trash" size={15} /></button></div>)}</div>}
                <div className="lx-admin-two-fields">
                  <div className="lx-admin-field"><label>Offer Starts (optional)</label><input type="datetime-local" name="startAt" value={offerForm.startAt} onChange={updateOfferField} /></div>
                  <div className="lx-admin-field"><label>Offer Ends (optional)</label><input type="datetime-local" name="endAt" value={offerForm.endAt} onChange={updateOfferField} /></div>
                </div>
                <div className="lx-admin-form-actions"><button type="button" className="lx-admin-secondary" onClick={resetOfferForm} disabled={saving}>Reset</button><button type="submit" className="lx-admin-submit" disabled={saving}>{saving ? "Saving Offer..." : "Publish Offer"}<Icon name="arrow" size={17} /></button></div>
              </form>
              <div className="lx-admin-section-heading"><div><h2>Existing Offers</h2><p>Only products marked as offers are listed here.</p></div><button onClick={loadProducts}><Icon name="refresh" size={16} /> Refresh</button></div>
              <div className="lx-admin-offer-list">{loading ? <p>Loading offers...</p> : offers.length === 0 ? <p>No offers have been created yet.</p> : offers.map((offer) => <div className="lx-admin-offer-row" key={offer._id}><div className="lx-admin-offer-thumb">{offer.images?.[0] ? <img src={getImageUrl(offer.images[0])} alt={offer.name} /> : <Icon name="image" />}</div><div className="lx-admin-offer-info"><strong>{offer.name}</strong><span>₹{Number(offer.originalPrice || 0).toLocaleString("en-IN")} → ₹{Number(offer.offerPrice || offer.price || 0).toLocaleString("en-IN")}</span><small>{offer.isActive === false ? "Inactive" : "Active"}{offer.offerStartAt ? ` · Starts ${new Date(offer.offerStartAt).toLocaleString()}` : ""}{offer.offerEndAt ? ` · Ends ${new Date(offer.offerEndAt).toLocaleString()}` : ""}</small></div><button type="button" className="lx-admin-secondary" onClick={() => toggleOfferStatus(offer)}>{offer.isActive === false ? "Activate" : "Deactivate"}</button></div>)}</div>
            </>
          )}

          {/* ADD PRODUCT */}

          {(activePage === "add" || activePage === "edit") && (
            <>

              <div className="lx-admin-page-intro">
                <div>
                  <h2>{editingProductId ? "Edit Product" : "Create New Product"}</h2>
                  <p>
                    {editingProductId ? "Update the product details in your LUXOVIA store." : "Add a product to your LUXOVIA online store."}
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
                        <span>{existingImages.length + images.length}/10</span>
                      </div>


                      <label className="lx-admin-upload">

                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleImageChange}
                          disabled={existingImages.length + images.length >= 10}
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
                    {saving ? "Saving Product..." : editingProductId ? "Update Product" : "Publish Product"}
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


/* Order management additions */
const orderManagementStyles = `
.lx-orders-page .lx-order-stats { margin-bottom: 22px; }
.lx-orders-table select, .lx-order-modal select { min-width: 145px; padding: 9px 11px; border: 1px solid #dedee5; border-radius: 9px; background: #fff; color: #252536; }
.lx-order-modal-backdrop { position: fixed; inset: 0; z-index: 1000; background: rgba(15,18,30,.58); display: flex; align-items: center; justify-content: center; padding: 22px; overflow-y: auto; }
.lx-order-modal { width: min(760px, 100%); max-height: 92vh; overflow-y: auto; background: #fff; border-radius: 18px; padding: 25px; box-shadow: 0 25px 80px rgba(0,0,0,.22); color: #252536; }
.lx-order-modal-head { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:1px solid #eee; padding-bottom:16px; margin-bottom:18px; }
.lx-order-modal-head span { font-size:11px; letter-spacing:1.5px; color:#8b8798; }
.lx-order-modal-head h2 { margin:5px 0 0; }
.lx-order-modal-head button { border:0; background:#f2f2f6; border-radius:50%; width:36px; height:36px; font-size:25px; cursor:pointer; }
.lx-order-detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:18px; margin-bottom:20px; }
.lx-order-detail-grid > div { background:#f8f8fb; border-radius:12px; padding:15px; min-width:0; }
.lx-order-detail-grid h3, .lx-order-modal > h3 { margin:0 0 9px; font-size:14px; }
.lx-order-detail-grid p { font-size:13px; line-height:1.7; overflow-wrap:anywhere; }
.lx-order-items { border-top:1px solid #eee; }
.lx-order-item { display:flex; align-items:center; gap:12px; padding:12px 0; border-bottom:1px solid #eee; }
.lx-order-item img, .lx-order-no-image { width:52px; height:52px; object-fit:cover; border-radius:9px; background:#f2f2f6; }
.lx-order-no-image { display:grid; place-items:center; font-size:9px; color:#888; }
.lx-order-item div:nth-child(2) { flex:1; min-width:0; }
.lx-order-item small { display:block; color:#777; margin-top:4px; }
.lx-order-item strong { white-space:nowrap; font-size:13px; }
.lx-order-totals { max-width:330px; margin:16px 0 18px auto; }
.lx-order-totals div { display:flex; justify-content:space-between; padding:6px 0; font-size:13px; }
.lx-order-totals .lx-order-grand-total { border-top:1px solid #ddd; margin-top:6px; padding-top:12px; font-size:16px; }
.lx-order-modal-actions { display:flex; justify-content:space-between; align-items:end; gap:12px; border-top:1px solid #eee; padding-top:16px; }
.lx-order-modal-actions label { display:grid; gap:7px; font-size:12px; font-weight:600; }
.lx-order-tracking-form { border-top:1px solid #eee; margin-top:20px; padding-top:18px; }
.lx-order-tracking-heading h3, .lx-order-tracking-history h3 { margin:0 0 5px; font-size:16px; }
.lx-order-tracking-heading p { margin:0 0 15px; color:#777; font-size:12px; }
.lx-order-tracking-grid { display:grid; grid-template-columns:1fr 1fr; gap:13px; }
.lx-order-tracking-grid label { display:grid; gap:7px; color:#454553; font-size:12px; font-weight:650; min-width:0; }
.lx-order-tracking-grid input, .lx-order-tracking-grid select, .lx-order-tracking-grid textarea { width:100%; min-width:0; box-sizing:border-box; padding:11px 12px; border:1px solid #dedee5; border-radius:9px; background:#fff; color:#252536; font:inherit; font-weight:400; }
.lx-order-tracking-grid textarea { resize:vertical; }
.lx-order-tracking-note { grid-column:1 / -1; }
.lx-order-tracking-actions { display:flex; justify-content:flex-end; gap:10px; margin-top:16px; }
.lx-order-save-tracking { border:0; border-radius:9px; background:#17181c; color:#fff; padding:11px 17px; font-weight:650; cursor:pointer; }
.lx-order-save-tracking:disabled { opacity:.6; cursor:not-allowed; }
.lx-order-tracking-history { border-top:1px solid #eee; margin-top:20px; padding-top:18px; }
.lx-order-history-entry { position:relative; display:flex; gap:11px; padding:10px 0; }
.lx-order-history-dot { flex:0 0 9px; width:9px; height:9px; margin-top:5px; border-radius:50%; background:#b49b68; }
.lx-order-history-entry b { font-size:13px; }
.lx-order-history-entry p { margin:4px 0; color:#555; font-size:12px; }
.lx-order-history-entry small { color:#888; font-size:11px; }
@media(max-width:600px) { .lx-order-modal-backdrop { padding:8px; } .lx-order-modal { padding:17px; max-height:96vh; } .lx-order-detail-grid { grid-template-columns:1fr; gap:10px; } .lx-order-modal-actions { align-items:stretch; flex-direction:column; } .lx-order-modal-actions select { width:100%; } .lx-order-tracking-grid { grid-template-columns:1fr; } .lx-order-tracking-note { grid-column:auto; } .lx-order-tracking-actions { flex-direction:column; } .lx-order-tracking-actions button { width:100%; } }
`;

/* =========================================================
   REUSABLE PRODUCT TABLE
========================================================= */

function ProductTable({ products, loading, categoryLabel, onEdit }) {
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
              <th>ACTION</th>
            </tr>
          </thead>

          <tbody>

            {loading ? (
              <tr>
                <td colSpan="6" className="lx-admin-table-empty">
                  Loading products from MongoDB...
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan="6" className="lx-admin-table-empty">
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

                    <td>
                      <button type="button" className="lx-admin-secondary" onClick={() => onEdit?.(product)}>
                        Edit
                      </button>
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
