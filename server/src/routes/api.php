<?php

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: http://localhost");
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once __DIR__ . '/../controllers/ProdukController.php';
require_once __DIR__ . '/../controllers/AuthController.php';
require_once __DIR__ . '/../controllers/PesananController.php';
require_once __DIR__ . '/../middlewares/AuthMiddleware.php';
require_once __DIR__ . '/../controllers/NotifikasiController.php';
require_once __DIR__ . '/../controllers/TestimoniController.php';

$produkController = new ProdukController();
$authController = new AuthController();
$pesananController = new PesananController();
$notifikasiController = new NotifikasiController();
$testimoniController = new TestimoniController();

$method = $_SERVER['REQUEST_METHOD'];
$route = $_GET['route'] ?? '';
$id = $_GET['id'] ?? null;


// ===============================
// LOGIN ADMIN
// ===============================
if ($route === 'login' && $method === 'POST') {
    $authController->login();
    exit;
}


// ===============================
// LOGOUT ADMIN
// ===============================
if ($route === 'logout' && $method === 'POST') {
    $authController->logout();
    exit;
}


// ===============================
// CEK LOGIN ADMIN
// ===============================
if ($route === 'cek-login' && $method === 'GET') {
    $authController->checkLogin();
    exit;
}


// ===============================
// ROUTE PRODUK
// ===============================
if ($route === 'produk') {

    if ($method === 'GET') {
        $produkController->index();
        exit;
    }

    if (in_array($method, ['POST', 'PUT', 'DELETE'])) {

        if (!AuthMiddleware::check()) {
            exit;
        }

        if ($method === 'POST') {
            // UPDATE PRODUK MENGGUNAKAN POST METHOD OVERRIDE
            if (($_POST['_method'] ?? '') === 'PUT' && $id !== null) {
                $produkController->update($id);
                exit;
            }

            // TAMBAH PRODUK
            $produkController->store();
            exit;
        }

        if ($method === 'PUT' && $id !== null) {
            $produkController->update($id);
            exit;
        }

        if ($method === 'DELETE' && $id !== null) {
            $produkController->destroy($id);
            exit;
        }
    }
}


// ===============================
// ROUTE PESANAN
// ===============================

// CREATE: Pelanggan membuat pesanan
if ($route === 'pesanan' && $method === 'POST') {
    $pesananController->store();
    exit;
}

// READ: Admin melihat seluruh pesanan
if ($route === 'pesanan' && $method === 'GET') {

    if (!AuthMiddleware::check()) {
        exit;
    }

    $pesananController->index();
    exit;
}

// UPDATE: Admin mengubah status pesanan
if ($route === 'pesanan-status' && $method === 'PUT') {

    if (!AuthMiddleware::check()) {
        exit;
    }

    if ($id !== null) {
        $pesananController->updateStatus($id);
        exit;
    }
}


// ===============================
// ROUTE NOTIFIKASI
// ===============================

// Notifikasi admin
if ($route === 'notifikasi-admin' && $method === 'GET') {

    if (!AuthMiddleware::check()) {
        exit;
    }

    $notifikasiController->indexAdmin();
    exit;
}

// Notifikasi pelanggan
if ($route === 'notifikasi-pelanggan' && $method === 'GET') {
    $notifikasiController->indexPelanggan();
    exit;
}

// Tandai notifikasi admin sudah dibaca
if ($route === 'notifikasi-baca' && $method === 'PUT') {
    if (!AuthMiddleware::check()) {
        exit;
    }
    if ($id !== null) {
        $notifikasiController->tandaiDibaca($id);
        exit;
    }
}

// Tandai notifikasi pelanggan sudah dibaca
if ($route === 'notifikasi-pelanggan-baca' && $method === 'PUT') {
    $token = $_GET['token'] ?? null;
    $notifikasiController->tandaiDibaca(null, $token);
    exit;
}

// ===============================
// ROUTE TESTIMONI
// ===============================
if ($route === 'testimoni' && $method === 'GET') {
    $testimoniController->index();
    exit;
}

if ($route === 'testimoni' && $method === 'POST') {
    $testimoniController->store();
    exit;
}

// ===============================
// ROUTE RIWAYAT PESANAN PELANGGAN
// ===============================
if ($route === 'riwayat-pesanan' && $method === 'GET') {
    $nama = trim($_GET['nama'] ?? '');
    $noHp = trim($_GET['no_hp'] ?? '');

    if ($nama === '' || $noHp === '') {
        http_response_code(400);
        echo json_encode([
            "status" => false,
            "message" => "Nama dan nomor HP wajib diisi"
        ]);
        exit;
    }

    $pesananController->riwayat($nama, $noHp);
    exit;
}

// ===============================
// ENDPOINT TIDAK DITEMUKAN
// ===============================
http_response_code(404);

echo json_encode([
    "status" => false,
    "message" => "Endpoint tidak ditemukan"
]);