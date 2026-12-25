<?php

require_once __DIR__ . '/../config/koneksi.php';

class TestimoniController
{
    // READ: Menampilkan semua testimoni
    public function index()
    {
        global $conn;

        try {
            $sql = "SELECT
                        t.id_testimoni,
                        t.id_pesanan,
                        t.rating,
                        t.komentar,
                        t.created_at,
                        pl.nama AS nama_pelanggan
                    FROM testimoni t
                    JOIN pesanan p ON t.id_pesanan = p.id_pesanan
                    JOIN pelanggan pl ON p.id_pelanggan = pl.id_pelanggan
                    ORDER BY t.id_testimoni DESC";

            $stmt = $conn->query($sql);

            echo json_encode([
                "status" => true,
                "message" => "Testimoni berhasil diambil",
                "data" => $stmt->fetchAll()
            ]);

        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode([
                "status" => false,
                "message" => "Gagal mengambil testimoni"
            ]);
        }
    }

    // CREATE: Menyimpan testimoni baru
    public function store()
    {
        global $conn;

        $data = json_decode(file_get_contents("php://input"), true);

        if (
            !is_array($data) ||
            !isset($data['id_pesanan']) ||
            !isset($data['rating']) ||
            empty($data['komentar'])
        ) {
            http_response_code(400);
            echo json_encode([
                "status" => false,
                "message" => "Data testimoni tidak lengkap"
            ]);
            return;
        }

        $idPesanan = (int)$data['id_pesanan'];
        $rating = (int)$data['rating'];
        $komentar = trim($data['komentar']);

        if ($rating < 1 || $rating > 5) {
            http_response_code(400);
            echo json_encode([
                "status" => false,
                "message" => "Rating harus 1 sampai 5"
            ]);
            return;
        }

        try {
            // Cek pesanan harus berstatus selesai
            $stmt = $conn->prepare(
                "SELECT status FROM pesanan WHERE id_pesanan = ?"
            );
            $stmt->execute([$idPesanan]);
            $pesanan = $stmt->fetch();

            if (!$pesanan) {
                http_response_code(404);
                echo json_encode([
                    "status" => false,
                    "message" => "Pesanan tidak ditemukan"
                ]);
                return;
            }

            if ($pesanan['status'] !== 'selesai') {
                http_response_code(400);
                echo json_encode([
                    "status" => false,
                    "message" => "Testimoni hanya bisa untuk pesanan selesai"
                ]);
                return;
            }

            // Cek sudah ada testimoni untuk pesanan ini
            $stmt = $conn->prepare(
                "SELECT id_testimoni FROM testimoni WHERE id_pesanan = ?"
            );
            $stmt->execute([$idPesanan]);

            if ($stmt->fetch()) {
                http_response_code(409);
                echo json_encode([
                    "status" => false,
                    "message" => "Pesanan ini sudah memiliki testimoni"
                ]);
                return;
            }

            $stmt = $conn->prepare(
                "INSERT INTO testimoni (id_pesanan, rating, komentar)
                 VALUES (?, ?, ?)"
            );
            $stmt->execute([$idPesanan, $rating, $komentar]);

            echo json_encode([
                "status" => true,
                "message" => "Testimoni berhasil disimpan",
                "id_testimoni" => $conn->lastInsertId()
            ]);

        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode([
                "status" => false,
                "message" => "Gagal menyimpan testimoni"
            ]);
        }
    }
}