
<?php

require_once __DIR__ . '/src/config/koneksi.php';

$username = "admin";
$password = "GantiPassword123!";

$cek = $conn->prepare(
    "SELECT id_admin FROM admin WHERE username = ?"
);
$cek->execute([$username]);

if ($cek->fetch()) {
    exit("Username admin sudah tersedia.");
}

$hash = password_hash($password, PASSWORD_DEFAULT);

$stmt = $conn->prepare(
    "INSERT INTO admin (username, password_hash)
     VALUES (?, ?)"
);

$stmt->execute([$username, $hash]);

echo "Admin berhasil dibuat.";
