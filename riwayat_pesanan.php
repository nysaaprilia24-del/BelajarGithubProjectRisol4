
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

$nama = trim($_GET["nama"] ?? "");
$noHp = trim($_GET["no_hp"] ?? "");

if ($nama === "" || $noHp === "") {
    http_response_code(422);
    echo json_encode([
        "status" => false,
        "pesan" => "Nama dan nomor HP wajib diisi."
    ]);
    exit;
}

$query = "
    SELECT
        ps.id_pesanan,
        ps.metode_pesanan,
        ps.alamat,
        ps.waktu_ambil,
        ps.catatan,
        ps.total_harga,
        ps.status,
        ps.created_at,
        dp.id_produk,
        pr.nama_produk,
        dp.jumlah,
        dp.harga_satuan,
        dp.subtotal
    FROM pelanggan pl
    INNER JOIN pesanan ps
        ON pl.id_pelanggan = ps.id_pelanggan
    LEFT JOIN detail_pesanan dp
        ON ps.id_pesanan = dp.id_pesanan
    LEFT JOIN produk pr
        ON dp.id_produk = pr.id_produk
    WHERE pl.nama = ? AND pl.no_hp = ?
    ORDER BY ps.created_at DESC, dp.id_detail ASC
";

$stmt = mysqli_prepare($koneksi, $query);

if (!$stmt) {
    http_response_code(500);
    echo json_encode([
        "status" => false,
        "pesan" => "Gagal menyiapkan query."
    ]);
    exit;
}

mysqli_stmt_bind_param($stmt, "ss", $nama, $noHp);
mysqli_stmt_execute($stmt);

$hasil = mysqli_stmt_get_result($stmt);
$pesanan = [];

while ($row = mysqli_fetch_assoc($hasil)) {
    $id = $row["id_pesanan"];

    if (!isset($pesanan[$id])) {
        $pesanan[$id] = [
            "id_pesanan" => (int) $id,
            "metode" => $row["metode_pesanan"],
            "alamat" => $row["alamat"],
            "waktu_ambil" => $row["waktu_ambil"],
            "catatan" => $row["catatan"],
            "total" => (float) $row["total_harga"],
            "status" => $row["status"],
            "created_at" => $row["created_at"],
            "items" => []
        ];
    }

    if ($row["id_produk"] !== null) {
        $pesanan[$id]["items"][] = [
            "nama_produk" => $row["nama_produk"],
            "jumlah" => (int) $row["jumlah"],
            "harga" => (float) $row["harga_satuan"],
            "subtotal" => (float) $row["subtotal"]
        ];
    }
}

mysqli_stmt_close($stmt);

echo json_encode([
    "status" => true,
    "data" => array_values($pesanan)
], JSON_UNESCAPED_UNICODE);
?>
