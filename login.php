<?php
require_once "cors.php";

header("Content-Type: application/json; charset=UTF-8");

session_start();

require_once "db_penjualan_risol.php";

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
    $data = $_POST;
}

$username = trim($data["username"] ?? "");
$password = $data["password"] ?? "";

if ($username === "" || $password === "") {
    http_response_code(422);
    echo json_encode([
        "status" => false,
        "pesan" => "Username dan password wajib diisi."
    ]);
    exit;
}

$stmt = mysqli_prepare(
    $koneksi,
    "SELECT id_admin, username, password_hash FROM admin WHERE username = ?"
);

mysqli_stmt_bind_param($stmt, "s", $username);
mysqli_stmt_execute($stmt);

$hasil = mysqli_stmt_get_result($stmt);
$admin = mysqli_fetch_assoc($hasil);

if ($admin && password_verify($password, $admin["password_hash"])) {
    session_regenerate_id(true);

    $_SESSION["id_admin"] = $admin["id_admin"];
    $_SESSION["username"] = $admin["username"];

    echo json_encode([
        "status" => true,
        "pesan" => "Login berhasil.",
        "username" => $admin["username"]
    ]);
} else {
    http_response_code(401);
    echo json_encode([
        "status" => false,
        "pesan" => "Username atau password salah."
    ]);
}

mysqli_stmt_close($stmt);
?>
