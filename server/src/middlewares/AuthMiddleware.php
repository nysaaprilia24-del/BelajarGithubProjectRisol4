
<?php

class AuthMiddleware
{
    public static function check()
    {
        if (!isset($_SESSION['admin_id'])) {
            http_response_code(401);

            echo json_encode([
                "status" => false,
                "message" => "Akses ditolak. Silakan login sebagai admin."
            ]);

            return false;
        }

        return true;
    }
}
