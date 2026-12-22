// =====================================================
// RISOLKU - SCRIPT.JS
// Frontend HTML, CSS, JavaScript
// Backend PHP Native + MySQL API
// =====================================================

// =====================================================
// KONFIGURASI API
// =====================================================

const API_BASE =
    "http://localhost/BelajarGithubProjectRisol4/server/index.php";

const SERVER_BASE =
    "http://localhost/BelajarGithubProjectRisol4/server/";

const STORAGE = {
    cart: "risolku_cart",
    testimonials: "risolku_testimonials",
    trackingToken: "risolku_tracking_token"
};

// =====================================================
// DATA GLOBAL
// =====================================================

let products = [];
let cart = loadData(STORAGE.cart, []);
let orders = [];
let testimonials = loadData(STORAGE.testimonials, []);

let adminLoggedIn = false;
let notificationTimer = null;
let customerNotificationTimer = null;

// =====================================================
// FUNGSI DASAR
// =====================================================

function loadData(key, fallback) {
    try {
        const value = localStorage.getItem(key);
        return value ? JSON.parse(value) : fallback;
    } catch (error) {
        console.error("Gagal membaca localStorage:", error);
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

function getFotoUrl(foto) {
    if (!foto) return "";

    const value = String(foto).trim();

    if (/^https?:\/\//i.test(value)) {
        return value;
    }

    return "http://localhost/BelajarGithubProjectRisol4/client/src/assets/" +
        value.replace(/^\/+/, "");
}

function ambilData(result) {
    if (Array.isArray(result)) return result;
    if (Array.isArray(result.data)) return result.data;
    if (Array.isArray(result.produk)) return result.produk;
    if (Array.isArray(result.pesanan)) return result.pesanan;
    return [];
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
        if (data instanceof FormData) {
            options.body = data;
        } else {
            options.headers["Content-Type"] = "application/json";
            options.body = JSON.stringify(data);
        }
    }

    const response = await fetch(url, options);

    let result;

    try {
        result = await response.json();
    } catch {
        throw new Error(
            "Respons API bukan JSON. Periksa kode PHP dan URL API."
        );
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

        cart = cart.map(item => {
            const product = products.find(entry =>
                entry.id === Number(item.productId)
            );

            return {
                ...item,
                name: product.name,
                price: product.price,
                quantity: Math.min(
                    Number(item.quantity) || 1,
                    product.stock
                )
            };
        }).filter(item => item.quantity > 0);

        saveLocalData();

        renderProductsOnPage();
        renderCart();

        if (adminLoggedIn) {
            renderAdminProducts();
            renderAdmin();
        }

    } catch (error) {
        console.error("Gagal memuat produk:", error);
        alert("Produk gagal dimuat dari server.\n" + error.message);
    }
}

// =====================================================
// MENAMPILKAN PRODUK DI HALAMAN PELANGGAN
// =====================================================

function renderProductsOnPage() {
    const productList = document.getElementById("productList");

    if (!productList) {
        console.error("Elemen productList tidak ditemukan di HTML.");
        return;
    }

    if (!products.length) {
        productList.innerHTML = `
            <p class="muted">Belum ada produk tersedia.</p>
        `;
        return;
    }

    productList.innerHTML = products.map(product => `
        <article class="produk-card">
            <div class="produk-foto">
                ${
                    product.image
                    ? `
                        <img
                            src="${escapeHTML(getFotoUrl(product.image))}"
                            alt="${escapeHTML(product.name)}"
                        >
                    `
                    : `
                        <div class="product-icon">🥟</div>
                    `
                }

                <span class="label-stok">
                    ${product.stock > 0 ? "Tersedia" : "Stok Habis"}
                </span>
            </div>

            <div class="produk-info">
                <h3>${escapeHTML(product.name)}</h3>

                <p class="deskripsi">
                    ${escapeHTML(
                        product.description || "Produk RisolKu."
                    )}
                </p>

                <p class="harga">
                    ${rupiah(product.price)}
                    <small>/ pcs</small>
                </p>

                <p class="stok">
                    Stok: ${product.stock}
                </p>

                <button
                    type="button"
                    class="tombol-pesan"
                    data-product-id="${product.id}"
                    ${product.stock <= 0 ? "disabled" : ""}
                >
                    ${product.stock <= 0 ? "Stok Habis" : "Pesan Sekarang"}
                </button>
            </div>
        </article>
    `).join("");

    productList.querySelectorAll(".tombol-pesan").forEach(button => {
        button.addEventListener("click", () => {
            const productId = Number(button.dataset.productId);
            pesanProduk(productId);
        });
    });
}

// =====================================================
// KERANJANG
// =====================================================

window.pesanProduk = function (productId) {
    const product = products.find(item =>
        item.id === Number(productId) ||
        item.name === productId
    );

    if (!product) {
        alert("Produk tidak ditemukan.");
        return;
    }

    if (product.stock <= 0) {
        alert("Stok produk sedang habis.");
        return;
    }

    const existing = cart.find(item =>
        Number(item.productId) === product.id
    );

    if (existing && existing.quantity >= product.stock) {
        alert("Jumlah pesanan sudah mencapai batas stok.");
        return;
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
        (sum, item) => sum + Number(item.quantity),
        0
    );

    const total = cart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    if (cartCount) {
        cartCount.textContent = count;
    }

    if (cartTotal) {
        cartTotal.textContent = rupiah(total);
    }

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
                <button
                    type="button"
                    onclick="ubahJumlahKeranjang(${item.productId}, -1)"
                >
                    −
                </button>

                <span>${item.quantity}</span>

                <button
                    type="button"
                    onclick="ubahJumlahKeranjang(${item.productId}, 1)"
                >
                    +
                </button>

                <button
                    type="button"
                    class="remove-item"
                    onclick="hapusDariKeranjang(${item.productId})"
                >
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

document.getElementById("checkoutButton")?.addEventListener("click", () => {
    if (!cart.length) {
        alert("Keranjang masih kosong.");
        return;
    }

    const cartPanel = document.getElementById("cartPanel");
    const orderForm = document.getElementById("orderForm");

    if (cartPanel) cartPanel.hidden = true;
    if (orderForm) orderForm.hidden = false;
});

document.getElementById("backToCart")?.addEventListener("click", () => {
    const orderForm = document.getElementById("orderForm");
    const cartPanel = document.getElementById("cartPanel");

    if (orderForm) orderForm.hidden = true;
    if (cartPanel) cartPanel.hidden = false;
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

    if (addressGroup) {
        addressGroup.hidden = !isDelivery;
    }

    if (pickupGroup) {
        pickupGroup.hidden = isDelivery;
    }

    if (addressInput) {
        addressInput.required = isDelivery;
    }

    if (pickupInput) {
        pickupInput.required = !isDelivery;
    }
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

        if (!nama || !noHp) {
            alert("Nama dan nomor HP wajib diisi.");
            return;
        }

        if (
            method === "pickup" &&
            (!waktuAmbil || new Date(waktuAmbil) <= new Date())
        ) {
            alert("Pilih waktu pengambilan yang masih akan datang.");
            return;
        }

        if (method === "delivery" && !alamat) {
            alert("Alamat pengantaran wajib diisi.");
            return;
        }

        for (const item of cart) {
            const product = products.find(entry =>
                entry.id === Number(item.productId)
            );

            if (!product || item.quantity > product.stock) {
                alert(`Stok ${item.name} tidak mencukupi.`);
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
            if (submitButton) {
                submitButton.disabled = true;
            }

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

            const orderId = data.id_pesanan ?? data.id;
            const totalHarga = data.total_harga ?? 0;

            cart = [];
            saveLocalData();

            form.reset();
            updateReceivingMethod();
            renderCart();

            await loadProducts();

            alert(
                "Pesanan berhasil dibuat!\n" +
                "Nomor pesanan: #" + orderId + "\n" +
                "Total: " + rupiah(totalHarga) +
                "\n\nTerima kasih telah memesan di RisolKu."
            );

            loadCustomerNotifications();

        } catch (error) {
            alert(
                "Pesanan gagal dibuat.\n" +
                error.message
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

    if (!token || token.length !== 64) {
        return;
    }

    try {
        const url =
            `${API_BASE}?route=notifikasi-pelanggan&token=${encodeURIComponent(token)}`;

        const response = await fetch(url, {
            method: "GET",
            credentials: "include"
        });

        const result = await response.json();

        if (!response.ok || result.status === false) {
            throw new Error(
                result.message || "Gagal mengambil notifikasi."
            );
        }

        buatPanelNotifikasiPelanggan();

        const box = document.getElementById("customerNotificationBox");
        const list = document.getElementById("customerNotificationList");
        const notifications = ambilData(result);

        // Hanya tampilkan notifikasi yang belum dibaca
        const belumDibaca = notifications.filter(
            item => Number(item.dibaca) === 0
        );

        if (!belumDibaca.length) {
            box.style.display = "none";
            return;
        }

        box.style.display = "block";

        list.innerHTML = belumDibaca.map(item => `
            <div style="
                border-bottom:1px solid #eee2d6;
                padding:10px 0;
            ">
                <strong>${escapeHTML(item.judul)}</strong>

                <p style="margin:5px 0;">
                    ${escapeHTML(item.pesan)}
                </p>

                <small>${escapeHTML(item.created_at)}</small>
            </div>
        `).join("");

        // Tandai sudah dibaca setelah 5 detik, lalu sembunyikan
        clearTimeout(window.customerNotifTimeout);
        window.customerNotifTimeout = setTimeout(async () => {
            box.style.display = "none";

            try {
                await fetch(
                    `${API_BASE}?route=notifikasi-pelanggan-baca&token=${encodeURIComponent(token)}`,
                    {
                        method: "PUT",
                        credentials: "include"
                    }
                );
            } catch (error) {
                console.error("Gagal tandai notifikasi pelanggan:", error);
            }
        }, 5000);

    } catch (error) {
        console.error("Notifikasi pelanggan:", error);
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

        const message = document.getElementById("loginMessage");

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

            if (message) {
                message.textContent = "";
            }

            document.getElementById("adminPassword").value = "";

            renderAdmin();

            await loadProducts();
            await loadAdminOrders();
            await loadAdminNotifications();

            mulaiPollingAdmin();

        } catch (error) {
            adminLoggedIn = false;

            if (message) {
                message.textContent = error.message;
            } else {
                alert(error.message);
            }

            renderAdmin();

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
        await apiRequest("cek-login");

        adminLoggedIn = true;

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
            console.error("Logout:", error);
        }

        adminLoggedIn = false;
        orders = [];

        if (notificationTimer) {
            clearInterval(notificationTimer);
            notificationTimer = null;
        }

        document.getElementById("adminNotificationBox")?.remove();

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
            <td>
                ${
                    product.image
                    ? `
                        <img
                            src="${escapeHTML(getFotoUrl(product.image))}"
                            alt="${escapeHTML(product.name)}"
                            style="
                                width:55px;
                                height:55px;
                                object-fit:cover;
                                border-radius:8px;
                            "
                        >
                    `
                    : "-"
                }

                <br>

                ${escapeHTML(product.name)}
            </td>

            <td>${rupiah(product.price)}</td>

            <td>${product.stock}</td>

            <td>
                <button
                    type="button"
                    class="table-button"
                    onclick="editProduct(${product.id})"
                >
                    Edit
                </button>

                <button
                    type="button"
                    class="table-button danger"
                    onclick="deleteProduct(${product.id})"
                >
                    Hapus
                </button>
            </td>
        </tr>
    `).join("");
}

// =====================================================
// TAMBAH PRODUK DENGAN FOTO
// =====================================================

document.getElementById("productForm")?.addEventListener(
    "submit",
    async event => {
        event.preventDefault();

        const form = event.currentTarget;

        const name = document.getElementById(
            "newProductName"
        )?.value.trim() || "";

        const price = Number(
            document.getElementById("newProductPrice")?.value
        );

        const stock = Number(
            document.getElementById("newProductStock")?.value
        );

        const photoInput = document.getElementById("newProductPhoto");
        const photo = photoInput?.files?.[0] || null;

        if (
            !name ||
            !Number.isFinite(price) ||
            price <= 0 ||
            !Number.isInteger(stock) ||
            stock < 0
        ) {
            alert("Periksa kembali nama, harga, dan stok produk.");
            return;
        }

        if (photo) {
            const allowedTypes = [
                "image/jpeg",
                "image/png",
                "image/webp"
            ];

            if (!allowedTypes.includes(photo.type)) {
                alert("Foto harus berformat JPG, PNG, atau WEBP.");
                return;
            }

            if (photo.size > 2 * 1024 * 1024) {
                alert("Ukuran foto maksimal 2 MB.");
                return;
            }
        }

        const payload = new FormData();

        payload.append("nama_produk", name);
        payload.append("harga", price);
        payload.append("stok", stock);
        payload.append("deskripsi", "Produk RisolKu.");

        if (photo) {
            payload.append("foto", photo);
        }

        const submitButton = form.querySelector(
            'button[type="submit"]'
        );

        try {
            if (submitButton) submitButton.disabled = true;

            await apiRequest("produk", "POST", payload);

            form.reset();

            await loadProducts();

            renderAdmin();

            alert("Produk berhasil ditambahkan.");

        } catch (error) {
            alert(
                "Gagal menambahkan produk:\n" +
                error.message
            );
        } finally {
            if (submitButton) submitButton.disabled = false;
        }
    }
);

// =====================================================
// EDIT PRODUK DENGAN FOTO OPSIONAL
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

    const replacePhoto = confirm(
        "Apakah kamu ingin mengganti foto produk?\n\n" +
        "Pilih OK untuk memilih foto baru.\n" +
        "Pilih Cancel untuk mempertahankan foto lama."
    );

    let photo = null;

    if (replacePhoto) {
        const input = document.createElement("input");

        input.type = "file";
        input.accept = "image/jpeg,image/png,image/webp";

        photo = await new Promise(resolve => {
            input.addEventListener("change", () => {
                resolve(input.files?.[0] || null);
            });

            input.click();
        });

        if (!photo) {
            alert("Foto tidak dipilih. Edit produk dibatalkan.");
            return;
        }

        if (
            !["image/jpeg", "image/png", "image/webp"]
                .includes(photo.type)
        ) {
            alert("Foto harus berformat JPG, PNG, atau WEBP.");
            return;
        }

        if (photo.size > 2 * 1024 * 1024) {
            alert("Ukuran foto maksimal 2 MB.");
            return;
        }
    }

    const payload = new FormData();

    payload.append("_method", "PUT");
    payload.append("nama_produk", name.trim());
    payload.append("harga", parsedPrice);
    payload.append("stok", parsedStock);
    payload.append("deskripsi", product.description || "");

    if (photo) {
        payload.append("foto", photo);
    }

    try {
        await apiRequest("produk", "POST", payload, id);

        await loadProducts();

        renderAdmin();
        renderCart();

        alert("Produk berhasil diperbarui.");

    } catch (error) {
        alert(
            "Gagal memperbarui produk:\n" +
            error.message
        );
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
        alert(
            "Gagal menghapus produk:\n" +
            error.message
        );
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
        customerName:
            item.nama ??
            item.nama_pelanggan ??
            item.customerName ??
            "",
        phone: item.no_hp ?? item.phone ?? "",
        method: method,
        address: item.alamat ?? "",
        pickupTime: item.waktu_ambil ?? "",
        notes: item.catatan ?? "",
        total: Number(item.total_harga ?? item.total ?? 0),
        status: statusMap[item.status] || item.status,
        items: detail.map(detailItem => ({
            name:
                detailItem.nama_produk ??
                detailItem.name ??
                "",
            quantity: Number(
                detailItem.jumlah ??
                detailItem.quantity ??
                0
            )
        }))
    };
}

async function loadAdminOrders() {
    if (!adminLoggedIn) return;

    try {
        const result = await apiRequest("pesanan");

        orders = ambilData(result).map(normalisasiPesanan);

        renderAdmin();
        renderTestimonials();

    } catch (error) {
        console.error("Gagal memuat pesanan admin:", error);
    }
}

// =====================================================
// MENAMPILKAN PESANAN DI ADMIN
// =====================================================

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
                        onchange="ubahStatusPesanan(${order.id}, this.value)"
                    >
                        ${statusOptions.map(option => `
                            <option
                                value="${option.value}"
                                ${currentStatus === option.value ? "selected" : ""}
                            >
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
            { status },
            id
        );

        await loadAdminOrders();
        await loadAdminNotifications();

        alert("Status pesanan berhasil diperbarui.");

    } catch (error) {
        alert(
            "Gagal mengubah status pesanan:\n" +
            error.message
        );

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
        display: none;
    `;

    box.innerHTML = `
        <h3 style="margin-bottom:10px;">
            Notifikasi Admin
        </h3>

        <div id="adminNotificationList">
            Belum ada notifikasi.
        </div>
    `;

    document.body.appendChild(box);
}

async function loadAdminNotifications() {
    if (!adminLoggedIn) return;

    try {
        const result = await apiRequest("notifikasi-admin");

        buatPanelNotifikasiAdmin();

        const box = document.getElementById("adminNotificationBox");
        const list = document.getElementById("adminNotificationList");
        const notifications = ambilData(result);

        // Hanya tampilkan yang belum dibaca
        const belumDibaca = notifications.filter(
            item => Number(item.dibaca) === 0
        );

        if (!belumDibaca.length) {
            box.style.display = "none";
            return;
        }

        box.style.display = "block";

        list.innerHTML = belumDibaca.map(item => `
            <div style="
                border-bottom:1px solid #eee2d6;
                padding:10px 0;
            ">
                <strong>${escapeHTML(item.judul)}</strong>

                <p style="margin:5px 0;">
                    ${escapeHTML(item.pesan)}
                </p>

                <small>${escapeHTML(item.created_at)}</small>
            </div>
        `).join("");

        // Tandai semua sudah dibaca setelah 5 detik, lalu sembunyikan
        clearTimeout(window.adminNotifTimeout);
        window.adminNotifTimeout = setTimeout(async () => {
            box.style.display = "none";

            try {
                await Promise.all(
                    belumDibaca.map(item =>
                        apiRequest(
                            "notifikasi-baca",
                            "PUT",
                            null,
                            item.id_notifikasi
                        )
                    )
                );
            } catch (error) {
                console.error("Gagal tandai notifikasi admin:", error);
            }
        }, 5000);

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

    if (customerNotificationTimer) {
        clearInterval(customerNotificationTimer);
    }

    customerNotificationTimer = setInterval(() => {
        loadCustomerNotifications();
    }, 15000);
}

// =====================================================
// TESTIMONI
// Catatan: testimoni masih menggunakan localStorage.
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
                    <div class="testimonial-stars">
                        ★★★★★
                    </div>

                    <p>"${escapeHTML(item.text)}"</p>

                    <strong>
                        ${escapeHTML(item.customerName)}
                    </strong>

                    <small>
                        ${new Date(item.createdAt)
                            .toLocaleDateString("id-ID")}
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

// =====================================================
// TESTIMONI DI DASHBOARD ADMIN
// =====================================================

function renderAdminTestimonials() {
    const list = document.getElementById(
        "adminTestimonialList"
    );

    if (!list) return;

    if (!testimonials.length) {
        list.innerHTML = "Belum ada testimoni.";
        return;
    }

    list.innerHTML = testimonials.map(item => `
        <div class="testimonial-card">
            <strong>
                ${escapeHTML(item.customerName)}
            </strong>

            <p>${escapeHTML(item.text)}</p>

            <small>
                ${new Date(item.createdAt)
                    .toLocaleDateString("id-ID")}
            </small>
        </div>
    `).join("");
}

// =====================================================
// FORM KIRIM TESTIMONI
// =====================================================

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

        if (!text) {
            alert("Testimoni tidak boleh kosong.");
            return;
        }

        testimonials.unshift({
            id: Date.now(),
            orderId: orderId,
            customerName: order.customerName,
            text: text,
            createdAt: new Date().toISOString()
        });

        saveLocalData();

        event.currentTarget.reset();

        renderTestimonials();
        renderAdmin();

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

// Jalankan website.
initRisolKu();