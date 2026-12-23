const $ = (selector) => document.querySelector(selector);

const rupiah = (angka) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(angka);

const simpan = (key, data) =>
    localStorage.setItem(key, JSON.stringify(data));

const baca = (key, fallback) => {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : fallback;
    } catch {
        return fallback;
    }
};


// Data produk diambil dari database MySQL.
let products = [];

let orders = baca("risolOrders", []);
let testimonials = baca("risolTestimonials", []);
let cart = [];

// Mengambil data produk dari API.
async function loadProducts() {
    try {
        const response = await fetch(
            "/github/BelajarGithubProjectRisol4/api_produk.php"
        );

        const hasil = await response.json();

        if (!response.ok || !hasil.status) {
            throw new Error(hasil.pesan || "Gagal mengambil produk.");
        }

        products = hasil.data.map(produk => ({
            id: Number(produk.id_produk),
            name: produk.nama_produk,
            price: Number(produk.harga),
            stock: Number(produk.stok),
            description: produk.deskripsi || "Risol lezat pilihan.",
            icon: "🥟"
        }));

        return products;

    } catch (error) {
        console.error("Gagal memuat produk:", error);
        alert("Produk gagal dimuat dari database.");
        throw error;
    }
}


let nextProductId = Math.max(0, ...products.map(p => p.id)) + 1;
let nextOrderId = Math.max(1000, ...orders.map(o => o.id)) + 1;

// Navigasi halaman
document.querySelectorAll(".nav-link").forEach(button => {
    button.addEventListener("click", () => {
        document.querySelectorAll(".page").forEach(page =>
            page.classList.remove("active")
        );

        document.querySelectorAll(".nav-link").forEach(nav =>
            nav.classList.remove("active")
        );

        $("#" + button.dataset.page).classList.add("active");
        button.classList.add("active");

        if (button.dataset.page === "admin") {
            renderAdmin();
        }

        window.scrollTo({ top: 0, behavior: "smooth" });
    });
});

// Katalog produk

function renderProducts() {
    const daftarFoto = {
        "Risol Mayo": "mayo.jpg",
        "Risol Choco Cruncy": "risol cruncy.jpg",
        "Risol Matcha": "matcha.jpg"
    };

    $("#productList").innerHTML = products.map(product => {
        const foto = daftarFoto[product.name] || "risol.jpeg";

        return `
            <article class="produk-card">
                <div class="produk-foto">
                    <img
                        src="../src/assets/${foto}"
                        alt="${escapeHTML(product.name)}"
                    >
                    <span class="label-stok">
                        ${product.stock > 0 ? "Stok tersedia" : "Stok habis"}
                    </span>
                </div>

                <div class="produk-info">
                    <h3>${escapeHTML(product.name)}</h3>

                    <p class="deskripsi">
                        ${escapeHTML(product.description)}
                    </p>

                    <p class="harga">
                        ${rupiah(product.price)} <small>/ pcs</small>
                    </p>

                    <p class="stok">
                        Stok: <span>${product.stock}</span> pcs
                    </p>

                    <button
                        class="tombol-pesan"
                        data-add="${product.id}"
                        ${product.stock <= 0 ? "disabled" : ""}
                    >
                        Pesan Sekarang
                    </button>
                </div>
            </article>
        `;
    }).join("");

    document.querySelectorAll("[data-add]").forEach(button => {
        button.addEventListener("click", () => {
            const id = Number(button.dataset.add);
            const product = products.find(p => p.id === id);

            if (!product || product.stock <= 0) {
                alert("Stok produk habis.");
                return;
            }

            const inCart = cart.find(item => item.id === id);

            if (inCart) {
                if (inCart.quantity >= product.stock) {
                    alert("Jumlah melebihi stok tersedia.");
                    return;
                }
                inCart.quantity++;
            } else {
                cart.push({ id, quantity: 1 });
            }

            renderCart();
            alert(product.name + " berhasil ditambahkan ke keranjang.");
        });
    });
}

// Keranjang
function renderCart() {
    const totalItem = cart.reduce((sum, item) => sum + item.quantity, 0);
    $("#cartCount").textContent = totalItem;

    if (cart.length === 0) {
        $("#cartItems").innerHTML =
            '<p class="muted">Keranjang masih kosong.</p>';
        $("#cartTotal").textContent = rupiah(0);
        return;
    }

    $("#cartItems").innerHTML = cart.map(item => {
        const product = products.find(p => p.id === item.id);
        if (!product) return "";

        return `
            <div class="cart-row">
                <div>
                    <strong>${escapeHTML(product.name)}</strong>
                    <p>${item.quantity} x ${rupiah(product.price)}</p>
                </div>
                <div>
                    <strong>${rupiah(item.quantity * product.price)}</strong>
                    <br>
                    <button type="button" data-remove="${item.id}">
                        Hapus
                    </button>
                </div>
            </div>
        `;
    }).join("");

    $("#cartTotal").textContent = rupiah(calculateTotal());

    document.querySelectorAll("[data-remove]").forEach(button => {
        button.addEventListener("click", () => {
            cart = cart.filter(item =>
                item.id !== Number(button.dataset.remove)
            );
            renderCart();
        });
    });
}

function calculateTotal() {
    return cart.reduce((sum, item) => {
        const product = products.find(p => p.id === item.id);
        return sum + (product ? product.price * item.quantity : 0);
    }, 0);
}

$("#showCart").addEventListener("click", () => {
    $("#shop").classList.add("active");
    document.querySelectorAll(".page").forEach(page => {
        if (page.id !== "shop") page.classList.remove("active");
    });

    $("#checkout").scrollIntoView({ behavior: "smooth" });
});

$("#clearCart").addEventListener("click", () => {
    cart = [];
    renderCart();
});

// Metode pengantaran atau ambil sendiri
function updateMethod() {
    const delivery = $("#method").value === "delivery";

    $("#addressGroup").hidden = !delivery;
    $("#pickupGroup").hidden = delivery;

    $("#address").required = delivery;
    $("#pickupTime").required = !delivery;
}

$("#method").addEventListener("change", updateMethod);



// Membuat pesanan dan menyimpan ke MySQL
$("#orderForm").addEventListener("submit", async event => {
    event.preventDefault();

    if (cart.length === 0) {
        alert("Keranjang masih kosong. Tambahkan produk dahulu.");
        return;
    }

    const method = $("#method").value;
    const pickupTime = $("#pickupTime").value;

    if (method === "pickup" && !pickupTime) {
        alert("Silakan tentukan waktu pengambilan.");
        return;
    }

    if (
        method === "pickup" &&
        new Date(pickupTime) <= new Date()
    ) {
        alert("Waktu pengambilan harus di masa mendatang.");
        return;
    }

    // Periksa stok terbaru sebelum membuat pesanan.
    for (const item of cart) {
        const product = products.find(p => p.id === item.id);

        if (!product || item.quantity > product.stock) {
            alert("Stok berubah. Periksa kembali keranjang.");

            await loadProducts();
            renderProducts();
            renderCart();
            return;
        }
    }

    // Siapkan data pesanan untuk dikirim ke PHP.
    const orderData = {
        nama: $("#customerName").value.trim(),
        no_hp: $("#phone").value.trim(),
        metode: method,
        alamat: method === "delivery"
            ? $("#address").value.trim()
            : "",
        waktu_ambil: method === "pickup"
            ? pickupTime.replace("T", " ") + ":00"
            : null,
        catatan: $("#notes").value.trim(),
        items: cart.map(item => ({
            productId: item.id,
            quantity: item.quantity
        }))
    };

    if (!orderData.nama || !orderData.no_hp) {
        alert("Nama dan nomor HP wajib diisi.");
        return;
    }

    if (method === "delivery" && !orderData.alamat) {
        alert("Alamat pengantaran wajib diisi.");
        return;
    }

    try {
        const response = await fetch(
            "/github/BelajarGithubProjectRisol4/buat_pesanan.php",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "same-origin",
                body: JSON.stringify(orderData)
            }
        );

        const hasil = await response.json();

        if (!response.ok || !hasil.status) {
            throw new Error(
                hasil.pesan || "Pesanan gagal disimpan."
            );
        }

        alert(
            "Pesanan #" + hasil.id_pesanan +
            " berhasil dibuat!\nTotal: " + rupiah(hasil.total)
        );

        // Kosongkan keranjang setelah pesanan berhasil disimpan.
        cart = [];

        // Ambil stok terbaru dari database.
        await loadProducts();

        renderProducts();
        renderCart();

        $("#orderForm").reset();
        updateMethod();

    } catch (error) {
        console.error("Checkout gagal:", error);
        alert(error.message || "Tidak dapat terhubung ke server.");
    }
});

// Login demo admin
$("#loginForm").addEventListener("submit", event => {
    event.preventDefault();

    const username = $("#adminUser").value.trim();
    const password = $("#adminPassword").value;

    // Hanya untuk demonstrasi tampilan frontend.
    if (username === "admin" && password === "risol123") {
        $("#adminLogin").hidden = true;
        $("#adminDashboard").hidden = false;
        $("#loginMessage").textContent = "";
        renderAdmin();
    } else {
        $("#loginMessage").textContent =
            "Username atau password demo tidak sesuai.";
    }
});

$("#logoutButton").addEventListener("click", async () => {
    try {
        const response = await fetch(
            "/github/BelajarGithubProjectRisol4/logout.php",
            {
                method: "POST",
                credentials: "same-origin"
            }
        );

        const hasil = await response.json();

        if (!response.ok) {
            throw new Error(hasil.pesan || "Logout gagal.");
        }

        $("#adminDashboard").hidden = true;
        $("#adminLogin").hidden = false;
        $("#adminPassword").value = "";

        alert(hasil.pesan);

    } catch (error) {
        alert(error.message || "Tidak dapat terhubung ke server.");
    }
});

// Pengelolaan produk dan stok

$("#productForm").addEventListener("submit", async event => {
    event.preventDefault();

    const name = $("#newProductName").value.trim();
    const price = Number($("#newProductPrice").value);
    const stock = Number($("#newProductStock").value);

    // Validasi awal di frontend
    if (!name || name.length > 100 || !Number.isFinite(price) ||
        price <= 0 || !Number.isInteger(stock) || stock < 0) {
        alert("Periksa nama, harga, dan stok produk.");
        return;
    }

    try {
        // Mengirim data ke backend PHP
        const response = await fetch(
            "/github/BelajarGithubProjectRisol4/tambah_produk.php",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    nama_produk: name,
                    harga: price,
                    stok: stock
                })
            }
        );

        const hasil = await response.json();

        if (!response.ok) {
            throw new Error(hasil.pesan || "Produk gagal ditambahkan.");
        }

        // Memperbarui tampilan setelah database berhasil menyimpan
        products.push({
            id: Number(hasil.id_produk),
            name,
            price,
            stock,
            description: "Risol lezat pilihan.",
            icon: "🥟"
        });

        saveAll();
        $("#productForm").reset();
        renderProducts();
        renderAdmin();

        alert(hasil.pesan);

    } catch (error) {
        alert(error.message || "Tidak dapat terhubung ke server.");
    }
});

function editStock(id) {
    const product = products.find(p => p.id === id);
    if (!product) return;

    const answer = prompt(
        "Masukkan stok baru untuk " + product.name,
        product.stock
    );

    if (answer === null) return;

    const stock = Number(answer);

    if (!Number.isInteger(stock) || stock < 0) {
        alert("Stok harus berupa angka bulat nol atau lebih.");
        return;
    }

    product.stock = stock;
    saveAll();
    renderProducts();
    renderAdmin();
}


function deleteProduct(id) {
    const product = products.find(p => p.id === id);
    if (!product) return;

    if (!confirm("Hapus produk " + product.name + "?")) return;

    products = products.filter(p => p.id !== id);
    cart = cart.filter(item => item.id !== id);

    saveAll();
    renderProducts();
    renderCart();
    renderAdmin();
}

// Pengelolaan status pesanan
function changeStatus(id, status) {
    const order = orders.find(o => o.id === id);
    if (!order) return;

    const allowed = [
        "Pesanan Masuk",
        "Diproses",
        "Diantar",
        "Siap Diambil",
        "Selesai"
    ];

    if (!allowed.includes(status)) return;

    order.status = status;
    saveAll();
    renderAdmin();
    updateTestimonialOptions();
    renderTestimonials();
}

// Dashboard admin
function renderAdmin() {
    $("#orderStat").textContent = orders.length;
    $("#productStat").textContent = products.length;
    $("#testimonialStat").textContent = testimonials.length;

    $("#adminProductList").innerHTML = products.map(p => `
        <tr>
            <td>${escapeHTML(p.name)}</td>
            <td>${rupiah(p.price)}</td>
            <td>${p.stock}</td>
            <td>
                <button class="table-action" data-edit-stock="${p.id}">
                    Ubah Stok
                </button>
                <button class="table-action delete-action"
                    data-delete-product="${p.id}">
                    Hapus
                </button>
            </td>
        </tr>
    `).join("");

    document.querySelectorAll("[data-edit-stock]").forEach(button => {
        button.addEventListener("click", () =>
            editStock(Number(button.dataset.editStock))
        );
    });

    document.querySelectorAll("[data-delete-product]").forEach(button => {
        button.addEventListener("click", () =>
            deleteProduct(Number(button.dataset.deleteProduct))
        );
    });

    const statuses = [
        "Pesanan Masuk", "Diproses", "Diantar",
        "Siap Diambil", "Selesai"
    ];

    $("#adminOrderList").innerHTML = orders.length
        ? orders.map(order => `
            <tr>
                <td>
                    <strong>${escapeHTML(order.name)}</strong><br>
                    ${escapeHTML(order.phone)}<br>
                    <span class="muted">#${order.id}</span>
                </td>
                <td>${order.items.map(item =>
                    escapeHTML(item.name) + " x " + item.quantity
                ).join("<br>")}</td>
                <td>
                    ${order.method === "delivery" ? "Diantar" : "Ambil sendiri"}
                    <br>
                    ${escapeHTML(order.address || order.pickupTime || "-")}
                </td>
                <td>${rupiah(order.total)}</td>
                <td><span class="status-badge">
                    ${escapeHTML(order.status)}
                </span></td>
                <td>
                    <select data-order-status="${order.id}">
                        ${statuses.map(status => `
                            <option value="${status}"
                                ${order.status === status ? "selected" : ""}>
                                ${status}
                            </option>
                        `).join("")}
                    </select>
                </td>
            </tr>
        `).join("")
        : '<tr><td colspan="6">Belum ada pesanan.</td></tr>';

    document.querySelectorAll("[data-order-status]").forEach(select => {
        select.addEventListener("change", () => {
            changeStatus(Number(select.dataset.orderStatus), select.value);
        });
    });

    $("#adminTestimonialList").innerHTML = testimonials.length
        ? testimonials.map(t => `
            <div class="testimonial-card">
                <strong>${escapeHTML(t.name)}</strong>
                <p>${escapeHTML(t.text)}</p>
                <small>Pesanan #${t.orderId}</small>
            </div>
        `).join("")
        : '<p class="muted">Belum ada testimoni.</p>';
}

// Testimoni hanya untuk pesanan berstatus selesai
function updateTestimonialOptions() {
    const previous = $("#testimonialOrder").value;
    const eligible = orders.filter(order =>
        order.status === "Selesai" &&
        !testimonials.some(t => t.orderId === order.id)
    );

    $("#testimonialOrder").innerHTML =
        '<option value="">Pilih pesanan yang selesai</option>' +
        eligible.map(order => `
            <option value="${order.id}">
                Pesanan #${order.id} - ${escapeHTML(order.name)}
            </option>
        `).join("");

    if (eligible.some(order => String(order.id) === previous)) {
        $("#testimonialOrder").value = previous;
    }
}

$("#testimonialForm").addEventListener("submit", event => {
    event.preventDefault();

    const orderId = Number($("#testimonialOrder").value);
    const order = orders.find(o => o.id === orderId);
    const message = $("#testimonialText").value.trim();

    if (!order || order.status !== "Selesai") {
        alert("Testimoni hanya dapat diberikan setelah pesanan selesai.");
        return;
    }

    if (testimonials.some(t => t.orderId === orderId)) {
        alert("Pesanan ini sudah memiliki testimoni.");
        return;
    }

    if (!message) {
        alert("Testimoni tidak boleh kosong.");
        return;
    }

    testimonials.push({
        orderId,
        name: order.name,
        text: message
    });

    saveAll();
    $("#testimonialForm").reset();
    updateTestimonialOptions();
    renderTestimonials();
    renderAdmin();

    alert("Testimoni berhasil ditambahkan.");
});

function renderTestimonials() {
    $("#testimonialList").innerHTML = testimonials.length
        ? testimonials.map(t => `
            <article class="testimonial-card">
                <strong>${escapeHTML(t.name)}</strong>
                <p>“${escapeHTML(t.text)}”</p>
                <small>Pesanan #${t.orderId}</small>
            </article>
        `).join("")
        : '<p class="muted">Belum ada testimoni pelanggan.</p>';
}

function saveAll() {
    simpan("risolProducts", products);
    simpan("risolOrders", orders);
    simpan("risolTestimonials", testimonials);
}

// Mencegah teks dari input ditafsirkan sebagai HTML.
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}


 // Jalankan saat halaman pertama kali dibuka.
async function initializeApp() {
    updateMethod();

    try {
        await loadProducts();

        renderProducts();
        renderCart();
        renderAdmin();
        renderTestimonials();
        updateTestimonialOptions();

        console.log("Produk berhasil dimuat dari database.");

    } catch (error) {
        console.error("Inisialisasi aplikasi gagal:", error);
    }
}

initializeApp();


function pesanProduk(namaProduk, harga, idStok) {
  const elemenStok = document.getElementById(idStok);
  const stok = Number(elemenStok.textContent);

  if (stok <= 0) {
    alert("Maaf, stok " + namaProduk + " sudah habis.");
    return;
  }

  const konfirmasi = confirm(
    "Pesan " + namaProduk +
    " seharga Rp" + harga.toLocaleString("id-ID") +
    " per pcs?"
  );

  if (!konfirmasi) return;

  elemenStok.textContent = stok - 1;

  if (stok - 1 === 0) {
    const tombol = elemenStok
      .closest(".produk-info")
      .querySelector(".tombol-pesan");

    tombol.disabled = true;
    tombol.textContent = "Stok Habis";

    const label = elemenStok
      .closest(".produk-card")
      .querySelector(".label-stok");

    label.textContent = "Stok habis";
    label.style.background = "#eeeeee";
    label.style.color = "#666666";
  }

  alert("Simulasi pemesanan " + namaProduk + " berhasil!");
}
// Mencari riwayat pesanan pelanggan dari database
$("#historyForm").addEventListener("submit", async event => {
    event.preventDefault();

    const nama = $("#historyName").value.trim();
    const noHp = $("#historyPhone").value.trim();
    const hasilRiwayat = $("#historyResult");

    hasilRiwayat.innerHTML = "<p>Sedang mencari pesanan...</p>";

    try {
        const url =
            "/github/BelajarGithubProjectRisol4/riwayat_pesanan.php" +
            "?nama=" + encodeURIComponent(nama) +
            "&no_hp=" + encodeURIComponent(noHp);

        const response = await fetch(url);
        const hasil = await response.json();

        if (!response.ok || !hasil.status) {
            throw new Error(hasil.pesan || "Gagal mengambil riwayat.");
        }

        if (hasil.data.length === 0) {
            hasilRiwayat.innerHTML =
                "<p>Belum ada pesanan dengan data tersebut.</p>";
            return;
        }

        hasilRiwayat.innerHTML = hasil.data.map(order => {
            const daftarProduk = order.items.map(item => `
                <li>
                    ${escapeHTML(item.nama_produk)}
                    (${item.jumlah} pcs) -
                    ${rupiah(item.subtotal)}
                </li>
            `).join("");

            return `
                <div class="panel" style="margin-top:15px;">
                    <h3>Pesanan #${order.id_pesanan}</h3>
                    <p>Tanggal: ${escapeHTML(order.created_at)}</p>
                    <p>Metode: ${order.metode === "antar"
                        ? "Diantar" : "Ambil sendiri"}</p>
                    <p>Status: <strong>${escapeHTML(order.status)}</strong></p>
                    <p>Produk:</p>
                    <ul>${daftarProduk}</ul>
                    <p>Total: <strong>${rupiah(order.total)}</strong></p>
                </div>
            `;
        }).join("");

    } catch (error) {
        console.error("Riwayat pesanan:", error);
        hasilRiwayat.innerHTML =
            `<p>${escapeHTML(error.message)}</p>`;
    }
});