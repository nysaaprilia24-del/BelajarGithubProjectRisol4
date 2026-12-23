<?php
require_once "cors.php";

header("Content-Type: application/json; charset=UTF-8");

session_start();

// Memastikan admin sudah login
if (!isset($_SESSION["id_admin"])) {
    http_response_code(401);
    echo json_encode([
        "status" => false,
        "pesan" => "Akses ditolak. Silakan login terlebih dahulu."
    ]);
    exit;
}

require_once "db_penjualan_risol.php";

// Memastikan request menggunakan POST
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode([
        "status" => false,
        "pesan" => "Metode request tidak diizinkan."
    ]);
    exit;
}

// Mengambil data dari JSON atau form POST
$data = json_decode(file_get_contents("php://input"), true);

if (!is_array($data)) {
    $data = $_POST;
}

// Mengambil data produk
$nama = isset($data["nama_produk"]) && is_string($data["nama_produk"])
    ? trim($data["nama_produk"]) : "";

$harga = $data["harga"] ?? null;
$stok = $data["stok"] ?? null;

// Validasi nama produk
if ($nama === "" || mb_strlen($nama) > 100) {
    http_response_code(422);
    echo json_encode([
        "status" => false,
        "pesan" => "Nama produk wajib diisi dan maksimal 100 karakter."
    ]);
    exit;
}

// Validasi harga
if (
    !is_scalar($harga) ||
    !is_numeric($harga) ||
    !is_finite((float) $harga) ||
    (float) $harga <= 0 ||
    strlen((string) $harga) > 10
) {
    http_response_code(422);
    echo json_encode([
        "status" => false,
        "pesan" => "Harga harus berupa angka lebih dari 0."
    ]);
    exit;
}


// Validasi stok
$stokValid = false;

if (is_int($stok)) {
    $stokValid = $stok >= 0 && $stok <= 2147483647;
} elseif (is_string($stok) && preg_match('/^\d+$/', $stok)) {
    $stokValid = (float) $stok <= 2147483647;
}

if (!$stokValid) {
    http_response_code(422);
    echo json_encode([
        "status" => false,
        "pesan" => "Stok harus berupa bilangan bulat minimal 0."
    ]);
    exit;
}


// Menyimpan produk ke database
$stmt = mysqli_prepare(
    $koneksi,
    "INSERT INTO produk (nama_produk, harga, stok) VALUES (?, ?, ?)"
);

if (!$stmt) {
    http_response_code(500);
    echo json_encode([
        "status" => false,
        "pesan" => "Gagal menyiapkan query."
    ]);
    exit;
}

$harga = (float) $harga;
$stok = (int) $stok;

mysqli_stmt_bind_param($stmt, "sdi", $nama, $harga, $stok);

if (mysqli_stmt_execute($stmt)) {
    http_response_code(201);
    echo json_encode([
        "status" => true,
        "pesan" => "Produk berhasil ditambahkan.",
        "id_produk" => mysqli_insert_id($koneksi)
    ]);
} else {
    http_response_code(500);
    echo json_encode([
        "status" => false,
        "pesan" => "Produk gagal disimpan."
    ]);
}

mysqli_stmt_close($stmt);
?>
