// =====================================================
// RISOLKU - SCRIPT.JS
// Frontend HTML, CSS, JavaScript
// Backend PHP Native + MySQL API
// =====================================================

const API_BASE =
    "http://localhost/BelajarGithubProjectRisol4/server/index.php";

const STORAGE = {
    cart: "risolku_cart",
    testimonials: "risolku_testimonials",
    trackingToken: "risolku_tracking_token"
};

let products = [];
let cart = loadData(STORAGE.cart, []);
let orders = [];
let testimonials = loadData(STORAGE.testimonials, []);
let adminLoggedIn = false;
let notificationTimer = null;

// =====================================================
// FUNGSI DASAR
// =====================================================

function loadData(key, fallback) {
    try {
        const value = localStorage.getItem(key);
        return value ? JSON.parse(value) : fallback;
    } catch (error) {
        console.error(error);
        return fallback;
    }
}

function saveLocalData() {
    localStorage.setItem(STORAGE.cart, JSON.stringify(cart));
    localStorage.setItem(STORAGE.testimonials, JSON.stringify(testimonials));
}

function rupiah(value) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(Number(value) || 0);
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// =====================================================
// KONEKSI API
// =====================================================

async function apiRequest(route, method = "GET", data = null, id = null) {
    let url = `${API_BASE}?route=${encodeURIComponent(route)}`;

    if (id !== null) {
        url += `&id=${encodeURIComponent(id)}`;
    }

    const options = {
        method,
        credentials: "include",
        headers: {}
    };

    if (data !== null) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(data);
    }

    const response = await fetch(url, options);

    let result;

    try {
        result = await response.json();
    } catch {
        throw new Error("Respons API bukan JSON. Periksa kode PHP.");
    }

    if (
        !response.ok ||
        result.status === false ||
        result.success === false
    ) {
        throw new Error(
            result.message ||
            result.pesan ||
            `Terjadi kesalahan (${response.status})`
        );
    }

    return result;
}

function ambilData(result) {
    if (Array.isArray(result)) return result;
    if (Array.isArray(result.data)) return result.data;
    if (Array.isArray(result.produk)) return result.produk;
    return [];
}

// =====================================================
// NAVIGASI HALAMAN
// =====================================================

document.querySelectorAll(".nav-link").forEach(button => {
    button.addEventListener("click", () => {
        showPage(button.dataset.page);
    });
});

function showPage(pageId) {
    document.querySelectorAll(".page").forEach(page => {
        page.classList.remove("active");
    });

    document.querySelectorAll(".nav-link").forEach(button => {
        button.classList.remove("active");
    });

    document.getElementById(pageId)?.classList.add("active");

    document.querySelector(
        `.nav-link[data-page="${pageId}"]`
    )?.classList.add("active");

    if (pageId === "admin") {
        renderAdmin();
        if (adminLoggedIn) {
            loadAdminOrders();
            loadAdminNotifications();
        }
    }

    if (pageId === "testimonials") {
        renderTestimonials();
    }

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

// =====================================================
// PRODUK DARI DATABASE
// =====================================================

function normalisasiProduk(item) {
    return {
        id: Number(item.id_produk ?? item.id),
        name: item.nama_produk ?? item.name ?? "",
        price: Number(item.harga ?? item.price ?? 0),
        stock: Number(item.stok ?? item.stock ?? 0),
        image: item.foto ?? item.image ?? "",
        description: item.deskripsi ?? item.description ?? ""
    };
}

async function loadProducts() {
    try {
        const result = await apiRequest("produk");

        products = ambilData(result).map(normalisasiProduk);

        cart = cart.filter(item =>
            products.some(product =>
                product.id === Number(item.productId)
            )
        );

        saveLocalData();

        renderProductsOnPage();
        renderCart();
        renderProductStocks();

        if (adminLoggedIn) {
            renderAdminProducts();
        }

    } catch (error) {
        console.error("Gagal memuat produk:", error);

        alert(
            "Produk gagal dimuat dari server.\n" +
            error.message
        );
    }
}

function renderProductsOnPage() {
    document.querySelectorAll(".produk-card").forEach(card => {
        const button = card.querySelector(".tombol-pesan");

        if (!button) return;

        const match = button.getAttribute("onclick")
            ?.match(/pesanProduk\('([^']+)'/);

        if (!match) return;

        const product = products.find(item =>
            item.name === match[1]
        );

        if (!product) return;

        const title = card.querySelector("h3");
        const price = card.querySelector(".harga");
        const description = card.querySelector(".deskripsi");

        if (title) title.textContent = product.name;

        if (price) {
            price.innerHTML =
                `${rupiah(product.price)} <small>/ pcs</small>`;
        }

        if (description && product.description) {
            description.textContent = product.description;
        }

        button.setAttribute(
            "onclick",
            `pesanProduk('${product.name.replace(/'/g, "\\'")}', ${product.price})`
        );
    });
}

function renderProductStocks() {
    const stockTargets = {
        "Risol Mayo": "stok-mayo",
        "Risol Choco Cruncy": "stok-sayur",
        "Risol Matcha": "stok-matcha"
    };

    products.forEach(product => {
        const target = document.getElementById(
            stockTargets[product.name]
        );

        if (target) {
            target.textContent = product.stock;
        }
    });

    document.querySelectorAll(".produk-card").forEach(card => {
        const button = card.querySelector(".tombol-pesan");

        if (!button) return;

        const match = button.getAttribute("onclick")
            ?.match(/pesanProduk\('([^']+)'/);

        const product = match
            ? products.find(item => item.name === match[1])
            : null;

        if (product) {
            button.disabled = product.stock <= 0;

            button.textContent = product.stock <= 0
                ? "Stok Habis"
                : "Pesan Sekarang";
        }
    });
}

// =====================================================
// KERANJANG
// =====================================================

window.pesanProduk = function (name) {
    const product = products.find(item => item.name === name);

    if (!product) {
        return alert("Produk tidak ditemukan.");
    }

    if (product.stock <= 0) {
        return alert("Stok produk sedang habis.");
    }

    const existing = cart.find(item =>
        Number(item.productId) === product.id
    );

    if (existing && existing.quantity >= product.stock) {
        return alert("Jumlah pesanan sudah mencapai batas stok.");
    }

    if (existing) {
        existing.quantity++;
    } else {
        cart.push({
            productId: product.id,
            name: product.name,
            price: product.price,
            quantity: 1
        });
    }

    saveLocalData();
    renderCart();

    alert(`${product.name} berhasil ditambahkan ke keranjang.`);
};

function renderCart() {
    const cartItems = document.getElementById("cartItems");
    const cartCount = document.getElementById("cartCount");
    const cartTotal = document.getElementById("cartTotal");

    if (!cartItems) return;

    const count = cart.reduce(
        (sum, item) => sum + item.quantity, 0
    );

    const total = cart.reduce(
        (sum, item) => sum + item.price * item.quantity, 0
    );

    if (cartCount) cartCount.textContent = count;
    if (cartTotal) cartTotal.textContent = rupiah(total);

    if (!cart.length) {
        cartItems.innerHTML =
            '<p class="muted">Keranjang masih kosong.</p>';
        return;
    }

    cartItems.innerHTML = cart.map(item => `
        <div class="cart-item">
            <div>
                <strong>${escapeHTML(item.name)}</strong>
                <p>${item.quantity} × ${rupiah(item.price)}</p>
            </div>

            <div class="cart-item-actions">
                <button type="button"
                    onclick="ubahJumlahKeranjang(${item.productId}, -1)">−</button>

                <span>${item.quantity}</span>

                <button type="button"
                    onclick="ubahJumlahKeranjang(${item.productId}, 1)">+</button>

                <button type="button"
                    class="remove-item"
                    onclick="hapusDariKeranjang(${item.productId})">
                    Hapus
                </button>
            </div>
        </div>
    `).join("");
}

window.ubahJumlahKeranjang = function (productId, change) {
    const item = cart.find(entry =>
        Number(entry.productId) === Number(productId)
    );

    const product = products.find(entry =>
        entry.id === Number(productId)
    );

    if (!item || !product) return;

    const nextQuantity = item.quantity + change;

    if (nextQuantity <= 0) {
        cart = cart.filter(entry =>
            Number(entry.productId) !== Number(productId)
        );
    } else if (nextQuantity > product.stock) {
        alert("Jumlah melebihi stok yang tersedia.");
        return;
    } else {
        item.quantity = nextQuantity;
    }

    saveLocalData();
    renderCart();
};

window.hapusDariKeranjang = function (productId) {
    cart = cart.filter(item =>
        Number(item.productId) !== Number(productId)
    );

    saveLocalData();
    renderCart();
};

document.getElementById("clearCart")?.addEventListener("click", () => {
    if (!cart.length) return;

    if (confirm("Yakin ingin mengosongkan keranjang?")) {
        cart = [];
        saveLocalData();
        renderCart();
    }
});

document.getElementById("showCart")?.addEventListener("click", () => {
    document.getElementById("checkout")
        ?.scrollIntoView({ behavior: "smooth" });
});

// =====================================================
// METODE PENERIMAAN PESANAN
// =====================================================

const methodSelect = document.getElementById("method");
const addressGroup = document.getElementById("addressGroup");
const pickupGroup = document.getElementById("pickupGroup");
const addressInput = document.getElementById("address");
const pickupInput = document.getElementById("pickupTime");

function updateReceivingMethod() {
    const isDelivery = methodSelect?.value === "delivery";

    if (addressGroup) addressGroup.hidden = !isDelivery;
    if (pickupGroup) pickupGroup.hidden = isDelivery;

    if (addressInput) addressInput.required = isDelivery;
    if (pickupInput) pickupInput.required = !isDelivery;
}

methodSelect?.addEventListener("change", updateReceivingMethod);
updateReceivingMethod();

// =====================================================
// CHECKOUT - SIMPAN PESANAN KE DATABASE
// =====================================================

document.getElementById("orderForm")?.addEventListener(
    "submit",
    async event => {
        event.preventDefault();

        if (!cart.length) {
            alert("Keranjang masih kosong.");
            return;
        }

        const form = event.currentTarget;
        const formData = new FormData(form);

        const method = formData.get("method");

        const nama = String(
            formData.get("customerName") || ""
        ).trim();

        const noHp = String(
            formData.get("phone") || ""
        ).trim();

        const alamat = method === "delivery"
            ? String(formData.get("address") || "").trim()
            : "";

        const waktuAmbil = method === "pickup"
            ? String(formData.get("pickupTime") || "")
            : "";

        const catatan = String(
            formData.get("notes") || ""
        ).trim();

        if (method === "pickup" &&
            (!waktuAmbil || new Date(waktuAmbil) <= new Date())) {
            alert("Pilih waktu pengambilan yang masih akan datang.");
            return;
        }

        for (const item of cart) {
            const product = products.find(product =>
                product.id === Number(item.productId)
            );

            if (!product || item.quantity > product.stock) {
                alert(
                    `Stok ${item.name} tidak mencukupi.`
                );

                await loadProducts();
                return;
            }
        }

        const payload = {
            nama: nama,
            no_hp: noHp,

            metode_pesanan: method === "delivery"
                ? "antar"
                : "ambil",

            alamat: alamat,

            waktu_ambil: waktuAmbil
                ? waktuAmbil.replace("T", " ") + ":00"
                : null,

            catatan: catatan,

            items: cart.map(item => ({
                id_produk: Number(item.productId),
                jumlah: Number(item.quantity)
            }))
        };

        const submitButton = form.querySelector(
            'button[type="submit"]'
        );

        try {
            if (submitButton) submitButton.disabled = true;

            const result = await apiRequest(
                "pesanan",
                "POST",
                payload
            );

            const data = result.data || result;

            const token = data.token_tracking;

            if (token && token.length === 64) {
                localStorage.setItem(
                    STORAGE.trackingToken,
                    token
                );
            }

            const orderId = data.id_pesanan;

            cart = [];
            saveLocalData();

            form.reset();
            updateReceivingMethod();

            renderCart();

            await loadProducts();

            alert(
                "Pesanan berhasil dibuat!\n" +
                "Nomor pesanan: #" + orderId + "\n" +
                "Total: " + rupiah(data.total_harga) +
                "\n\nTerima kasih telah memesan di RisolKu."
            );

            document.getElementById("checkout")
                ?.scrollIntoView({ behavior: "smooth" });

        } catch (error) {
            alert(
                "Pesanan gagal dibuat.\n" + error.message
            );

        } finally {
            if (submitButton) submitButton.disabled = false;
        }
    }
);

// =====================================================
// NOTIFIKASI PELANGGAN
// =====================================================

function buatPanelNotifikasiPelanggan() {
    if (document.getElementById("customerNotificationBox")) {
        return;
    }

    const box = document.createElement("div");

    box.id = "customerNotificationBox";

    box.style.cssText = `
        position: fixed;
        right: 20px;
        bottom: 20px;
        width: 320px;
        max-width: calc(100% - 40px);
        max-height: 350px;
        overflow-y: auto;
        background: #fff8ef;
        color: #422c20;
        border: 1px solid #eee2d6;
        border-radius: 12px;
        padding: 15px;
        box-shadow: 0 5px 20px rgba(0,0,0,.15);
        z-index: 9999;
        display: none;
    `;

    box.innerHTML = `
        <h3 style="margin-bottom:10px;">
            Notifikasi Pesanan
        </h3>
        <div id="customerNotificationList">
            Belum ada notifikasi.
        </div>
    `;

    document.body.appendChild(box);
}

async function loadCustomerNotifications() {
    const token = localStorage.getItem(STORAGE.trackingToken);

    if (!token || token.length !== 64) return;

    try {
        const url =
            `${API_BASE}?route=notifikasi-pelanggan&token=${encodeURIComponent(token)}`;

        const response = await fetch(url, {
            method: "GET",
            credentials: "include"
        });

        const result = await response.json();

        if (!response.ok || result.status === false) {
            throw new Error(result.message || "Gagal mengambil notifikasi.");
        }

        buatPanelNotifikasiPelanggan();

        const box = document.getElementById(
            "customerNotificationBox"
        );

        const list = document.getElementById(
            "customerNotificationList"
        );

        const notifications = result.data || [];

        if (!notifications.length) return;

        box.style.display = "block";

        list.innerHTML = notifications.map(item => `
            <div style="
                border-bottom:1px solid #eee2d6;
                padding:10px 0;
            ">
                <strong>${escapeHTML(item.judul)}</strong>

                <p style="margin:5px 0;">
                    ${escapeHTML(item.pesan)}
                </p>

                <small>
                    ${escapeHTML(item.created_at)}
                </small>
            </div>
        `).join("");

    } catch (error) {
        console.error(
            "Notifikasi pelanggan:",
            error
        );
    }
}

// =====================================================
// LOGIN ADMIN
// =====================================================

document.getElementById("loginForm")?.addEventListener(
    "submit",
    async event => {
        event.preventDefault();

        const username = document.getElementById(
            "adminUser"
        )?.value.trim() || "";

        const password = document.getElementById(
            "adminPassword"
        )?.value || "";

        const message = document.getElementById(
            "loginMessage"
        );

        const button = event.currentTarget.querySelector(
            'button[type="submit"]'
        );

        try {
            if (button) button.disabled = true;

            await apiRequest("login", "POST", {
                username,
                password
            });

            adminLoggedIn = true;

            if (message) message.textContent = "";

            renderAdmin();

            await loadProducts();
            await loadAdminOrders();
            await loadAdminNotifications();

            mulaiPollingAdmin();

        } catch (error) {
            adminLoggedIn = false;

            if (message) {
                message.textContent = error.message;
            }

        } finally {
            if (button) button.disabled = false;
        }
    }
);

// =====================================================
// CEK LOGIN ADMIN
// =====================================================

async function cekLoginAdmin() {
    try {
        const result = await apiRequest("cek-login");

        const data = result.data || result;

        adminLoggedIn = Boolean(
            data.logged_in === true ||
            data.admin ||
            result.logged_in === true
        );

    } catch (error) {
        adminLoggedIn = false;
    }

    renderAdmin();

    if (adminLoggedIn) {
        await loadAdminOrders();
        await loadAdminNotifications();
        mulaiPollingAdmin();
    }
}

// =====================================================
// LOGOUT ADMIN
// =====================================================

document.getElementById("logoutButton")?.addEventListener(
    "click",
    async () => {
        try {
            await apiRequest("logout", "POST");
        } catch (error) {
            console.error(error);
        }

        adminLoggedIn = false;

        if (notificationTimer) {
            clearInterval(notificationTimer);
            notificationTimer = null;
        }

        renderAdmin();

        alert("Berhasil keluar dari dashboard admin.");
    }
);

// =====================================================
// DASHBOARD ADMIN
// =====================================================

function renderAdmin() {
    const loginPanel = document.getElementById("adminLogin");
    const dashboard = document.getElementById("adminDashboard");

    if (loginPanel) {
        loginPanel.hidden = adminLoggedIn;
    }

    if (dashboard) {
        dashboard.hidden = !adminLoggedIn;
    }

    if (!adminLoggedIn) return;

    const productStat = document.getElementById("productStat");
    const orderStat = document.getElementById("orderStat");
    const testimonialStat = document.getElementById("testimonialStat");

    if (productStat) {
        productStat.textContent = products.length;
    }

    if (orderStat) {
        orderStat.textContent = orders.length;
    }

    if (testimonialStat) {
        testimonialStat.textContent = testimonials.length;
    }

    renderAdminProducts();
    renderAdminOrders();
    renderAdminTestimonials();
}

// =====================================================
// PRODUK ADMIN
// =====================================================

function renderAdminProducts() {
    const tbody = document.getElementById("adminProductList");

    if (!tbody) return;

    if (!products.length) {
        tbody.innerHTML =
            '<tr><td colspan="4">Belum ada produk.</td></tr>';
        return;
    }

    tbody.innerHTML = products.map(product => `
        <tr>
            <td>${escapeHTML(product.name)}</td>
            <td>${rupiah(product.price)}</td>
            <td>${product.stock}</td>
            <td>
                <button
                    type="button"
                    class="table-button"
                    onclick="editProduct(${product.id})">
                    Edit
                </button>

                <button
                    type="button"
                    class="table-button danger"
                    onclick="deleteProduct(${product.id})">
                    Hapus
                </button>
            </td>
        </tr>
    `).join("");
}

// =====================================================
// TAMBAH PRODUK
// =====================================================

document.getElementById("productForm")?.addEventListener(
    "submit",
    async event => {
        event.preventDefault();

        const name = document.getElementById(
            "newProductName"
        )?.value.trim() || "";

        const price = Number(
            document.getElementById("newProductPrice")?.value
        );

        const stock = Number(
            document.getElementById("newProductStock")?.value
        );

        if (
            !name ||
            !Number.isFinite(price) ||
            price <= 0 ||
            !Number.isInteger(stock) ||
            stock < 0
        ) {
            alert("Periksa kembali data produk.");
            return;
        }

        try {
            await apiRequest("produk", "POST", {
                nama_produk: name,
                harga: price,
                stok: stock,
                foto: "",
                deskripsi: "Produk RisolKu."
            });

            event.currentTarget.reset();

            await loadProducts();

            renderAdmin();

            alert("Produk berhasil ditambahkan.");

        } catch (error) {
            alert("Gagal menambahkan produk: " + error.message);
        }
    }
);

// =====================================================
// EDIT PRODUK
// =====================================================

window.editProduct = async function (id) {
    const product = products.find(item =>
        item.id === Number(id)
    );

    if (!product) return;

    const name = prompt("Nama produk:", product.name);
    if (name === null) return;

    const price = prompt("Harga produk:", product.price);
    if (price === null) return;

    const stock = prompt("Stok produk:", product.stock);
    if (stock === null) return;

    const parsedPrice = Number(price);
    const parsedStock = Number(stock);

    if (
        !name.trim() ||
        !Number.isFinite(parsedPrice) ||
        parsedPrice <= 0 ||
        !Number.isInteger(parsedStock) ||
        parsedStock < 0
    ) {
        alert("Data produk tidak valid.");
        return;
    }

    try {
        await apiRequest("produk", "PUT", {
            nama_produk: name.trim(),
            harga: parsedPrice,
            stok: parsedStock,
            foto: product.image,
            deskripsi: product.description
        }, id);

        await loadProducts();

        renderAdmin();
        renderCart();

        alert("Produk berhasil diperbarui.");

    } catch (error) {
        alert("Gagal memperbarui produk: " + error.message);
    }
};

// =====================================================
// HAPUS PRODUK
// =====================================================

window.deleteProduct = async function (id) {
    const product = products.find(item =>
        item.id === Number(id)
    );

    if (!product) return;

    if (!confirm(`Hapus produk "${product.name}"?`)) {
        return;
    }

    try {
        await apiRequest("produk", "DELETE", null, id);

        cart = cart.filter(item =>
            Number(item.productId) !== Number(id)
        );

        saveLocalData();

        await loadProducts();

        renderAdmin();
        renderCart();

        alert("Produk berhasil dihapus.");

    } catch (error) {
        alert("Gagal menghapus produk: " + error.message);
    }
};

// =====================================================
// PESANAN ADMIN DARI DATABASE
// =====================================================

function normalisasiPesanan(item) {
    const detail = item.items ||
        item.detail ||
        item.detail_pesanan ||
        [];

    const method = item.metode_pesanan === "antar"
        ? "delivery"
        : "pickup";

    const statusMap = {
        menunggu: "Menunggu",
        diproses: "Diproses",
        selesai: "Selesai",
        dibatalkan: "Dibatalkan"
    };

    return {
        id: Number(item.id_pesanan ?? item.id),
        customerName: item.nama ?? item.nama_pelanggan ?? item.customerName ?? "",
        phone: item.no_hp ?? item.phone ?? "",
        method,
        address: item.alamat ?? "",
        pickupTime: item.waktu_ambil ?? "",
        notes: item.catatan ?? "",
        total: Number(item.total_harga ?? item.total ?? 0),
        status: statusMap[item.status] || item.status,
        items: detail.map(detailItem => ({
            name: detailItem.nama_produk ?? detailItem.name ?? "",
            quantity: Number(detailItem.jumlah ?? detailItem.quantity ?? 0)
        }))
    };
}

async function loadAdminOrders() {
    if (!adminLoggedIn) return;

    try {
        const result = await apiRequest("pesanan");

        orders = ambilData(result).map(normalisasiPesanan);

        renderAdmin();

    } catch (error) {
        console.error("Gagal memuat pesanan admin:", error);
    }
}

function renderAdminOrders() {
    const tbody = document.getElementById("adminOrderList");

    if (!tbody) return;

    if (!orders.length) {
        tbody.innerHTML =
            '<tr><td colspan="6">Belum ada pesanan masuk.</td></tr>';
        return;
    }

    tbody.innerHTML = orders.map(order => {
        const detail = order.items.map(item =>
            `${escapeHTML(item.name)} (${item.quantity})`
        ).join(", ");

        const receiving = order.method === "delivery"
            ? `Diantar: ${escapeHTML(order.address)}`
            : `Ambil sendiri: ${escapeHTML(order.pickupTime || "-")}`;

        const statusOptions = [
            { value: "menunggu", label: "Menunggu" },
            { value: "diproses", label: "Diproses" },
            { value: "selesai", label: "Selesai" },
            { value: "dibatalkan", label: "Dibatalkan" }
        ];

        const currentStatus = {
            Menunggu: "menunggu",
            Diproses: "diproses",
            Selesai: "selesai",
            Dibatalkan: "dibatalkan"
        }[order.status] || order.status;

        return `
            <tr>
                <td>
                    ${escapeHTML(order.customerName)}
                    <br>
                    <small>${escapeHTML(order.phone)}</small>
                </td>

                <td>${detail}</td>

                <td>${receiving}</td>

                <td>${rupiah(order.total)}</td>

                <td>
                    <span class="status status-${escapeHTML(currentStatus)}">
                        ${escapeHTML(order.status)}
                    </span>
                </td>

                <td>
                    <select
                        aria-label="Status pesanan ${order.id}"
                        onchange="ubahStatusPesanan(${order.id}, this.value)">

                        ${statusOptions.map(option => `
                            <option
                                value="${option.value}"
                                ${currentStatus === option.value ? "selected" : ""}>
                                ${option.label}
                            </option>
                        `).join("")}
                    </select>
                </td>
            </tr>
        `;
    }).join("");
}

// =====================================================
// UBAH STATUS PESANAN MELALUI API
// =====================================================

window.ubahStatusPesanan = async function (id, status) {
    const allowed = [
        "menunggu",
        "diproses",
        "selesai",
        "dibatalkan"
    ];

    if (!allowed.includes(status)) return;

    try {
        await apiRequest(
            "pesanan-status",
            "PUT",
            { status: status },
            id
        );

        await loadAdminOrders();
        await loadAdminNotifications();

        alert("Status pesanan berhasil diperbarui.");

    } catch (error) {
        alert("Gagal mengubah status pesanan: " + error.message);

        await loadAdminOrders();
    }
};

// =====================================================
// NOTIFIKASI ADMIN
// =====================================================

function buatPanelNotifikasiAdmin() {
    if (document.getElementById("adminNotificationBox")) {
        return;
    }

    const box = document.createElement("div");

    box.id = "adminNotificationBox";

    box.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        width: 340px;
        max-width: calc(100% - 40px);
        max-height: 400px;
        overflow-y: auto;
        background: #fff8ef;
        color: #422c20;
        border: 1px solid #eee2d6;
        border-radius: 12px;
        padding: 15px;
        box-shadow: 0 5px 20px rgba(0,0,0,.15);
        z-index: 9999;
    `;

    box.innerHTML = `
        <h3 style="margin-bottom:10px;">
            Notifikasi Admin
        </h3>

        <div id="adminNotificationList">
            Memuat notifikasi...
        </div>
    `;

    document.body.appendChild(box);
}

async function loadAdminNotifications() {
    if (!adminLoggedIn) return;

    try {
        const result = await apiRequest("notifikasi-admin");

        buatPanelNotifikasiAdmin();

        const list = document.getElementById(
            "adminNotificationList"
        );

        const notifications = result.data || [];

        if (!notifications.length) {
            list.innerHTML = "Belum ada notifikasi.";
            return;
        }

        list.innerHTML = notifications.map(item => `
            <div style="
                border-bottom:1px solid #eee2d6;
                padding:10px 0;
            ">
                <strong>${escapeHTML(item.judul)}</strong>

                <p style="margin:5px 0;">
                    ${escapeHTML(item.pesan)}
                </p>

                <small>
                    ${escapeHTML(item.created_at)}
                </small>
            </div>
        `).join("");

    } catch (error) {
        console.error("Notifikasi admin:", error);
    }
}

// =====================================================
// POLLING NOTIFIKASI DAN PESANAN
// =====================================================

function mulaiPollingAdmin() {
    if (notificationTimer) {
        clearInterval(notificationTimer);
    }

    notificationTimer = setInterval(async () => {
        if (!adminLoggedIn) return;

        await loadAdminOrders();
        await loadAdminNotifications();

    }, 15000);
}

function mulaiPollingPelanggan() {
    loadCustomerNotifications();

    setInterval(() => {
        loadCustomerNotifications();
    }, 15000);
}

// =====================================================
// TESTIMONI
// =====================================================

function renderTestimonials() {
    const list = document.getElementById("testimonialList");
    const select = document.getElementById("testimonialOrder");

    if (list) {
        if (!testimonials.length) {
            list.innerHTML = `
                <p class="muted">
                    Belum ada testimoni pelanggan.
                </p>
            `;
        } else {
            list.innerHTML = testimonials.map(item => `
                <article class="testimonial-card">
                    <div class="testimonial-stars">★★★★★</div>

                    <p>"${escapeHTML(item.text)}"</p>

                    <strong>${escapeHTML(item.customerName)}</strong>

                    <small>
                        ${new Date(item.createdAt).toLocaleDateString("id-ID")}
                    </small>
                </article>
            `).join("");
        }
    }

    if (select) {
        const previousValue = select.value;

        const completed = orders.filter(order =>
            order.status === "Selesai"
        );

        select.innerHTML =
            '<option value="">Pilih pesanan yang selesai</option>' +

            completed.map(order => `
                <option value="${order.id}">
                    ${escapeHTML(order.customerName)} - ${order.id}
                </option>
            `).join("");

        if (completed.some(order =>
            String(order.id) === previousValue
        )) {
            select.value = previousValue;
        }
    }
}

document.getElementById("testimonialForm")?.addEventListener(
    "submit",
    event => {
        event.preventDefault();

        const orderId = Number(
            document.getElementById("testimonialOrder")?.value
        );

        const text = document.getElementById(
            "testimonialText"
        )?.value.trim() || "";

        const order = orders.find(item =>
            Number(item.id) === orderId &&
            item.status === "Selesai"
        );

        if (!order) {
            alert("Pilih pesanan yang sudah selesai.");
            return;
        }

        if (!text) return;

        testimonials.unshift({
            id: Date.now(),
            orderId,
            customerName: order.customerName,
            text,
            createdAt: new Date().toISOString()
        });

        saveLocalData();

        event.currentTarget.reset();

        renderTestimonials();

        alert("Terima kasih! Testimoni berhasil dikirim.");
    }
);

// =====================================================
// INISIALISASI WEBSITE
// =====================================================

async function initRisolKu() {
    renderCart();
    renderTestimonials();

    await loadProducts();

    await cekLoginAdmin();

    mulaiPollingPelanggan();
}

initRisolKu();