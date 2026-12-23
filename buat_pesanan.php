
<?php
require_once "cors.php";
require_once "db_penjualan_risol.php";

header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode([
        "status" => false,
        "pesan" => "Metode request tidak diizinkan."
    ]);
    exit;
}

$data = json_decode(file_get_contents("php://input"), true);

if (!is_array($data)) {
    http_response_code(400);
    echo json_encode([
        "status" => false,
        "pesan" => "Data pesanan tidak valid."
    ]);
    exit;
}

$nama = trim($data["nama"] ?? "");
$noHp = trim($data["no_hp"] ?? "");
$metode = $data["metode"] ?? "";
$alamat = trim($data["alamat"] ?? "");
$waktuAmbil = $data["waktu_ambil"] ?? null;
$catatan = trim($data["catatan"] ?? "");
$items = $data["items"] ?? [];

if (
    $nama === "" ||
    strlen($nama) > 100 ||
    $noHp === "" ||
    strlen($noHp) > 20 ||
    !in_array($metode, ["delivery", "pickup"], true) ||
    !is_array($items) ||
    count($items) === 0
) {
    http_response_code(422);
    echo json_encode([
        "status" => false,
        "pesan" => "Data pesanan belum lengkap atau tidak valid."
    ]);
    exit;
}

if ($metode === "delivery" && $alamat === "") {
    http_response_code(422);
    echo json_encode([
        "status" => false,
        "pesan" => "Alamat pengantaran wajib diisi."
    ]);
    exit;
}

if ($metode === "pickup" && empty($waktuAmbil)) {
    http_response_code(422);
    echo json_encode([
        "status" => false,
        "pesan" => "Waktu pengambilan wajib diisi."
    ]);
    exit;
}

$metodeDB = $metode === "delivery" ? "antar" : "ambil";
$alamatDB = $metodeDB === "antar" ? $alamat : null;
$waktuDB = $metodeDB === "ambil" ? $waktuAmbil : null;

mysqli_begin_transaction($koneksi);

try {
    // Simpan pelanggan
    $stmt = mysqli_prepare(
        $koneksi,
        "INSERT INTO pelanggan (nama, no_hp) VALUES (?, ?)"
    );

    mysqli_stmt_bind_param($stmt, "ss", $nama, $noHp);
    mysqli_stmt_execute($stmt);

    $idPelanggan = mysqli_insert_id($koneksi);
    mysqli_stmt_close($stmt);

    $detailPesanan = [];
    $total = 0;

    // Periksa produk dan stok dari database
    foreach ($items as $item) {
        $idProduk = filter_var(
            $item["productId"] ?? null,
            FILTER_VALIDATE_INT
        );

        $jumlah = filter_var(
            $item["quantity"] ?? null,
            FILTER_VALIDATE_INT
        );

        if (!$idProduk || !$jumlah || $jumlah < 1) {
            throw new Exception("Detail produk tidak valid.");
        }

        $stmt = mysqli_prepare(
            $koneksi,
            "SELECT harga, stok FROM produk
             WHERE id_produk = ? FOR UPDATE"
        );

        mysqli_stmt_bind_param($stmt, "i", $idProduk);
        mysqli_stmt_execute($stmt);

        $hasil = mysqli_stmt_get_result($stmt);
        $produk = mysqli_fetch_assoc($hasil);
        mysqli_stmt_close($stmt);

        if (!$produk) {
            throw new Exception("Produk tidak ditemukan.");
        }

        if ($jumlah > (int) $produk["stok"]) {
            throw new Exception("Stok produk tidak mencukupi.");
        }

        $harga = (float) $produk["harga"];
        $subtotal = $harga * $jumlah;
        $total += $subtotal;

        $detailPesanan[] = [
            "id_produk" => $idProduk,
            "jumlah" => $jumlah,
            "harga" => $harga,
            "subtotal" => $subtotal
        ];
    }

    // Simpan pesanan utama
    $stmt = mysqli_prepare(
        $koneksi,
        "INSERT INTO pesanan
        (id_pelanggan, metode_pesanan, alamat, waktu_ambil,
         catatan, total_harga, status)
        VALUES (?, ?, ?, ?, ?, ?, 'menunggu')"
    );

    mysqli_stmt_bind_param(
        $stmt,
        "issssd",
        $idPelanggan,
        $metodeDB,
        $alamatDB,
        $waktuDB,
        $catatan,
        $total
    );

    mysqli_stmt_execute($stmt);
    $idPesanan = mysqli_insert_id($koneksi);
    mysqli_stmt_close($stmt);

    // Simpan detail dan kurangi stok
    foreach ($detailPesanan as $detail) {
        $stmt = mysqli_prepare(
            $koneksi,
            "INSERT INTO detail_pesanan
            (id_pesanan, id_produk, jumlah, harga_satuan, subtotal)
            VALUES (?, ?, ?, ?, ?)"
        );

        mysqli_stmt_bind_param(
            $stmt,
            "iiidd",
            $idPesanan,
            $detail["id_produk"],
            $detail["jumlah"],
            $detail["harga"],
            $detail["subtotal"]
        );

        mysqli_stmt_execute($stmt);
        mysqli_stmt_close($stmt);

        $stmt = mysqli_prepare(
            $koneksi,
            "UPDATE produk SET stok = stok - ? WHERE id_produk = ?"
        );

        mysqli_stmt_bind_param(
            $stmt,
            "ii",
            $detail["jumlah"],
            $detail["id_produk"]
        );

        mysqli_stmt_execute($stmt);
        mysqli_stmt_close($stmt);
    }

    mysqli_commit($koneksi);

    echo json_encode([
        "status" => true,
        "pesan" => "Pesanan berhasil disimpan.",
        "id_pesanan" => $idPesanan,
        "total" => $total
    ], JSON_UNESCAPED_UNICODE);

} catch (Throwable $error) {
    mysqli_rollback($koneksi);

    http_response_code(422);
    echo json_encode([
        "status" => false,
        "pesan" => $error->getMessage()
    ], JSON_UNESCAPED_UNICODE);
}
?>
