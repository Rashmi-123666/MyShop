
const API_BASE_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

async function apiFetch(url, options = {}, onUnauthorized) {
    const token = localStorage.getItem("token");

    // Replace the local backend URL with the configured backend URL.
    const apiUrl = url.startsWith("http://localhost:5000")
        ? url.replace("http://localhost:5000", API_BASE_URL)
        : url.startsWith("/")
            ? `${API_BASE_URL}${url}`
            : url;

    const headers = {
        ...options.headers
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(apiUrl, {
        ...options,
        headers
    });

    if (response.status === 401 && onUnauthorized) {
        onUnauthorized();
    }

    return response;
}

export default apiFetch;
