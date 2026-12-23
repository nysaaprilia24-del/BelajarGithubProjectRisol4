<?php

require_once __DIR__ . '/../config/koneksi.php';

class NotifikasiController
{
    // READ: Menampilkan notifikasi untuk admin
    public function indexAdmin()
    {
        global $conn;

        try {
            $sql = "SELECT
                        n.id_notifikasi,
                        n.id_pesanan,
                        n.judul,
                        n.pesan,
                        n.dibaca,
                        n.created_at
                    FROM notifikasi n
                    WHERE n.penerima = 'admin'
                        AND n.dibaca = 0
                    ORDER BY n.id_notifikasi DESC";

            $stmt = $conn->query($sql);

            echo json_encode([
                "status" => true,
                "message" => "Notifikasi admin berhasil diambil",
                "data" => $stmt->fetchAll()
            ]);

        } catch (PDOException $e) {
            http_response_code(500);

            echo json_encode([
                "status" => false,
                "message" => "Gagal mengambil notifikasi admin"
            ]);
        }
    }

    // READ: Menampilkan notifikasi untuk pelanggan
    public function indexPelanggan()
    {
        global $conn;

        $token = $_GET['token'] ?? '';

        if (!is_string($token) || strlen($token) !== 64) {
            http_response_code(400);

            echo json_encode([
                "status" => false,
                "message" => "Token tracking tidak valid"
            ]);
            return;
        }

        try {
            $sql = "SELECT
                        id_notifikasi,
                        id_pesanan,
                        judul,
                        pesan,
                        dibaca,
                        created_at
                    FROM notifikasi
                    WHERE penerima = 'pelanggan'
                    AND token_tracking = ?
                    AND dibaca = 0
                    ORDER BY id_notifikasi DESC";

            $stmt = $conn->prepare($sql);
            $stmt->execute([$token]);

            echo json_encode([
                "status" => true,
                "message" => "Notifikasi pelanggan berhasil diambil",
                "data" => $stmt->fetchAll()
            ]);

        } catch (PDOException $e) {
            http_response_code(500);

            echo json_encode([
                "status" => false,
                "message" => "Gagal mengambil notifikasi pelanggan"
            ]);
        }
    }

    // UPDATE: Tandai notifikasi sudah dibaca
    public function tandaiDibaca($id = null, $token = null)
    {
        global $conn;

        try {
            if ($id !== null) {
                // Tandai satu notifikasi
                $stmt = $conn->prepare(
                    "UPDATE notifikasi SET dibaca = 1 WHERE id_notifikasi = ?"
                );
                $stmt->execute([$id]);
            } elseif ($token !== null) {
                // Tandai semua notifikasi milik pelanggan berdasarkan token
                $stmt = $conn->prepare(
                    "UPDATE notifikasi SET dibaca = 1 WHERE token_tracking = ?"
                );
                $stmt->execute([$token]);
            } else {
                http_response_code(400);
                echo json_encode([
                    "status" => false,
                    "message" => "ID notifikasi atau token wajib disertakan"
                ]);
                return;
            }

            echo json_encode([
                "status" => true,
                "message" => "Notifikasi ditandai sudah dibaca"
            ]);

        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode([
                "status" => false,
                "message" => "Gagal menandai notifikasi"
            ]);
        }
    }
}