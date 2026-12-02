import { useState, useEffect, useCallback } from "react";
import api from "../services/api";
import toast from "react-hot-toast";

export const useCategories = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  const token = localStorage.getItem("token");

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.categories.getAll();
      if (response.success) setCategories(response.data);
    } catch (error) {
      toast.error("Failed to load categories.");
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const task = setTimeout(() => fetchCategories(), 0);
    return () => clearTimeout(task);
  }, [fetchCategories]);

  // ✅ Returns the created category object on success, throws on failure
  const createCategory = async (formData) => {
    try {
      const response = await api.categories.create(formData);
      if (!response?.success) {
        throw new Error(response?.message || "Failed to create category.");
      }
      fetchCategories();
      return response.data; // 👈 return the actual category
    } catch (error) {
      console.error("createCategory failed:", error);
      // Re-throw so the caller decides whether to show a toast or handle it
      throw error;
    }
  };

  // ✅ Returns the updated category object, throws on failure
  const updateCategory = async (id, formData) => {
    try {
      const response = await api.categories.update(id, formData);
      if (!response?.success) {
        throw new Error(response?.message || "Failed to update category.");
      }
      fetchCategories();
      return response.data; // 👈 return the actual category
    } catch (error) {
      console.error("updateCategory failed:", error);
      throw error;
    }
  };

  // ✅ Accepts { reason }, forwards to API, returns true on success
  const deleteCategory = async (id, { reason } = {}) => {
    try {
      const response = await api.categories.delete(id, { reason });

      // apiFetch may return the body OR throw — handle both
      if (!response?.success) {
        const err = new Error(
          response?.message || "Failed to delete category.",
        );
        err.code = "DELETE_BLOCKED";
        err.status = response?.status;
        throw err;
      }

      fetchCategories();
      return true;
    } catch (error) {
      console.error("deleteCategory failed:", error);
      // Normalize so the caller always gets .message
      if (!error.message) error.message = "Failed to delete category.";
      throw error;
    }
  };

  const filteredCategories = categories.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()),
  );

  const totalPages = Math.max(
    1,
    Math.ceil(filteredCategories.length / itemsPerPage),
  );
  const startIndex = ((Number(currentPage) || 1) - 1) * itemsPerPage;
  const paginated = filteredCategories.slice(
    startIndex,
    startIndex + itemsPerPage,
  );

  return {
    categories: paginated,
    allCategories: categories,
    loading,
    search,
    setSearch,
    currentPage,
    setCurrentPage,
    totalPages,
    startIndex,
    itemsPerPage,
    totalItems: filteredCategories.length,
    createCategory,
    updateCategory,
    deleteCategory,
    reload: fetchCategories,
  };
};
