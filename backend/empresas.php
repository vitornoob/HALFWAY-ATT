<?php
require __DIR__ . '/config/conexao.php';

if (!isset($_SESSION['empresa_id'])) {
    header('Location: index.php');
    exit;
}

// Excluir empresa (Delete)
if (isset($_GET['excluir'])) {
    $idExcluir = (int) $_GET['excluir'];
    $stmt = $pdo->prepare("DELETE FROM empresas WHERE id = :id");
    $stmt->execute([':id' => $idExcluir]);

    if ($idExcluir === (int)$_SESSION['empresa_id']) {
        session_destroy();
        header('Location: index.php');
        exit;
    }
    header('Location: empresas.php');
    exit;
}

// Atualizar empresa (Update)
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['id_editar'])) {
    $id       = (int) $_POST['id_editar'];
    $razao    = trim($_POST['razao_social']);
    $cnpj     = trim($_POST['cnpj']);
    $email    = trim($_POST['email']);
    $telefone = trim($_POST['telefone']);

    $stmt = $pdo->prepare("UPDATE empresas SET razao_social = :razao, cnpj = :cnpj, email = :email, telefone = :telefone WHERE id = :id");
    $stmt->execute([
        ':razao'    => $razao,
        ':cnpj'     => $cnpj,
        ':email'    => $email,
        ':telefone' => $telefone,
        ':id'       => $id
    ]);

    if ($id === (int)$_SESSION['empresa_id']) {
        $_SESSION['empresa_nome'] = $razao;
    }
    header('Location: empresas.php');
    exit;
}

// Buscar empresa para edição
$empresaEditando = null;
if (isset($_GET['editar'])) {
    $stmt = $pdo->prepare("SELECT * FROM empresas WHERE id = :id");
    $stmt->execute([':id' => (int)$_GET['editar']]);
    $empresaEditando = $stmt->fetch(PDO::FETCH_ASSOC);
}

// Listar todas as empresas (Read)
$empresas = $pdo->query("SELECT id, razao_social, cnpj, email, telefone FROM empresas ORDER BY id DESC")->fetchAll(PDO::FETCH_ASSOC);
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>Gerenciar Empresas</title>
    <link rel="stylesheet" href="css/style.css">
</head>
<body>
    <nav class="navbar">
        <div><strong>Sistema Empresarial</strong> | <?= htmlspecialchars($_SESSION['empresa_nome']) ?></div>
        <div>
            <a href="vagas.php">Itens e Serviços</a>
            <a href="empresas.php">Empresas</a>
            <a href="logout.php">Sair</a>
        </div>
    </nav>

    <div class="card card-wide">
        <h2>Empresas Cadastradas</h2>
        <p class="subtitle">Visualize, edite ou remova cadastros empresariais</p>

        <?php if ($empresaEditando): ?>
            <form method="POST" action="empresas.php" style="margin-bottom: 25px; background: #f8fafc; padding: 15px; border-radius: 8px;">
                <h3>Editando Empresa #<?= $empresaEditando['id'] ?></h3>
                <input type="hidden" name="id_editar" value="<?= $empresaEditando['id'] ?>">
                <div class="grid-form">
                    <div class="form-group">
                        <label>Razão Social</label>
                        <input type="text" name="razao_social" value="<?= htmlspecialchars($empresaEditando['razao_social']) ?>" required>
                    </div>
                    <div class="form-group">
                        <label>CNPJ</label>
                        <input type="text" name="cnpj" value="<?= htmlspecialchars($empresaEditando['cnpj']) ?>" required>
                    </div>
                    <div class="form-group">
                        <label>E-mail</label>
                        <input type="email" name="email" value="<?= htmlspecialchars($empresaEditando['email']) ?>" required>
                    </div>
                    <div class="form-group">
                        <label>Telefone</label>
                        <input type="text" name="telefone" value="<?= htmlspecialchars($empresaEditando['telefone']) ?>">
                    </div>
                </div>
                <button type="submit" class="btn btn-primary" style="width: auto;">Salvar Alterações</button>
                <a href="empresas.php" class="btn btn-secondary">Cancelar</a>
            </form>
        <?php endif; ?>

        <table>
            <thead>
                <tr>
                    <th>ID</th>
                    <th>Razão Social</th>
                    <th>CNPJ</th>
                    <th>E-mail</th>
                    <th>Telefone</th>
                    <th>Ações</th>
                </tr>
            </thead>
            <tbody>
                <?php foreach ($empresas as $emp): ?>
                <tr>
                    <td><?= $emp['id'] ?></td>
                    <td><?= htmlspecialchars($emp['razao_social']) ?></td>
                    <td><?= htmlspecialchars($emp['cnpj']) ?></td>
                    <td><?= htmlspecialchars($emp['email']) ?></td>
                    <td><?= htmlspecialchars($emp['telefone']) ?></td>
                    <td>
                        <a href="empresas.php?editar=<?= $emp['id'] ?>" class="btn btn-warning">Editar</a>
                        <a href="empresas.php?excluir=<?= $emp['id'] ?>" class="btn btn-danger" onclick="return confirm('Deseja realmente excluir esta empresa?')">Excluir</a>
                    </td>
                </tr>
                <?php endforeach; ?>
            </tbody>
        </table>
    </div>
</body>
</html>