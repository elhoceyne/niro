import api from "@/config/axios.js";

function toPostFormData(postData, isUpdate = false) {
  if (postData instanceof FormData) {
    if (isUpdate && !postData.has("_method")) {
      postData.append("_method", "PUT");
    }
    return postData;
  }

  const formData = new FormData();
  if (postData?.title !== undefined) {
    formData.append("title", postData.title ?? "");
  }
  if (postData?.content !== undefined) {
    formData.append("content", postData.content ?? "");
  }
  if (Array.isArray(postData?.uploaded_images)) {
    for (const file of postData.uploaded_images) {
      if (file instanceof Blob) {
        formData.append("uploaded_images[]", file);
      }
    }
  }
  if (Array.isArray(postData?.keep_photo_ids)) {
    for (const photoId of postData.keep_photo_ids) {
      formData.append("keep_photo_ids[]", photoId);
    }
  }
  if (isUpdate) {
    formData.append("_method", "PUT");
  }
  return formData;
}

export async function fetchPosts(params = {}, config = {}) {
  const { data } = await api.get("/posts", { silent: true, ...config, params });
  return data;
}

export async function fetchPost(id, config = {}) {
  const { data } = await api.get(`/posts/${id}`, { silent: true, ...config });
  return data;
}

export async function createPost(postData) {
  const payload = toPostFormData(postData, false);
  const { data } = await api.post("/posts", payload, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function updatePost(id, postData) {
  const payload = toPostFormData(postData, true);
  const { data } = await api.post(`/posts/${id}`, payload, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function deletePost(id) {
  const { data } = await api.delete(`/posts/${id}`);
  return data;
}
