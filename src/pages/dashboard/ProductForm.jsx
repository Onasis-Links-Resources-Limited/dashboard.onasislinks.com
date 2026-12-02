import { useState, useEffect, useRef } from "react";
import { useLocation, useParams, useNavigate } from "react-router-dom";
import { useTheme } from "../../context/ThemeContext";
import api from "../../services/api";
import toast from "react-hot-toast";
import {
  Package,
  Upload,
  Loader2,
  ArrowLeft,
  Plus,
  Trash2,
  FileText,
  X,
} from "lucide-react";
import { useDashboard } from "../../context/DashboardContext";
import { usePersistedState } from "../../hooks/usePersistedState";
import BulkProductUpload from "./BulkProductUpload";

const ProductForm = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const { createProduct, updateProduct, refetchProducts } = useDashboard();

  const returnTo = location.state?.from || "/dashboard/products";

  const isEditMode = !!id;
  // const token = localStorage.getItem("token");

  const draftKey = isEditMode ? `product-draft-${id}` : "product-draft-new";
  const [showBulkUpload, setShowBulkUpload] = useState(false);

  const [formData, setFormData, clearFormData] = usePersistedState(
    `${draftKey}-form`,
    {
      name: "",
      description: "",
      category_id: "",
      subcategory_id: "",
      sku: "",
      stock_quantity: 0,
      status: "active",
    },
  );
  const [specs, setSpecs, clearSpecs] = usePersistedState(`${draftKey}-specs`, [
    { key: "", value: "" },
  ]);

  // ✅ Defensive guards — ensure shape is always valid
  const safeFormData =
    formData && typeof formData === "object"
      ? formData
      : {
          name: "",
          description: "",
          category_id: "",
          subcategory_id: "",
          sku: "",
          stock_quantity: 0,
          status: "active",
        };

  const safeSpecs =
    Array.isArray(specs) && specs.length > 0 ? specs : [{ key: "", value: "" }];

  const [datasheets, setDatasheets] = useState([]);
  const [newDatasheetFiles, setNewDatasheetFiles] = useState([]);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(isEditMode);
  const [categories, setCategories] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isDraggingDatasheet, setIsDraggingDatasheet] = useState(false);
  const imageInputRef = useRef(null);
  const fileInputRef = useRef(null);

  // Load categories
  useEffect(() => {
    const loadCategories = async () => {
      try {
        const response = await api.categories.getAll();
        if (response.success) setCategories(response.data);
      } catch (error) {
        console.error("Failed to load categories", error);
      }
    };
    loadCategories();
  }, []);

  // Load product for edit
  useEffect(() => {
    if (isEditMode) {
      const loadProduct = async () => {
        try {
          const response = await api.products.getOne(id);
          if (response.success) {
            setFormData({
              name: response.data.name,
              description: response.data.description || "",
              category_id: response.data.category_id,
              subcategory_id: response.data.subcategory_id || "",
              sku: response.data.sku,
              stock_quantity: response.data.stock_quantity,
              status: response.data.status,
            });
            setImagePreview(response.data.image_url);

            // ✅ Load Specifications
            if (
              response.data.specifications &&
              response.data.specifications.length > 0
            ) {
              setSpecs(response.data.specifications);
            }

            // ✅ Load Datasheets
            if (
              response.data.datasheets &&
              response.data.datasheets.length > 0
            ) {
              setDatasheets(response.data.datasheets);
            }
          }
        } catch {
          toast.error("Failed to load product");
        } finally {
          setLoading(false);
        }
      };
      loadProduct();
    }
  }, [id, isEditMode]);

    // 👇 NEW: derived list — no extra network call
  const selectedCategory = categories.find(
    (c) => c.id === safeFormData.category_id,
  );
  const subcategories = selectedCategory?.subcategories || [];

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    // Only reset if we're leaving the drop zone entirely (not a child)
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer?.files;
    if (!files || files.length === 0) return;

    const file = files[0];

    // Validate type
    const validTypes = ["image/png", "image/jpeg", "image/webp"];
    if (!validTypes.includes(file.type)) {
      toast.error("Please drop a PNG, JPEG, or WebP image.");
      return;
    }

    // Validate size (e.g. 5 MB)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      toast.error("Image is too large. Maximum size is 5 MB.");
      return;
    }

    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleDatasheetDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingDatasheet(true);
  };

  const handleDatasheetDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDraggingDatasheet(false);
  };

  const handleDatasheetDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingDatasheet(false);

    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length === 0) return;

    const validExtensions = [".pdf", ".doc", ".docx", ".xls", ".xlsx"];
    const accepted = files.filter((f) => {
      const ext = "." + f.name.split(".").pop().toLowerCase();
      return validExtensions.includes(ext);
    });

    if (accepted.length === 0) {
      toast.error("Please drop PDF, DOC, or XLS files.");
      return;
    }

    if (accepted.length < files.length) {
      toast("Some files were skipped (invalid format).", { icon: "⚠️" });
    }

    setNewDatasheetFiles((prev) => [...prev, ...accepted]);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "category_id") {
      // Reset subcategory_id when category changes
      setFormData((prev) => ({
        ...prev,
        category_id: value,
        subcategory_id: "",
      }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  // ✅ Handle Spec Changes
  const handleSpecChange = (index, field, value) => {
    const updatedSpecs = [...specs];
    updatedSpecs[index][field] = value;
    setSpecs(updatedSpecs);
  };

  const addSpec = () => {
    setSpecs([...specs, { key: "", value: "" }]);
  };

  const removeSpec = (index) => {
    const updatedSpecs = specs.filter((_, i) => i !== index);
    setSpecs(updatedSpecs);
  };

  // ✅ Handle Datasheet File Uploads
  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    setNewDatasheetFiles((prev) => [...prev, ...files]);
  };

  const removeNewFile = (index) => {
    const updatedFiles = newDatasheetFiles.filter((_, i) => i !== index);
    setNewDatasheetFiles(updatedFiles);
  };

  const removeExistingDatasheet = (index) => {
    const updated = datasheets.filter((_, i) => i !== index);
    setDatasheets(updated);
  };

  const handleBack = () => {
    if (window.confirm("Discard draft? Your progress will be lost.")) {
      clearFormData();
      clearSpecs();
      navigate(returnTo);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    const formDataObj = new FormData();
    formDataObj.append("name", safeFormData.name);
    formDataObj.append("description", safeFormData.description);
    formDataObj.append("category_id", safeFormData.category_id);
    formDataObj.append("subcategory_id", safeFormData.subcategory_id || "");
    formDataObj.append("sku", safeFormData.sku);
    formDataObj.append("stock_quantity", safeFormData.stock_quantity);
    formDataObj.append("status", safeFormData.status);

    // ✅ Send Specifications as JSON string
    formDataObj.append(
      "specifications",
      JSON.stringify(safeSpecs.filter((s) => s.key && s.value)),
    );

    // ✅ Send Existing Datasheets as JSON string (if any)
    if (datasheets.length > 0) {
      formDataObj.append("datasheets", JSON.stringify(datasheets));
    }

    // ✅ Send New Datasheet Files
    newDatasheetFiles.forEach((file) => {
      formDataObj.append(`datasheet_files`, file);
    });

    if (imageFile) formDataObj.append("image", imageFile);

    try {
      // ✅ createProduct / updateProduct now return the product object (or null)
      const result = isEditMode
        ? await updateProduct(id, formDataObj)
        : await createProduct(formDataObj);

      if (result) {
        clearFormData();
        clearSpecs();

        // ✅ Navigate back with returnToDialog + newProductId
        navigate(returnTo, {
          state: {
            returnToDialog: location.state?.returnToDialog,
            newProductId: typeof result === "object" ? result.id : undefined,
          },
        });
      }
    } catch {
      toast.error("Failed to save product");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading)
    return (
      <div className="p-10 text-center text-gray-500">
        Loading product data...
      </div>
    );

  return (
    <div
      className={`relative z-10 min-h-screen p-6 transition-colors duration-300`}
    >
      <button
        onClick={handleBack}
        className={`mb-6 flex items-center gap-2 text-sm font-medium transition hover:text-[#C3110C] ${isDark ? "text-gray-400" : "text-gray-600"}`}
      >
        <ArrowLeft className="w-4 h-4" /> Back to Products
      </button>

      <div className="mb-6 flex items-center justify-between">
        <h1
          className={`text-2xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}
        >
          {isEditMode ? "Edit Product" : "Add New Product"}
        </h1>
        <div className="flex items-center gap-4">
          <button
            onClick={() => setShowBulkUpload(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 dark:border-[#2A2A2A] text-sm font-medium cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Bulk Upload
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="cursor-pointer rounded-lg bg-[#C3110C] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#740A03] flex items-center gap-2"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />} Save
            Changes
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Information */}
          <div
            className={`rounded-lg border p-6 shadow-sm ${isDark ? "border-[#2A2A2A] bg-[#1A1A1A]" : "border-gray-200 bg-white"}`}
          >
            <h2
              className={`text-lg font-semibold mb-4 ${isDark ? "text-white" : "text-gray-900"}`}
            >
              Basic Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* ... same as your existing code ... */}
              <div className="md:col-span-2">
                <label
                  className={`block text-sm font-medium mb-1 ${isDark ? "text-gray-300" : "text-gray-700"}`}
                >
                  Product Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  value={safeFormData.name}
                  onChange={handleChange}
                  className={`w-full rounded-lg border px-4 py-2 text-sm outline-none focus:border-[#C3110C] ${isDark ? "border-[#2A2A2A] bg-[#1A1A1A] text-white" : "border-gray-300 bg-white text-gray-900"}`}
                />
              </div>
              <div className="md:col-span-2">
                <label
                  className={`block text-sm font-medium mb-1 ${isDark ? "text-gray-300" : "text-gray-700"}`}
                >
                  Description
                </label>
                <textarea
                  name="description"
                  value={safeFormData.description}
                  onChange={handleChange}
                  rows="3"
                  className={`w-full rounded-lg border px-4 py-2 text-sm outline-none focus:border-[#C3110C] ${isDark ? "border-[#2A2A2A] bg-[#1A1A1A] text-white" : "border-gray-300 bg-white text-gray-900"}`}
                ></textarea>
              </div>
              <div>
                <label
                  className={`block text-sm font-medium mb-1 ${isDark ? "text-gray-300" : "text-gray-700"}`}
                >
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  name="category_id"
                  value={safeFormData.category_id}
                  onChange={handleChange}
                  className={`w-full rounded-lg border px-4 py-2 text-sm outline-none focus:border-[#C3110C] ${isDark ? "border-[#2A2A2A] bg-[#1A1A1A] text-white" : "border-gray-300 bg-white text-gray-900"}`}
                >
                  <option value="">Select Category</option>
                  {categories
                    .filter((c) => !c.parent_id)
                    .map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name} {cat.is_active ? "" : "(Inactive - Hidden)"}
                      </option>
                    ))}
                </select>

                {safeFormData.category_id &&
                  categories.find((cat) => cat.id === safeFormData.category_id)
                    ?.is_active === false && (
                    <div
                      className={`mt-2 p-3 rounded-lg text-xs border ${isDark ? "bg-yellow-900/20 text-yellow-200 border-yellow-700/50" : "bg-yellow-50 text-yellow-800 border-yellow-200"}`}
                    >
                      ⚠️ <strong>Warning:</strong> This category is currently{" "}
                      <strong>Inactive</strong>. Products placed here will NOT
                      be visible to customers on the website.
                    </div>
                  )}
              </div>
              {/* 👇 NEW: Subcategory dropdown — only shown when the selected category has children */}
              <div>
                <label
                  className={`block text-sm font-medium mb-1 ${isDark ? "text-gray-300" : "text-gray-700"}`}
                >
                  Subcategory
                </label>
                <select
                  name="subcategory_id"
                  value={safeFormData.subcategory_id}
                  onChange={handleChange}
                  disabled={
                    !safeFormData.category_id || subcategories.length === 0
                  }
                  className={`w-full rounded-lg border px-4 py-2 text-sm outline-none focus:border-[#C3110C] disabled:opacity-50 disabled:cursor-not-allowed ${isDark ? "border-[#2A2A2A] bg-[#1A1A1A] text-white" : "border-gray-300 bg-white text-gray-900"}`}
                >
                  <option value="">
                    {!safeFormData.category_id
                      ? "Select a category first"
                      : subcategories.length === 0
                        ? "No subcategories"
                        : "Select Subcategory (optional)"}
                  </option>
                  {subcategories.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} {sub.is_active ? "" : "(Inactive - Hidden)"}
                    </option>
                  ))}
                </select>
                {safeFormData.subcategory_id &&
                  subcategories.find(
                    (s) => s.id === safeFormData.subcategory_id,
                  )?.is_active === false && (
                    <div
                      className={`mt-2 p-3 rounded-lg text-xs border ${isDark ? "bg-yellow-900/20 text-yellow-200 border-yellow-700/50" : "bg-yellow-50 text-yellow-800 border-yellow-200"}`}
                    >
                      ⚠️ <strong>Warning:</strong> This subcategory is currently{" "}
                      <strong>Inactive</strong>. Products placed here will NOT
                      be visible to customers.
                    </div>
                  )}
              </div>
              <div>
                <label
                  className={`block text-sm font-medium mb-1 ${isDark ? "text-gray-300" : "text-gray-700"}`}
                >
                  SKU <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="sku"
                  value={safeFormData.sku}
                  onChange={handleChange}
                  className={`w-full rounded-lg border px-4 py-2 text-sm outline-none focus:border-[#C3110C] ${isDark ? "border-[#2A2A2A] bg-[#1A1A1A] text-white" : "border-gray-300 bg-white text-gray-900"}`}
                />
              </div>
              <div>
                <label
                  className={`block text-sm font-medium mb-1 ${isDark ? "text-gray-300" : "text-gray-700"}`}
                >
                  Stock Quantity <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  name="stock_quantity"
                  min="0"
                  value={safeFormData.stock_quantity}
                  onChange={handleChange}
                  className={`w-full rounded-lg border px-4 py-2 text-sm outline-none focus:border-[#C3110C] ${isDark ? "border-[#2A2A2A] bg-[#1A1A1A] text-white" : "border-gray-300 bg-white text-gray-900"}`}
                />
              </div>
              <div className="md:col-span-2">
                <label
                  className={`block text-sm font-medium mb-1 ${isDark ? "text-gray-300" : "text-gray-700"}`}
                >
                  Status
                </label>
                <select
                  name="status"
                  value={safeFormData.status}
                  onChange={handleChange}
                  className={`w-full rounded-lg border px-4 py-2 text-sm outline-none focus:border-[#C3110C] ${isDark ? "border-[#2A2A2A] bg-[#1A1A1A] text-white" : "border-gray-300 bg-white text-gray-900"}`}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="discontinued">Discontinued</option>
                </select>
              </div>
            </div>
          </div>

          {/* ✅ Specifications Section */}
          <div
            className={`rounded-lg border p-6 shadow-sm ${isDark ? "border-[#2A2A2A] bg-[#1A1A1A]" : "border-gray-200 bg-white"}`}
          >
            <h2
              className={`text-lg font-semibold mb-4 ${isDark ? "text-white" : "text-gray-900"}`}
            >
              Specifications
            </h2>
            {specs.map((spec, index) => (
              <div key={index} className="flex gap-3 mb-3">
                <input
                  type="text"
                  placeholder="Spec Name (e.g., Speed)"
                  value={spec.key}
                  onChange={(e) =>
                    handleSpecChange(index, "key", e.target.value)
                  }
                  className={`flex-1 rounded-lg border px-4 py-2 text-sm outline-none focus:border-[#C3110C] ${isDark ? "border-[#2A2A2A] bg-[#1A1A1A] text-white" : "border-gray-300 bg-white text-gray-900"}`}
                />
                <input
                  type="text"
                  placeholder="Value (e.g., 300Mbps)"
                  value={spec.value}
                  onChange={(e) =>
                    handleSpecChange(index, "value", e.target.value)
                  }
                  className={`flex-1 rounded-lg border px-4 py-2 text-sm outline-none focus:border-[#C3110C] ${isDark ? "border-[#2A2A2A] bg-[#1A1A1A] text-white" : "border-gray-300 bg-white text-gray-900"}`}
                />
                <button
                  type="button"
                  onClick={() => removeSpec(index)}
                  className={`p-2 rounded-lg border transition ${isDark ? "border-[#2A2A2A] text-gray-400 hover:text-red-500 hover:border-red-500" : "border-gray-300 text-gray-400 hover:text-red-500 hover:border-red-500"}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={addSpec}
              className={`flex items-center gap-2 text-sm font-medium mt-2 transition hover:text-[#C3110C] ${isDark ? "text-gray-400" : "text-gray-600"}`}
            >
              <Plus className="w-4 h-4" /> Add Specification
            </button>
          </div>

          {/* ✅ Datasheets Section */}
          <div
            className={`rounded-lg border p-6 shadow-sm ${isDark ? "border-[#2A2A2A] bg-[#1A1A1A]" : "border-gray-200 bg-white"}`}
          >
            <h2
              className={`text-lg font-semibold mb-4 ${isDark ? "text-white" : "text-gray-900"}`}
            >
              Datasheets & Downloads
            </h2>

            {/* Existing Datasheets */}
            {datasheets.length > 0 && (
              <div className="mb-4 space-y-2">
                {datasheets.map((file, index) => (
                  <div
                    key={index}
                    className={`flex items-center justify-between p-3 rounded-lg border ${isDark ? "border-[#2A2A2A] bg-[#242424]" : "border-gray-200 bg-gray-50"}`}
                  >
                    <span
                      className={`text-sm flex items-center gap-2 truncate ${isDark ? "text-gray-300" : "text-gray-700"}`}
                    >
                      <FileText className="w-4 h-4 flex-shrink-0" /> {file.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeExistingDatasheet(index)}
                      className={`p-1 rounded-full transition hover:bg-red-100 dark:hover:bg-red-900/20 ${isDark ? "text-gray-400 hover:text-red-500" : "text-gray-400 hover:text-red-500"}`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* New File Upload */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".pdf,.doc,.docx,.xls,.xlsx"
              multiple
              className="hidden"
              id="datasheet-upload"
            />
            <label
              htmlFor="datasheet-upload"
              onDragOver={handleDatasheetDragOver}
              onDragEnter={handleDatasheetDragOver}
              onDragLeave={handleDatasheetDragLeave}
              onDrop={handleDatasheetDrop}
              className={`border-2 border-dashed rounded-lg p-6 text-center transition cursor-pointer block ${
                isDraggingDatasheet
                  ? "border-[#C3110C] bg-[#C3110C]/5"
                  : isDark
                    ? "border-[#2A2A2A] hover:border-[#C3110C]"
                    : "border-gray-300 hover:border-[#C3110C]"
              }`}
            >
              <div className="mb-2 text-gray-400 mx-auto w-fit">
                <Upload size={32} />
              </div>
              <p
                className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}
              >
                {isDraggingDatasheet
                  ? "Drop files here"
                  : "Click to upload or drag & drop PDF, DOC, or XLS files"}
              </p>
            </label>

            {/* Show newly selected files */}
            {newDatasheetFiles.length > 0 && (
              <div className="mt-4 space-y-2">
                {newDatasheetFiles.map((file, index) => (
                  <div
                    key={index}
                    className={`flex items-center justify-between p-3 rounded-lg border ${isDark ? "border-[#2A2A2A] bg-[#242424]" : "border-gray-200 bg-gray-50"}`}
                  >
                    <span
                      className={`text-sm flex items-center gap-2 truncate ${isDark ? "text-gray-300" : "text-gray-700"}`}
                    >
                      <FileText className="w-4 h-4 flex-shrink-0" /> {file.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeNewFile(index)}
                      className={`p-1 rounded-full transition hover:bg-red-100 dark:hover:bg-red-900/20 ${isDark ? "text-gray-400 hover:text-red-500" : "text-gray-400 hover:text-red-500"}`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column - Image */}
        <div className="space-y-6">
          <div
            className={`rounded-lg border p-6 shadow-sm ${isDark ? "border-[#2A2A2A] bg-[#1A1A1A]" : "border-gray-200 bg-white"}`}
          >
            <h2
              className={`text-lg font-semibold mb-4 ${isDark ? "text-white" : "text-gray-900"}`}
            >
              Product Image
            </h2>
            <input
              type="file"
              ref={imageInputRef}
              onChange={handleImageChange}
              accept="image/png, image/jpeg, image/webp"
              className="hidden"
              id="product-image"
            />
            <label
              htmlFor="product-image"
              onDragOver={handleDragOver}
              onDragEnter={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-lg p-8 text-center transition hover:border-[#C3110C] cursor-pointer block ${isDragging ? "border-[#C3110C] bg-[#C3110C]/5" : isDark ? "border-[#2A2A2A] hover:border-[#C3110C]" : "border-gray-300 hover:border-[#C3110C]"}`}
            >
              {imagePreview ? (
                <div className="space-y-2">
                  <img
                    src={imagePreview}
                    alt="Product Preview"
                    className="max-h-40 mx-auto object-contain rounded-md"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setImageFile(null);
                      setImagePreview(null);
                      if (imageInputRef.current)
                        imageInputRef.current.value = "";
                    }}
                    className="text-xs text-red-500 hover:text-red-600 underline"
                  >
                    Remove image
                  </button>
                </div>
              ) : (
                <>
                  <div
                    className={`mb-2 mx-auto w-fit transition-colors ${
                      isDragging ? "text-[#C3110C]" : "text-gray-400"
                    }`}
                  >
                    <Package size={40} />
                  </div>
                  <p
                    className={`text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}
                  >
                    {isDragging
                      ? "Drop image here"
                      : "Click to upload or drag & drop"}
                  </p>
                  <p
                    className={`text-xs mt-1 ${isDark ? "text-gray-500" : "text-gray-400"}`}
                  >
                    PNG, JPG, or WebP · Max 5 MB
                  </p>
                </>
              )}
            </label>
          </div>
        </div>
      </div>

      <BulkProductUpload
        open={showBulkUpload}
        onClose={() => setShowBulkUpload(false)}
        onSuccess={async () => {
          await refetchProducts();
          clearFormData();
          clearSpecs();
          setShowBulkUpload(false);
          navigate("/dashboard/products");
        }}
      />
    </div>
  );
};

export default ProductForm;
