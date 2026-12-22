
<?php

require_once __DIR__ . '/../config/koneksi.php';

class AuthController
{
    // LOGIN ADMIN
    public function login()
    {
        global $conn;

        $data = json_decode(file_get_contents("php://input"), true);

        if (
            !is_array($data) ||
            empty($data['username']) ||
            empty($data['password'])
        ) {
            http_response_code(400);

            echo json_encode([
                "status" => false,
                "message" => "Username dan password wajib diisi"
            ]);
            return;
        }

        try {
            $stmt = $conn->prepare(
                "SELECT * FROM admin WHERE username = :username LIMIT 1"
            );

            $stmt->execute([
                ':username' => trim($data['username'])
            ]);

            $admin = $stmt->fetch();

            if (!$admin || !password_verify(
                $data['password'],
                $admin['password_hash']
            )) {
                http_response_code(401);

                echo json_encode([
                    "status" => false,
                    "message" => "Username atau password salah"
                ]);
                return;
            }

            session_regenerate_id(true);

            $_SESSION['admin_id'] = $admin['id_admin'];
            $_SESSION['admin_username'] = $admin['username'];

            echo json_encode([
                "status" => true,
                "message" => "Login berhasil",
                "data" => [
                    "id_admin" => $admin['id_admin'],
                    "username" => $admin['username']
                ]
            ]);

        } catch (PDOException $e) {
            http_response_code(500);

            echo json_encode([
                "status" => false,
                "message" => "Terjadi kesalahan saat login"
            ]);
        }
    }

    // LOGOUT ADMIN
    public function logout()
    {
        $_SESSION = [];

        if (ini_get("session.use_cookies")) {
            $params = session_get_cookie_params();

            setcookie(
                session_name(),
                '',
                time() - 42000,
                $params['path'],
                $params['domain'],
                $params['secure'],
                $params['httponly']
            );
        }

        session_destroy();

        echo json_encode([
            "status" => true,
            "message" => "Logout berhasil"
        ]);
    }

    // CEK STATUS LOGIN
    public function checkLogin()
    {
        if (!isset($_SESSION['admin_id'])) {
            http_response_code(401);

            echo json_encode([
                "status" => false,
                "message" => "Admin belum login"
            ]);
            return;
        }

        echo json_encode([
            "status" => true,
            "message" => "Admin sudah login",
            "data" => [
                "id_admin" => $_SESSION['admin_id'],
                "username" => $_SESSION['admin_username']
            ]
        ]);
    }
}
