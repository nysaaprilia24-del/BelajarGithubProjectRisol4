
<?php
require_once "db_penjualan_risol.php";

$pesan = "";

if ($_SERVER["REQUEST_METHOD"] === "POST") {
    $username = trim($_POST["username"] ?? "");
    $password = $_POST["password"] ?? "";

    if ($username === "" || strlen($password) < 8) {
        $pesan = "Username wajib diisi dan password minimal 8 karakter.";
    } else {
        $cek = mysqli_prepare(
            $koneksi,
            "SELECT id_admin FROM admin WHERE username = ?"
        );

        mysqli_stmt_bind_param($cek, "s", $username);
        mysqli_stmt_execute($cek);
        $hasil = mysqli_stmt_get_result($cek);

        if (mysqli_num_rows($hasil) > 0) {
            $pesan = "Username sudah digunakan.";
        } else {
            $hash = password_hash($password, PASSWORD_DEFAULT);

            $stmt = mysqli_prepare(
                $koneksi,
                "INSERT INTO admin (username, password_hash) VALUES (?, ?)"
            );

            mysqli_stmt_bind_param($stmt, "ss", $username, $hash);

            if (mysqli_stmt_execute($stmt)) {
                $pesan = "Akun admin berhasil dibuat.";
            } else {
                $pesan = "Gagal membuat akun admin.";
            }

            mysqli_stmt_close($stmt);
        }

        mysqli_stmt_close($cek);
    }
}
?>

<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Buat Admin</title>
</head>
<body>
    <h2>Buat Akun Admin</h2>

    <p><?= htmlspecialchars($pesan) ?></p>

    <form method="POST">
        <label>Username</label><br>
        <input type="text" name="username" required><br><br>

        <label>Password (minimal 8 karakter)</label><br>
        <input type="password" name="password" minlength="8" required><br><br>

        <button type="submit">Buat Akun</button>
    </form>
</body>
</html>
