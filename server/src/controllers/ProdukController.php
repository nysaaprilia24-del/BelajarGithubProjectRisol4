
<?php

require_once __DIR__ . '/../config/koneksi.php';

class ProdukController
{
    // READ: Menampilkan semua produk
    public function index()
    {
        global $conn;

        try {
            $query = $conn->query("SELECT * FROM produk ORDER BY id_produk DESC");
            $produk = $query->fetchAll();

            echo json_encode([
                "status" => true,
                "message" => "Data produk berhasil diambil",
                "data" => $produk
            ]);

        } catch (PDOException $e) {
            http_response_code(500);

            echo json_encode([
                "status" => false,
                "message" => "Gagal mengambil data produk"
            ]);
        }
    }

    // CREATE: Menambahkan produk
    public function store()
    {
        global $conn;

        $data = json_decode(file_get_contents("php://input"), true);

        if (
            !is_array($data) ||
            empty($data['nama_produk']) ||
            !isset($data['harga']) ||
            !isset($data['stok'])
        ) {
            http_response_code(400);

            echo json_encode([
                "status" => false,
                "message" => "Nama produk, harga, dan stok wajib diisi"
            ]);
            return;
        }

        try {
            $sql = "INSERT INTO produk
                    (nama_produk, harga, stok, foto, deskripsi)
                    VALUES (:nama, :harga, :stok, :foto, :deskripsi)";

            $stmt = $conn->prepare($sql);

            $stmt->execute([
                ':nama' => trim($data['nama_produk']),
                ':harga' => $data['harga'],
                ':stok' => $data['stok'],
                ':foto' => $data['foto'] ?? null,
                ':deskripsi' => $data['deskripsi'] ?? null
            ]);

            http_response_code(201);

            echo json_encode([
                "status" => true,
                "message" => "Produk berhasil ditambahkan",
                "id_produk" => $conn->lastInsertId()
            ]);

        } catch (PDOException $e) {
            http_response_code(500);

            echo json_encode([
                "status" => false,
                "message" => "Gagal menambahkan produk"
            ]);
        }
    }

    // UPDATE: Mengubah produk
    public function update($id)
    {
        global $conn;

        $data = json_decode(file_get_contents("php://input"), true);

        if (
            !is_array($data) ||
            empty($data['nama_produk']) ||
            !isset($data['harga']) ||
            !isset($data['stok'])
        ) {
            http_response_code(400);

            echo json_encode([
                "status" => false,
                "message" => "Nama produk, harga, dan stok wajib diisi"
            ]);
            return;
        }

        try {
            $sql = "UPDATE produk SET
                    nama_produk = :nama,
                    harga = :harga,
                    stok = :stok,
                    foto = :foto,
                    deskripsi = :deskripsi
                    WHERE id_produk = :id";

            $stmt = $conn->prepare($sql);

            $stmt->execute([
                ':nama' => trim($data['nama_produk']),
                ':harga' => $data['harga'],
                ':stok' => $data['stok'],
                ':foto' => $data['foto'] ?? null,
                ':deskripsi' => $data['deskripsi'] ?? null,
                ':id' => $id
            ]);

            if ($stmt->rowCount() === 0) {
                $check = $conn->prepare(
                    "SELECT id_produk FROM produk WHERE id_produk = ?"
                );
                $check->execute([$id]);

                if (!$check->fetch()) {
                    http_response_code(404);

                    echo json_encode([
                        "status" => false,
                        "message" => "Produk tidak ditemukan"
                    ]);
                    return;
                }
            }

            echo json_encode([
                "status" => true,
                "message" => "Produk berhasil diperbarui"
            ]);

        } catch (PDOException $e) {
            http_response_code(500);

            echo json_encode([
                "status" => false,
                "message" => "Gagal memperbarui produk"
            ]);
        }
    }

    // DELETE: Menghapus produk
    public function destroy($id)
    {
        global $conn;

        try {
            $stmt = $conn->prepare(
                "DELETE FROM produk WHERE id_produk = :id"
            );

            $stmt->execute([':id' => $id]);

            if ($stmt->rowCount() === 0) {
                http_response_code(404);

                echo json_encode([
                    "status" => false,
                    "message" => "Produk tidak ditemukan"
                ]);
                return;
            }

            echo json_encode([
                "status" => true,
                "message" => "Produk berhasil dihapus"
            ]);

        } catch (PDOException $e) {
            http_response_code(500);

            echo json_encode([
                "status" => false,
                "message" => "Gagal menghapus produk. Periksa apakah produk digunakan dalam pesanan."
            ]);
        }
    }
}
