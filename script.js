
/* =========================
   THEME TOGGLE
========================= */

const savedTheme = localStorage.getItem("theme");

if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
}

const themeToggle = document.getElementById("theme-toggle");

if (themeToggle) {
    themeToggle.textContent =
        document.body.classList.contains("dark-mode") ? "☀️" : "🌙";

    themeToggle.addEventListener("click", function () {
        document.body.classList.toggle("dark-mode");

        const isDark = document.body.classList.contains("dark-mode");

        themeToggle.textContent = isDark ? "☀️" : "🌙";
        localStorage.setItem("theme", isDark ? "dark" : "light");
    });
}


/* =========================
   TOAST NOTIFICATIONS
========================= */

// Create toast container automatically
let toastContainer = document.getElementById("toast-container");

if (!toastContainer) {
    toastContainer = document.createElement("div");
    toastContainer.id = "toast-container";
    toastContainer.className = "toast-container";
    document.body.appendChild(toastContainer);
}

// Show a toast
function showToast(message, type = "success") {

    const icons = {
        success: "✓",
        error: "✕",
        login: "👋",
        signup: "🎉",
        guest: "👤",
        lost: "🔍",
        found: "💚"
    };

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;

    const icon = document.createElement("span");
    icon.className = "toast-icon";
    icon.textContent = icons[type] || "✓";

    const text = document.createElement("span");
    text.className = "toast-message";
    text.textContent = message;

    toast.append(icon, text);
    toastContainer.appendChild(toast);

    // Remove toast automatically
    setTimeout(() => {
        toast.classList.add("toast-hide");

        setTimeout(() => toast.remove(), 400);
    }, 3500);
}

// Save notification before redirecting
function queueToast(message, type = "success") {
    sessionStorage.setItem(
        "pendingToast",
        JSON.stringify({ message, type })
    );
}

// Show notification after redirect
const pendingToast = sessionStorage.getItem("pendingToast");

if (pendingToast) {
    sessionStorage.removeItem("pendingToast");

    try {
        const toastData = JSON.parse(pendingToast);

        setTimeout(() => {
            showToast(toastData.message, toastData.type);
        }, 300);
    } catch (error) {
        console.error("Toast error:", error);
    }
}

// Make functions available to other JS files
window.showToast = showToast;
window.queueToast = queueToast;


/* =========================
   CHAT NOTIFICATIONS
========================= */

const notificationBadge = document.getElementById("notification-badge");

function updateNotifications() {

    if (!notificationBadge) return;

    const unread = Number(localStorage.getItem("unreadMessages")) || 0;

    if (unread <= 0) {
        notificationBadge.style.display = "none";
    } else {
        notificationBadge.style.display = "flex";
        notificationBadge.textContent = unread >= 100 ? "99+" : unread;
    }
}

updateNotifications();


/* =========================
   ITEM SEARCH & FILTERS
========================= */

const searchInput = document.getElementById("search-input");
const filterToggle = document.getElementById("filter-toggle");
const filterPanel = document.getElementById("filter-panel");

if (searchInput && filterToggle && filterPanel) {

    let selectedCategory = "all";

    filterToggle.addEventListener("click", () => {
        filterPanel.classList.toggle("show");
    });

    const filterButtons = filterPanel.querySelectorAll("button");

    filterButtons.forEach(button => {

        button.addEventListener("click", () => {

            filterButtons.forEach(btn =>
                btn.classList.remove("active")
            );

            button.classList.add("active");

            selectedCategory = button.dataset.filter;

            applyFilters();
        });

    });

    function applyFilters() {

        const searchText = searchInput.value.toLowerCase();

        const items = document.querySelectorAll(".item-card");

        items.forEach(item => {

            const title = item.dataset.title?.toLowerCase() || "";
            const category = item.dataset.category?.toLowerCase() || "";

            const matchesSearch = title.includes(searchText);

            const matchesCategory =
                selectedCategory === "all" ||
                category === selectedCategory;

            item.style.display =
                matchesSearch && matchesCategory ? "" : "none";

        });
    }

    searchInput.addEventListener("input", applyFilters);

}
