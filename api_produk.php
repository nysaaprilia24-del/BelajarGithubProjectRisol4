
<?php
require_once "cors.php";
require_once "db_penjualan_risol.php";

header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    http_response_code(405);
    echo json_encode([
        "status" => false,
        "pesan" => "Metode request tidak diizinkan."
    ]);
    exit;
}

$query = mysqli_query(
    $koneksi,
    "SELECT id_produk, nama_produk, harga, stok, foto, deskripsi
     FROM produk
     ORDER BY id_produk ASC"
);

if (!$query) {
    http_response_code(500);
    echo json_encode([
        "status" => false,
        "pesan" => "Gagal mengambil data produk."
    ]);
    exit;
}

$produk = [];

while ($row = mysqli_fetch_assoc($query)) {
    $produk[] = $row;
}

echo json_encode([
    "status" => true,
    "data" => $produk
], JSON_UNESCAPED_UNICODE);
?>
