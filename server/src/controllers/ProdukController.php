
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
                "message" => $e->getMessage()
            ]);
        }
    }

    // UPLOAD FOTO PRODUK
    private function uploadFoto()
    {
        if (!isset($_FILES['foto']) || $_FILES['foto']['error'] === UPLOAD_ERR_NO_FILE) {
            return null;
        }

        if ($_FILES['foto']['error'] !== UPLOAD_ERR_OK) {
            throw new Exception("Upload foto gagal.");
        }

        if ($_FILES['foto']['size'] > 2 * 1024 * 1024) {
            throw new Exception("Ukuran foto maksimal 2 MB.");
        }

        $mime = mime_content_type($_FILES['foto']['tmp_name']);

        $allowed = [
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp'
        ];

        if (!isset($allowed[$mime])) {
            throw new Exception("Format foto harus JPG, PNG, atau WEBP.");
        }

        $folder = __DIR__ . '/../../uploads/produk/';

        if (!is_dir($folder)) {
            mkdir($folder, 0775, true);
        }

        $namaFile = bin2hex(random_bytes(16)) . '.' . $allowed[$mime];

        if (!move_uploaded_file($_FILES['foto']['tmp_name'], $folder . $namaFile)) {
            throw new Exception("Foto gagal disimpan.");
        }

        return $namaFile;
    }

    // CREATE: Menambahkan produk
    public function store()
    {
        global $conn;

        try {
            $nama = $_POST['nama_produk'] ?? '';
            $harga = $_POST['harga'] ?? 0;
            $stok = $_POST['stok'] ?? 0;
            $deskripsi = $_POST['deskripsi'] ?? '';

            if (trim($nama) === '') {
                throw new Exception("Nama produk wajib diisi.");
            }

            $foto = $this->uploadFoto();

            $query = $conn->prepare(
                "INSERT INTO produk (nama_produk, harga, stok, foto, deskripsi)
                 VALUES (?, ?, ?, ?, ?)"
            );

            $query->execute([
                $nama,
                $harga,
                $stok,
                $foto,
                $deskripsi
            ]);

            echo json_encode([
                "status" => true,
                "message" => "Produk berhasil ditambahkan",
                "id_produk" => $conn->lastInsertId(),
                "foto" => $foto
            ]);

        } catch (Throwable $e) {
            http_response_code(400);
            echo json_encode([
                "status" => false,
                "message" => $e->getMessage()
            ]);
        }
    }

    // UPDATE: Mengubah produk
    public function update($id)
    {
        global $conn;

        try {
            $nama = $_POST['nama_produk'] ?? '';
            $harga = $_POST['harga'] ?? 0;
            $stok = $_POST['stok'] ?? 0;
            $deskripsi = $_POST['deskripsi'] ?? '';

            if (trim($nama) === '') {
                throw new Exception("Nama produk wajib diisi.");
            }

            $cek = $conn->prepare("SELECT * FROM produk WHERE id_produk = ?");
            $cek->execute([$id]);
            $produk = $cek->fetch();

            if (!$produk) {
                throw new Exception("Produk tidak ditemukan.");
            }

            $fotoBaru = $this->uploadFoto();
            $foto = $fotoBaru ?? $produk['foto'];

            $query = $conn->prepare(
                "UPDATE produk
                 SET nama_produk = ?, harga = ?, stok = ?, foto = ?, deskripsi = ?
                 WHERE id_produk = ?"
            );

            $query->execute([
                $nama,
                $harga,
                $stok,
                $foto,
                $deskripsi,
                $id
            ]);

            if ($fotoBaru && !empty($produk['foto'])) {
                $folder = __DIR__ . '/../../uploads/produk/';
                $fotoLama = $folder . basename($produk['foto']);

                if (is_file($fotoLama)) {
                    unlink($fotoLama);
                }
            }

            echo json_encode([
                "status" => true,
                "message" => "Produk berhasil diperbarui",
                "foto" => $foto
            ]);

        } catch (Throwable $e) {
            http_response_code(400);
            echo json_encode([
                "status" => false,
                "message" => $e->getMessage()
            ]);
        }
    }

    // DELETE: Menghapus produk
    public function destroy($id)
    {
        global $conn;

        try {
            $cek = $conn->prepare("SELECT foto FROM produk WHERE id_produk = ?");
            $cek->execute([$id]);
            $produk = $cek->fetch();

            if (!$produk) {
                throw new Exception("Produk tidak ditemukan.");
            }

            $query = $conn->prepare("DELETE FROM produk WHERE id_produk = ?");
            $query->execute([$id]);

            if (!empty($produk['foto'])) {
                $folder = __DIR__ . '/../../uploads/produk/';
                $foto = $folder . basename($produk['foto']);

                if (is_file($foto)) {
                    unlink($foto);
                }
            }

            echo json_encode([
                "status" => true,
                "message" => "Produk berhasil dihapus"
            ]);

        } catch (Throwable $e) {
            http_response_code(400);
            echo json_encode([
                "status" => false,
                "message" => $e->getMessage()
            ]);
        }
    }
}