<?php

require_once __DIR__ . '/../config/koneksi.php';

class PesananController
{
    // CREATE: Menyimpan pesanan pelanggan
    public function store()
    {
        global $conn;

        $data = json_decode(file_get_contents("php://input"), true);

        // Validasi data pelanggan
        if (
            !is_array($data) ||
            empty($data['nama']) ||
            empty($data['no_hp']) ||
            empty($data['metode_pesanan']) ||
            empty($data['items']) ||
            !is_array($data['items'])
        ) {
            http_response_code(400);
            echo json_encode([
                "status" => false,
                "message" => "Data pelanggan dan produk pesanan wajib diisi"
            ]);
            return;
        }

        $nama = trim($data['nama']);
        $noHp = trim($data['no_hp']);
        $metode = $data['metode_pesanan'];
        $alamat = trim($data['alamat'] ?? '');
        $waktuAmbil = $data['waktu_ambil'] ?? null;
        $catatan = trim($data['catatan'] ?? '');

        if (!in_array($metode, ['antar', 'ambil'], true)) {
            http_response_code(400);
            echo json_encode([
                "status" => false,
                "message" => "Metode pesanan harus antar atau ambil"
            ]);
            return;
        }

        if ($metode === 'antar' && $alamat === '') {
            http_response_code(400);
            echo json_encode([
                "status" => false,
                "message" => "Alamat pengantaran wajib diisi"
            ]);
            return;
        }

        // Validasi setiap produk
        foreach ($data['items'] as $item) {
            if (
                !isset($item['id_produk'], $item['jumlah']) ||
                !filter_var($item['id_produk'], FILTER_VALIDATE_INT) ||
                !filter_var($item['jumlah'], FILTER_VALIDATE_INT) ||
                (int)$item['id_produk'] <= 0 ||
                (int)$item['jumlah'] <= 0
            ) {
                http_response_code(400);
                echo json_encode([
                    "status" => false,
                    "message" => "Data produk atau jumlah pesanan tidak valid"
                ]);
                return;
            }
        }

        try {
            $conn->beginTransaction();

            // Cari pelanggan berdasarkan nomor HP
            $stmt = $conn->prepare(
                "SELECT id_pelanggan FROM pelanggan WHERE no_hp = ? LIMIT 1"
            );
            $stmt->execute([$noHp]);

            $pelanggan = $stmt->fetch();

            if ($pelanggan) {
                $idPelanggan = $pelanggan['id_pelanggan'];

                // Perbarui nama pelanggan jika berubah
                $stmt = $conn->prepare(
                    "UPDATE pelanggan SET nama = ? WHERE id_pelanggan = ?"
                );
                $stmt->execute([$nama, $idPelanggan]);

            } else {
                // Tambahkan pelanggan baru
                $stmt = $conn->prepare(
                    "INSERT INTO pelanggan (nama, no_hp) VALUES (?, ?)"
                );
                $stmt->execute([$nama, $noHp]);

                $idPelanggan = $conn->lastInsertId();
            }

            $totalHarga = 0;
            $detailProduk = [];

            // Periksa produk dan stok
            foreach ($data['items'] as $item) {
                $idProduk = (int)$item['id_produk'];
                $jumlah = (int)$item['jumlah'];

                $stmt = $conn->prepare(
                    "SELECT id_produk, nama_produk, harga, stok
                     FROM produk
                     WHERE id_produk = ?
                     FOR UPDATE"
                );

                $stmt->execute([$idProduk]);
                $produk = $stmt->fetch();

                if (!$produk) {
                    throw new Exception(
                        "Produk dengan ID $idProduk tidak ditemukan"
                    );
                }

                if ((int)$produk['stok'] < $jumlah) {
                    throw new Exception(
                        "Stok produk " . $produk['nama_produk'] . " tidak mencukupi"
                    );
                }

                $harga = (float)$produk['harga'];
                $subtotal = $harga * $jumlah;

                $totalHarga += $subtotal;

                $detailProduk[] = [
                    "id_produk" => $idProduk,
                    "jumlah" => $jumlah,
                    "harga_satuan" => $harga,
                    "subtotal" => $subtotal
                ];
            }

            // Buat token untuk pelacakan pesanan pelanggan
            $tokenTracking = bin2hex(random_bytes(32));

            // Simpan pesanan utama
            $stmt = $conn->prepare(
                "INSERT INTO pesanan
                (
                    id_pelanggan,
                    metode_pesanan,
                    alamat,
                    waktu_ambil,
                    catatan,
                    total_harga,
                    status,
                    token_tracking
                )
                VALUES (?, ?, ?, ?, ?, ?, 'menunggu', ?)"
            );

            $stmt->execute([
                $idPelanggan,
                $metode,
                $metode === 'antar' ? $alamat : null,
                $waktuAmbil ?: null,
                $catatan ?: null,
                $totalHarga,
                $tokenTracking
            ]);

            $idPesanan = $conn->lastInsertId();

            // Membuat notifikasi untuk admin
            $stmt = $conn->prepare(
                "INSERT INTO notifikasi
                (id_pesanan, penerima, judul, pesan)
                VALUES (?, 'admin', ?, ?)"
            );

            $stmt->execute([
                $idPesanan,
                "Pesanan Baru!",
                "Pesanan #" . $idPesanan . " telah masuk dan menunggu diproses."
            ]);

            // Simpan detail pesanan dan kurangi stok
            foreach ($detailProduk as $detail) {

                $stmt = $conn->prepare(
                    "INSERT INTO detail_pesanan
                    (
                        id_pesanan,
                        id_produk,
                        jumlah,
                        harga_satuan,
                        subtotal
                    )
                    VALUES (?, ?, ?, ?, ?)"
                );

                $stmt->execute([
                    $idPesanan,
                    $detail['id_produk'],
                    $detail['jumlah'],
                    $detail['harga_satuan'],
                    $detail['subtotal']
                ]);

                $stmt = $conn->prepare(
                    "UPDATE produk
                     SET stok = stok - ?
                     WHERE id_produk = ?"
                );

                $stmt->execute([
                    $detail['jumlah'],
                    $detail['id_produk']
                ]);
            }

            // Semua berhasil, simpan perubahan
            $conn->commit();

            http_response_code(201);

            echo json_encode([
                "status" => true,
                "message" => "Pesanan berhasil dibuat",
                "data" => [
                    "id_pesanan" => $idPesanan,
                    "total_harga" => $totalHarga,
                    "status" => "menunggu",
                    "token_tracking" => $tokenTracking
                ]
            ]);

        } catch (Exception $e) {

            if ($conn->inTransaction()) {
                $conn->rollBack();
            }

            http_response_code(400);

            echo json_encode([
                "status" => false,
                "message" => $e->getMessage()
            ]);
        }
    }


    // READ: Menampilkan semua pesanan untuk admin
    public function index()
    {
        global $conn;

        try {
            $sql = "SELECT
                        p.*,
                        pl.nama,
                        pl.no_hp
                    FROM pesanan p
                    JOIN pelanggan pl
                    ON p.id_pelanggan = pl.id_pelanggan
                    ORDER BY p.id_pesanan DESC";

            $stmt = $conn->query($sql);
            $pesanan = $stmt->fetchAll();

            // Ambil detail produk masing-masing pesanan
            foreach ($pesanan as &$item) {

                $detail = $conn->prepare(
                    "SELECT
                        d.id_detail,
                        d.id_produk,
                        pr.nama_produk,
                        d.jumlah,
                        d.harga_satuan,
                        d.subtotal
                     FROM detail_pesanan d
                     JOIN produk pr
                     ON d.id_produk = pr.id_produk
                     WHERE d.id_pesanan = ?"
                );

                $detail->execute([$item['id_pesanan']]);

                $item['detail'] = $detail->fetchAll();
            }

            unset($item);

            echo json_encode([
                "status" => true,
                "message" => "Data pesanan berhasil diambil",
                "data" => $pesanan
            ]);

        } catch (PDOException $e) {

            http_response_code(500);

            echo json_encode([
                "status" => false,
                "message" => "Gagal mengambil data pesanan"
            ]);
        }
    }


    // UPDATE: Mengubah status pesanan oleh admin
   
// UPDATE: Mengubah status pesanan oleh admin
public function updateStatus($id)
{
    global $conn;

    $data = json_decode(file_get_contents("php://input"), true);

    $statusValid = [
        'menunggu',
        'diproses',
        'selesai',
        'dibatalkan'
    ];

    if (
        !is_array($data) ||
        !isset($data['status']) ||
        !in_array($data['status'], $statusValid, true)
    ) {
        http_response_code(400);

        echo json_encode([
            "status" => false,
            "message" => "Status pesanan tidak valid"
        ]);
        return;
    }

    try {
        $conn->beginTransaction();

        // Ambil data pesanan
        $stmt = $conn->prepare(
            "SELECT id_pesanan, metode_pesanan, token_tracking, status
             FROM pesanan
             WHERE id_pesanan = ?
             FOR UPDATE"
        );

        $stmt->execute([$id]);
        $pesanan = $stmt->fetch();

        if (!$pesanan) {
            $conn->rollBack();

            http_response_code(404);

            echo json_encode([
                "status" => false,
                "message" => "Pesanan tidak ditemukan"
            ]);
            return;
        }

        $statusLama = $pesanan['status'];
        $statusBaru = $data['status'];

        // Perbarui status pesanan
        $stmt = $conn->prepare(
            "UPDATE pesanan
             SET status = ?
             WHERE id_pesanan = ?"
        );

        $stmt->execute([$statusBaru, $id]);

        // Buat notifikasi pelanggan jika pesanan selesai
        // Hanya dibuat saat status berubah menjadi selesai
        if ($statusBaru === 'selesai' && $statusLama !== 'selesai') {

            $token = $pesanan['token_tracking'];

            if (empty($token)) {
                throw new Exception(
                    "Token tracking pesanan tidak ditemukan"
                );
            }

            if ($pesanan['metode_pesanan'] === 'ambil') {
                $judul = "Pesanan Siap Diambil!";
                $pesan = "Pesanan #" . $id .
                    " sudah selesai dan siap diambil.";
            } else {
                $judul = "Pesanan Selesai!";
                $pesan = "Pesanan #" . $id .
                    " sudah selesai diproses untuk pengantaran.";
            }

            $stmt = $conn->prepare(
                "INSERT INTO notifikasi
                (
                    id_pesanan,
                    penerima,
                    judul,
                    pesan,
                    token_tracking
                )
                VALUES (?, 'pelanggan', ?, ?, ?)"
            );

            $stmt->execute([
                $id,
                $judul,
                $pesan,
                $token
            ]);
        }

        $conn->commit();

        echo json_encode([
            "status" => true,
            "message" => "Status pesanan berhasil diperbarui"
        ]);

    } catch (Exception $e) {

        if ($conn->inTransaction()) {
            $conn->rollBack();
        }

        http_response_code(500);

        echo json_encode([
            "status" => false,
            "message" => "Gagal memperbarui status pesanan"
        ]);
    }
}
public function riwayat($nama, $noHp)
{
    global $conn;

    try {
        $sql = "SELECT
                    p.id_pesanan,
                    p.metode_pesanan,
                    p.alamat,
                    p.waktu_ambil,
                    p.catatan,
                    p.total_harga,
                    p.status,
                    p.created_at,
                    pl.nama,
                    pl.no_hp
                FROM pesanan p
                JOIN pelanggan pl ON p.id_pelanggan = pl.id_pelanggan
                WHERE pl.nama = ? AND pl.no_hp = ?
                ORDER BY p.id_pesanan DESC";

        $stmt = $conn->prepare($sql);
        $stmt->execute([$nama, $noHp]);
        $pesanan = $stmt->fetchAll();

        foreach ($pesanan as &$item) {
            $detail = $conn->prepare(
                "SELECT
                    d.id_detail,
                    d.id_produk,
                    pr.nama_produk,
                    d.jumlah,
                    d.harga_satuan,
                    d.subtotal
                 FROM detail_pesanan d
                 JOIN produk pr ON d.id_produk = pr.id_produk
                 WHERE d.id_pesanan = ?"
            );
            $detail->execute([$item['id_pesanan']]);
            $item['items'] = $detail->fetchAll();
        }
        unset($item);

        echo json_encode([
            "status" => true,
            "message" => "Riwayat pesanan berhasil diambil",
            "data" => $pesanan
        ]);

    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode([
            "status" => false,
            "message" => "Gagal mengambil riwayat pesanan"
        ]);
    }
}
}