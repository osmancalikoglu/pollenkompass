import axios from "axios";

export const apiClient = axios.create();

if (typeof window !== "undefined") {
  const stored = localStorage.getItem("access-token");
  if (stored) {
    apiClient.defaults.headers.common["Authorization"] = stored;
    axios.defaults.headers.common["Authorization"] = stored;
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      typeof window !== "undefined" &&
      axios.isAxiosError(error) &&
      error.response?.status === 401
    ) {
      localStorage.removeItem("access-token");
      window.location.replace("/");
    }
    return Promise.reject(error);
  }
);
