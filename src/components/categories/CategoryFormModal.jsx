import { useState, useRef, useEffect } from "react";
import {
  X, Save, Loader2, ImageIcon, AlertTriangle,
  Plus, Trash2, Undo2,
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import toast from "react-hot-toast";

const CategoryFormModal = (props) => (
  <CategoryFormModalContent
    key={`${props.category?.id ?? "new"}-${props.isOpen}`}
    {...props}
  />
);

const newRowId = () =>
  `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const MAX_IMAGE_MB = 5;
const ACCEPTED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

const CategoryFormModalContent = ({
  isOpen,
  onClose,
  category,
  onSubmit,
  isSubmitting,
}) => {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [name, setName] = useState(() => category?.name || "");
  const [description, setDescription] = useState(
    () => category?.description || ""
  );
  const [isActive, setIsActive] = useState(() => category?.is_active ?? true);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(
    () => category?.image_url || null
  );
  const [isDragging, setIsDragging] = useState(false);

  // Snapshot of existing subs on open — used to diff on submit
  const [originalSubs] = useState(() =>
    (category?.subcategories || []).map((s) => ({
      id: s.id,
      name: s.name,
      is_active: s.is_active ?? true,
    }))
  );

  const [subcategories, setSubcategories] = useState(() =>
    (category?.subcategories || []).map((s) => ({
      _key: s.id,
      id: s.id,
      name: s.name,
      isNew: false,
      is_active: s.is_active ?? true,
    }))
  );

  // Rows the user clicked trash on, but we haven't saved yet — used for undo
  const [pendingDeletes, setPendingDeletes] = useState([]);

  const imageInputRef = useRef(null);
  const subListRef = useRef(null);

  // Focus the newest sub input automatically when a row is added
  useEffect(() => {
    if (!isOpen || subcategories.length === 0) return;
    const lastInput = subListRef.current?.querySelector(
      `[data-subkey="${subcategories[subcategories.length - 1]._key}"]`
    );
    lastInput?.focus();
  }, [subcategories.length, isOpen]);

  if (!isOpen) return null;

  // ─── Image handlers ──────────────────────────────────────────
  const applyImageFile = (file) => {
    if (!file) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      toast.error("Please use a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      toast.error(`Image must be under ${MAX_IMAGE_MB} MB.`);
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleImageChange = (e) => applyImageFile(e.target.files?.[0]);

  const handleImageDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    applyImageFile(e.dataTransfer?.files?.[0]);
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  // ─── Subcategory handlers ────────────────────────────────────
  const addSubRow = () => {
    setSubcategories((prev) => [
      ...prev,
      { _key: newRowId(), id: null, name: "", isNew: true, is_active: true },
    ]);
  };

  const updateSubName = (index, value) => {
    setSubcategories((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], name: value };
      return next;
    });
  };

  const removeSubRow = (index) => {
    const row = subcategories[index];

    // Existing sub — hide it but keep a reference so undo can restore it
    if (row.id && !row.isNew) {
      setPendingDeletes((prev) => [...prev, { row, index }]);
    }

    setSubcategories((prev) => prev.filter((_, i) => i !== index));
  };

  const undoDelete = (pendingIndex) => {
    const entry = pendingDeletes[pendingIndex];
    if (!entry) return;
    setSubcategories((prev) => {
      const next = [...prev];
      next.splice(entry.index, 0, entry.row);
      return next;
    });
    setPendingDeletes((prev) => prev.filter((_, i) => i !== pendingIndex));
  };

  const handleSubKeyDown = (e, index) => {
    // Press Enter on the last row to add a new one below
    if (e.key === "Enter") {
      e.preventDefault();
      if (index === subcategories.length - 1) addSubRow();
    }
  };

  // ─── Submit ──────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();

    const currentIds = new Set(
      subcategories.filter((s) => s.id).map((s) => s.id)
    );
    const removedIds = originalSubs
      .filter((s) => !currentIds.has(s.id))
      .map((s) => s.id);

    const originalById = Object.fromEntries(
      originalSubs.map((s) => [s.id, s])
    );
    const updatedSubs = subcategories
      .filter((s) => s.id && originalById[s.id])
      .filter(
        (s) => s.name.trim() && s.name.trim() !== originalById[s.id].name
      )
      .map((s) => ({ id: s.id, name: s.name.trim() }));

    const newSubs = subcategories
      .filter((s) => s.isNew)
      .map((s) => s.name.trim())
      .filter(Boolean);

    // Duplicate check — both within the form and against existing subs
    const allNames = [
      ...subcategories
        .filter((s) => s.id && s.name.trim())
        .map((s) => s.name.trim().toLowerCase()),
      ...newSubs.map((n) => n.toLowerCase()),
    ];
    const dupes = allNames.filter((n, i) => allNames.indexOf(n) !== i);
    if (dupes.length > 0) {
      toast.error(`Duplicate subcategory: "${dupes[0]}"`);
      return;
    }

    const formData = new FormData();
    formData.append("name", name.trim());
    formData.append("description", description || "");
    formData.append("is_active", isActive);
    if (imageFile) formData.append("image", imageFile);

    try {
      await onSubmit(formData, { newSubs, updatedSubs, removedIds });
      onClose();
    } catch (err) {
      toast.error(err?.message || "Failed to save category");
    }
  };

  const hasPendingDeletes = pendingDeletes.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div
        className={`w-full max-w-lg rounded-xl border shadow-2xl transition-colors flex flex-col max-h-[90vh] ${
          isDark
            ? "border-[#2A2A2A] bg-[#1A1A1A] text-white"
            : "border-gray-200 bg-white text-gray-900"
        }`}
      >
        {/* ─── Sticky header ─── */}
        <div
          className={`flex items-center justify-between px-6 py-4 border-b shrink-0 ${
            isDark ? "border-[#2A2A2A]" : "border-gray-200"
          }`}
        >
          <div>
            <h2 className="text-lg font-bold">
              {category ? "Edit Category" : "Add New Category"}
            </h2>
            {category && (
              <p
                className={`text-xs mt-0.5 ${
                  isDark ? "text-gray-500" : "text-gray-400"
                }`}
              >
                {originalSubs.length} existing subcategor
                {originalSubs.length === 1 ? "y" : "ies"}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className={`p-1.5 rounded-full transition ${
              isDark ? "hover:bg-[#2A2A2A]" : "hover:bg-gray-100"
            }`}
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ─── Scrollable body ─── */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-4 space-y-5"
        >
          {/* Image + Name side by side */}
          <div className="flex gap-4">
            <div className="shrink-0">
              <input
                ref={imageInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleImageChange}
                className="hidden"
                id="category-image"
              />
              <label
                htmlFor="category-image"
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleImageDrop}
                className={`block w-28 h-28 rounded-lg border-2 border-dashed flex items-center justify-center overflow-hidden cursor-pointer transition ${
                  isDragging
                    ? "border-[#C3110C] bg-[#C3110C]/5"
                    : isDark
                      ? "border-[#3A3A3A] bg-[#242424] hover:border-[#C3110C]"
                      : "border-gray-300 bg-gray-50 hover:border-[#C3110C]"
                }`}
              >
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center px-2">
                    <ImageIcon
                      className={`w-6 h-6 mx-auto mb-1 ${
                        isDark ? "text-gray-500" : "text-gray-400"
                      }`}
                    />
                    <span
                      className={`text-[10px] leading-tight ${
                        isDark ? "text-gray-500" : "text-gray-400"
                      }`}
                    >
                      Drop or click
                    </span>
                  </div>
                )}
              </label>
              {imagePreview && (
                <button
                  type="button"
                  onClick={clearImage}
                  className="mt-1 text-[11px] text-red-500 hover:text-red-600 w-28 text-center"
                >
                  Remove image
                </button>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <label
                className={`block text-sm font-medium mb-1 ${
                  isDark ? "text-gray-300" : "text-gray-700"
                }`}
              >
                Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-[#C3110C] ${
                  isDark
                    ? "border-[#2A2A2A] bg-[#242424] text-white"
                    : "border-gray-300 bg-white text-gray-900"
                }`}
                placeholder="e.g. Networking equipment"
              />

              <label
                className={`block text-sm font-medium mb-1 mt-3 ${
                  isDark ? "text-gray-300" : "text-gray-700"
                }`}
              >
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-[#C3110C] resize-none ${
                  isDark
                    ? "border-[#2A2A2A] bg-[#242424] text-white"
                    : "border-gray-300 bg-white text-gray-900"
                }`}
                placeholder="Optional"
              />
            </div>
          </div>

          {/* ─── Subcategories ─── */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div>
                <label
                  className={`text-sm font-medium ${
                    isDark ? "text-gray-300" : "text-gray-700"
                  }`}
                >
                  Subcategories
                </label>
                <p
                  className={`text-[11px] ${
                    isDark ? "text-gray-500" : "text-gray-400"
                  }`}
                >
                  Optional · press Enter in the last field to add another
                </p>
              </div>
              <button
                type="button"
                onClick={addSubRow}
                className={`flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-md border transition ${
                  isDark
                    ? "border-[#2A2A2A] text-gray-300 hover:bg-[#242424]"
                    : "border-gray-300 text-gray-600 hover:bg-gray-50"
                }`}
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>

            {/* Scrollable sub list — caps at 40vh so the modal body doesn't grow forever */}
            <div
              ref={subListRef}
              className={`space-y-2 ${
                subcategories.length > 4
                  ? "max-h-[40vh] overflow-y-auto pr-1 -mr-1"
                  : ""
              }`}
            >
              {subcategories.length === 0 && (
                <div
                  className={`text-center py-4 text-xs rounded-lg border border-dashed ${
                    isDark
                      ? "border-[#2A2A2A] text-gray-500"
                      : "border-gray-200 text-gray-400"
                  }`}
                >
                  No subcategories yet — click{" "}
                  <strong className={isDark ? "text-gray-300" : "text-gray-600"}>
                    Add
                  </strong>{" "}
                  to create one.
                </div>
              )}

              {subcategories.map((sub, index) => (
                <div
                  key={sub._key}
                  className="flex items-center gap-2 group"
                >
                  <div className="relative flex-1">
                    <input
                      type="text"
                      data-subkey={sub._key}
                      value={sub.name}
                      onChange={(e) => updateSubName(index, e.target.value)}
                      onKeyDown={(e) => handleSubKeyDown(e, index)}
                      placeholder={`Subcategory ${index + 1}`}
                      className={`w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-[#C3110C] pr-16 ${
                        isDark
                          ? "border-[#2A2A2A] bg-[#242424] text-white"
                          : "border-gray-300 bg-white text-gray-900"
                      }`}
                    />
                    <span
                      className={`absolute right-2 top-1/2 -translate-y-1/2 text-[10px] uppercase tracking-wide font-semibold px-1.5 py-0.5 rounded ${
                        sub.isNew
                          ? isDark
                            ? "text-green-400 bg-green-400/10"
                            : "text-green-700 bg-green-100"
                          : isDark
                            ? "text-gray-500 bg-[#2A2A2A]"
                            : "text-gray-500 bg-gray-100"
                      }`}
                    >
                      {sub.isNew ? "New" : "Saved"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeSubRow(index)}
                    className={`p-2 rounded-lg border transition ${
                      isDark
                        ? "border-[#2A2A2A] text-gray-400 hover:text-red-500 hover:border-red-500"
                        : "border-gray-300 text-gray-400 hover:text-red-500 hover:border-red-500"
                    }`}
                    title="Remove subcategory"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Pending deletions — undo banner */}
            {hasPendingDeletes && (
              <div
                className={`mt-3 p-2.5 rounded-lg text-xs border ${
                  isDark
                    ? "bg-red-900/20 border-red-700/40 text-red-200"
                    : "bg-red-50 border-red-200 text-red-800"
                }`}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span className="font-semibold">
                    {pendingDeletes.length} subcategor
                    {pendingDeletes.length === 1 ? "y" : "ies"} will be deleted
                    on save
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {pendingDeletes.map((d, i) => (
                    <button
                      key={`${d.row.id}-${i}`}
                      type="button"
                      onClick={() => undoDelete(i)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border transition ${
                        isDark
                          ? "border-red-700/50 hover:bg-red-900/30 text-red-200"
                          : "border-red-200 hover:bg-red-100 text-red-700"
                      }`}
                      title="Undo removal"
                    >
                      <Undo2 className="w-3 h-3" />
                      {d.row.name || "(unnamed)"}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ─── Active toggle ─── */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsActive(!isActive)}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                isActive ? "bg-[#C3110C]" : isDark ? "bg-[#2A2A2A]" : "bg-gray-200"
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                  isActive ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
            <div>
              <span
                className={`text-sm font-medium ${
                  isDark ? "text-gray-300" : "text-gray-700"
                }`}
              >
                {isActive ? "Active" : "Inactive"}
              </span>
              <p
                className={`text-[11px] ${
                  isDark ? "text-gray-500" : "text-gray-400"
                }`}
              >
                {isActive
                  ? "Visible to customers on the storefront"
                  : "Hidden from the storefront"}
              </p>
            </div>
          </div>

          {category && !isActive && (
            <div
              className={`rounded-lg p-3 text-xs flex gap-2 ${
                isDark
                  ? "bg-yellow-900/20 text-yellow-200 border border-yellow-700/50"
                  : "bg-yellow-50 text-yellow-800 border border-yellow-200"
              }`}
            >
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <p>
                <strong>Important:</strong> Products under this category will
                be hidden from the storefront until it's re-activated.
              </p>
            </div>
          )}
        </form>

        {/* ─── Sticky footer ─── */}
        <div
          className={`flex items-center justify-end gap-3 px-6 py-4 border-t shrink-0 ${
            isDark ? "border-[#2A2A2A]" : "border-gray-200"
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className={`px-4 py-2 text-sm font-medium rounded-lg border transition disabled:opacity-50 ${
              isDark
                ? "border-[#2A2A2A] text-gray-300 hover:bg-[#242424]"
                : "border-gray-300 text-gray-700 hover:bg-gray-50"
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-[#C3110C] text-white hover:bg-[#740A03] transition flex items-center gap-2 disabled:opacity-50"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {category ? "Save changes" : "Create category"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CategoryFormModal;