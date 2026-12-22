<?php

require_once __DIR__ . '/src/config/koneksi.php';

try {

    $query = $conn->query("SELECT DATABASE() AS nama_database");

    $hasil = $query->fetch();

    echo "<h2>Koneksi Database Berhasil!</h2>";
    echo "<p>Database: " .
         htmlspecialchars($hasil['nama_database']) .
         "</p>";

} catch (PDOException $e) {

    echo "Database error: " . $e->getMessage();

}
