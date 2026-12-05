<?php
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

require __DIR__ . '/config/conexao.php';

$erro = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $email = trim($_POST['email'] ?? '');
    $senha = $_POST['senha'] ?? '';

    $stmt = $pdo->prepare("SELECT * FROM empresas WHERE email = :email LIMIT 1");
    $stmt->execute([':email' => $email]);
    $empresa = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($empresa && password_verify($senha, $empresa['senha'])) {
        $_SESSION['empresa_id'] = $empresa['id'];
        $_SESSION['empresa_nome'] = $empresa['razao_social'];
        header('Location: vagas.php');
        exit;
    } else {
        $erro = "E-mail ou senha inválidos.";
    }
}
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Login Empresarial - PI Vagas</title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
    <div class="auth-wrapper">
        <div class="card">
            <h1>Acesso Empresarial</h1>
            <p class="subtitle">Entre com as credenciais da sua empresa</p>

            <?php if ($erro): ?>
                <div class="alert alert-error" id="msg-erro"><?= htmlspecialchars($erro) ?></div>
            <?php endif; ?>

            <form method="POST" action="index.php" id="form-login">
                <div class="form-group">
                    <label for="email">E-mail Corporativo</label>
                    <input type="email" id="email" name="email" required placeholder="contato@empresa.com.br">
                </div>

                <div class="form-group">
                    <label for="senha">Senha</label>
                    <input type="password" id="senha" name="senha" required placeholder="••••••••">
                </div>

                <button type="submit" id="btn-entrar" class="btn btn-primary">Entrar no Sistema</button>
            </form>

            <div class="text-center">
                <p>Ainda não tem cadastro? <a href="cadastro.php" id="link-cadastro">Cadastrar Empresa</a></p>
            </div>
        </div>
    </div>
</body>
</html>