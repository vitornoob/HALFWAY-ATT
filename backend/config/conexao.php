<?php
header('Content-Type: text/html; charset=utf-8');

// CORS para permitir requisições do frontend hospedado em outro domínio (ex.: Vercel)
if (!empty($_SERVER['HTTP_ORIGIN'])) {
    header('Access-Control-Allow-Origin: ' . $_SERVER['HTTP_ORIGIN']);
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Headers: Content-Type, Authorization');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Vary: Origin');
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$host   = getenv('DB_HOST') ?: 'localhost';
$port   = getenv('DB_PORT') ?: '3306';
$db     = getenv('DB_NAME') ?: 'pi_vagas';
$user   = getenv('DB_USER') ?: 'root';
$pass   = getenv('DB_PASS') !== false ? getenv('DB_PASS') : '';
$useSsl = in_array(strtolower((string) (getenv('DB_SSL') ?: '')), ['1', 'true', 'yes', 'required'], true);

$pdoOptions = [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
];

if ($useSsl && defined('PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT')) {
    $pdoOptions[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = false;
    $sslCa = getenv('DB_SSL_CA');
    if ($sslCa && defined('PDO::MYSQL_ATTR_SSL_CA')) {
        $pdoOptions[PDO::MYSQL_ATTR_SSL_CA] = $sslCa;
    }
}

try {
    $dsn = "mysql:host={$host};port={$port};dbname={$db};charset=utf8mb4";
    $pdo = new PDO($dsn, $user, $pass, $pdoOptions);
} catch (PDOException $e) {
    die("Erro na conexão com o banco de dados: " . $e->getMessage());
}

$isVercel = getenv('VERCEL') !== false || getenv('SESSION_DRIVER') === 'database';

if ($isVercel) {
    if (!class_exists('HalfWayPdoSessionHandler')) {
        class HalfWayPdoSessionHandler implements SessionHandlerInterface
        {
            private PDO $pdo;

            public function __construct(PDO $pdo)
            {
                $this->pdo = $pdo;
                $this->pdo->exec(
                    'CREATE TABLE IF NOT EXISTS php_sessions (
                        id VARCHAR(128) PRIMARY KEY,
                        data MEDIUMTEXT NOT NULL,
                        updated_at INT UNSIGNED NOT NULL
                    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'
                );
            }

            public function open(string $path, string $name): bool
            {
                return true;
            }

            public function close(): bool
            {
                return true;
            }

            public function read(string $id): string|false
            {
                $stmt = $this->pdo->prepare('SELECT data FROM php_sessions WHERE id = :id LIMIT 1');
                $stmt->execute([':id' => $id]);
                $row = $stmt->fetch(PDO::FETCH_ASSOC);
                return $row ? (string) $row['data'] : '';
            }

            public function write(string $id, string $data): bool
            {
                $stmt = $this->pdo->prepare(
                    'REPLACE INTO php_sessions (id, data, updated_at) VALUES (:id, :data, :ts)'
                );
                return $stmt->execute([
                    ':id'   => $id,
                    ':data' => $data,
                    ':ts'   => time(),
                ]);
            }

            public function destroy(string $id): bool
            {
                $stmt = $this->pdo->prepare('DELETE FROM php_sessions WHERE id = :id');
                return $stmt->execute([':id' => $id]);
            }

            public function gc(int $max_lifetime): int|false
            {
                $stmt = $this->pdo->prepare('DELETE FROM php_sessions WHERE updated_at < :limit');
                $stmt->execute([':limit' => time() - $max_lifetime]);
                return $stmt->rowCount();
            }
        }
    }

    // Se algum script (ex.: index.php) abriu sessão padrão antes de incluir conexao.php, reinicia com handler em banco
    if (session_status() === PHP_SESSION_ACTIVE) {
        session_write_close();
    }

    session_set_save_handler(new HalfWayPdoSessionHandler($pdo), true);
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => true,
        'httponly' => true,
        'samesite' => 'None',
    ]);
    session_start();
} elseif (session_status() === PHP_SESSION_NONE) {
    session_start();
}
?>
