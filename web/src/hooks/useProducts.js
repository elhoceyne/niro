import { useEffect, useActionState } from "react";
import { atom, useAtom } from "jotai";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import { fetchProducts, createProduct, updateProduct, deleteProduct } from "@/services/products.js";

export const productsAtom = atom([]);
export const productsTotalPagesAtom = atom(1);
export const productsRefreshAtom = atom(0);

export function useProducts(params = {}) {
  const [, setProducts] = useAtom(productsAtom);
  const [, setTotalPages] = useAtom(productsTotalPagesAtom);
  const [refresh] = useAtom(productsRefreshAtom);

  const reload = () => {
    fetchProducts(params).then((res) => {
      setProducts(res.data ?? []);
      setTotalPages(res.last_page ?? 1);
    }).catch(() => {});
  };

  useEffect(() => {
    reload();
  }, [refresh, params.page]);

  return reload;
}

export function useProductMutation(action, productData, onSuccess) {
  const [, increment] = useAtom(productsRefreshAtom);

  const [state, dispatch, isPending] = useActionState(async (prev, payload) => {
    try {
      if (action === "add") {
        await createProduct(payload);
      } else {
        await updateProduct(productData.id, payload);
      }
      toast.success(`Product ${action}ed`, {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
      });
      increment((r) => r + 1);
      onSuccess?.();
      return { success: true };
    } catch {
      return { error: true };
    }
  }, null);

  return { state, dispatch, isPending };
}

export function useDeleteProduct() {
  const [, increment] = useAtom(productsRefreshAtom);

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "Do you really want to delete this product? This action cannot be undone!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
      cancelButtonText: "Cancel",
    });
    if (result.isConfirmed) {
      await deleteProduct(id).catch(() => {});
      toast.success("Product deleted successfully", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
      });
      increment((r) => r + 1);
    }
  };

  return handleDelete;
}
