<?php
require __DIR__ . '/config/conexao.php';

if (!isset($_SESSION['empresa_id'])) {
    header('Location: index.php');
    exit;
}

$empresa_id   = $_SESSION['empresa_id'];
$empresa_nome = $_SESSION['empresa_nome'];
$mensagem     = '';
$tipo_msg     = '';
$vaga_edicao  = null;

if (isset($_GET['excluir'])) {
    $id_excluir = (int) $_GET['excluir'];
    $stmt = $pdo->prepare("DELETE FROM vagas WHERE id = :id AND empresa_id = :empresa_id");
    $stmt->execute([':id' => $id_excluir, ':empresa_id' => $empresa_id]);
    $mensagem = "Vaga excluída com sucesso.";
    $tipo_msg = "alert-success";
}

if (isset($_GET['editar'])) {
    $id_editar = (int) $_GET['editar'];
    $stmt = $pdo->prepare("SELECT * FROM vagas WHERE id = :id AND empresa_id = :empresa_id");
    $stmt->execute([':id' => $id_editar, ':empresa_id' => $empresa_id]);
    $vaga_edicao = $stmt->fetch();
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $id_vaga    = $_POST['id_vaga'] ?? '';
    $titulo     = trim($_POST['titulo'] ?? '');
    $modelo     = $_POST['modelo'] ?? 'Presencial';
    $quantidade = max(1, (int) ($_POST['quantidade'] ?? 1));
    $salario    = $_POST['salario'] !== '' ? str_replace(',', '.', $_POST['salario']) : null;
    $descricao  = trim($_POST['descricao'] ?? '');
    $status     = $_POST['status'] ?? 'Aberta';

    if ($titulo) {
        if ($id_vaga) {
            $sql = "UPDATE vagas SET titulo = :titulo, modelo = :modelo, quantidade = :quantidade, salario = :salario, descricao = :descricao, status = :status 
                    WHERE id = :id AND empresa_id = :empresa_id";
            $stmt = $pdo->prepare($sql);
            $stmt->execute([
                ':titulo'     => $titulo,
                ':modelo'     => $modelo,
                ':quantidade' => $quantidade,
                ':salario'    => $salario,
                ':descricao'  => $descricao,
                ':status'     => $status,
                ':id'         => (int) $id_vaga,
                ':empresa_id' => $empresa_id
            ]);
            $mensagem = "Vaga atualizada com sucesso!";
            $tipo_msg = "alert-success";
            $vaga_edicao = null;
        } else {
            $sql = "INSERT INTO vagas (empresa_id, titulo, modelo, quantidade, salario, descricao, status) 
                    VALUES (:empresa_id, :titulo, :modelo, :quantidade, :salario, :descricao, :status)";
            $stmt = $pdo->prepare($sql);
            $stmt->execute([
                ':empresa_id' => $empresa_id,
                ':titulo'     => $titulo,
                ':modelo'     => $modelo,
                ':quantidade' => $quantidade,
                ':salario'    => $salario,
                ':descricao'  => $descricao,
                ':status'     => $status
            ]);
            $mensagem = "Vaga publicada com sucesso!";
            $tipo_msg = "alert-success";
        }
    } else {
        $mensagem = "O título da vaga é obrigatório.";
        $tipo_msg = "alert-error";
    }
}

$stmt = $pdo->prepare("SELECT * FROM vagas WHERE empresa_id = :empresa_id ORDER BY criado_em DESC");
$stmt->execute([':empresa_id' => $empresa_id]);
$vagas = $stmt->fetchAll();

$total_abertas = 0;
foreach ($vagas as $v) {
    if ($v['status'] === 'Aberta') {
        $total_abertas += (int) ($v['quantidade'] ?? 1);
    }
}
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Gestão de Vagas - PI Vagas</title>
    <link rel="stylesheet" href="css/style.css?v=4">
</head>
<body>
    <header class="navbar">
        <div class="brand">PI Vagas | <span><?= htmlspecialchars($empresa_nome) ?></span></div>
        <nav>
            <a href="vagas.php" id="nav-vagas">Minhas Vagas</a>
            <a href="empresas.php" id="nav-empresas">Empresas</a>
            <a href="logout.php" id="nav-logout">Sair</a>
        </nav>
    </header>

    <div class="container">
        <?php if ($mensagem): ?>
            <div class="alert <?= $tipo_msg ?>" id="msg-vaga"><?= htmlspecialchars($mensagem) ?></div>
        <?php endif; ?>

        <div class="card">
            <h2><?= $vaga_edicao ? 'Editar Vaga #' . $vaga_edicao['id'] : 'Publicar Nova Vaga' ?></h2>
            <p class="subtitle">Preencha os dados da oportunidade para disponibilizá-la no portal</p>

            <form method="POST" action="vagas.php" id="form-vaga">
                <input type="hidden" name="id_vaga" value="<?= $vaga_edicao['id'] ?? '' ?>">

                <div class="form-grid">
                    <div class="form-group">
                        <label for="titulo">Título da Vaga *</label>
                        <input type="text" id="titulo" name="titulo" required placeholder="Ex: Desenvolvedor PHP Júnior" value="<?= htmlspecialchars($vaga_edicao['titulo'] ?? '') ?>">
                    </div>

                    <div class="form-group">
                        <label for="modelo">Modelo de Trabalho</label>
                        <select id="modelo" name="modelo">
                            <?php $mod = $vaga_edicao['modelo'] ?? 'Presencial'; ?>
                            <option value="Presencial" <?= $mod === 'Presencial' ? 'selected' : '' ?>>Presencial</option>
                            <option value="Híbrido" <?= $mod === 'Híbrido' ? 'selected' : '' ?>>Híbrido</option>
                            <option value="Remoto" <?= $mod === 'Remoto' ? 'selected' : '' ?>>Remoto</option>
                        </select>
                    </div>

                    <div class="form-group">
                        <label for="quantidade">Quantidade de Vagas *</label>
                        <input type="number" min="1" id="quantidade" name="quantidade" required value="<?= htmlspecialchars($vaga_edicao['quantidade'] ?? 1) ?>">
                    </div>

                    <div class="form-group">
                        <label for="salario">Salário (R$)</label>
                        <input type="number" step="0.01" id="salario" name="salario" placeholder="Ex: 3500.00" value="<?= htmlspecialchars($vaga_edicao['salario'] ?? '') ?>">
                    </div>

                    <div class="form-group">
                        <label for="status">Status</label>
                        <select id="status" name="status">
                            <?php $st = $vaga_edicao['status'] ?? 'Aberta'; ?>
                            <option value="Aberta" <?= $st === 'Aberta' ? 'selected' : '' ?>>Aberta</option>
                            <option value="Encerrada" <?= $st === 'Encerrada' ? 'selected' : '' ?>>Encerrada</option>
                        </select>
                    </div>
                </div>

                <div class="form-group">
                    <label for="descricao">Descrição e Requisitos</label>
                    <textarea id="descricao" name="descricao" rows="3" placeholder="Descreva as atividades e requisitos da vaga..."><?= htmlspecialchars($vaga_edicao['descricao'] ?? '') ?></textarea>
                </div>

                <div class="actions-row">
                    <button type="submit" id="btn-salvar-vaga" class="btn btn-primary" style="width: auto;">
                        <?= $vaga_edicao ? 'Atualizar Vaga' : 'Publicar Vaga' ?>
                    </button>
                    <?php if ($vaga_edicao): ?>
                        <a href="vagas.php" class="btn btn-secondary">Cancelar</a>
                    <?php endif; ?>
                </div>
            </form>
        </div>

        <div class="card">
            <h2>Vagas Cadastradas (<?= $total_abertas ?>)</h2>
            <div class="table-wrapper">
                <table id="tabela-vagas">
                    <thead>
                        <tr data-descricao="<?= htmlspecialchars($v['descricao'] ?? '', ENT_QUOTES, 'UTF-8') ?>">
                            <th>ID</th>
                            <th>Título</th>
                            <th>Modelo</th>
                            <th>Qtd.</th>
                            <th>Salário</th>
                            <th>Status</th>
                            <th>Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php if (empty($vagas)): ?>
                            <tr><td colspan="7">Nenhuma vaga cadastrada até o momento.</td></tr>
                        <?php else: ?>
                            <?php foreach ($vagas as $v): ?>
                                <tr>
                                    <td>#<?= $v['id'] ?></td>
                                    <td><strong><?= htmlspecialchars($v['titulo']) ?></strong></td>
                                    <td><?= htmlspecialchars($v['modelo']) ?></td>
                                    <td><?= (int) ($v['quantidade'] ?? 1) ?></td>
                                    <td><?= $v['salario'] ? 'R$ ' . number_format($v['salario'], 2, ',', '.') : 'A combinar' ?></td>
                                    <td>
                                        <span class="badge <?= $v['status'] === 'Aberta' ? 'badge-aberta' : 'badge-encerrada' ?>">
                                            <?= $v['status'] ?>
                                        </span>
                                    </td>
                                    <td class="actions-row">
                                        <a href="vagas.php?editar=<?= $v['id'] ?>" class="btn btn-secondary">Editar</a>
                                        <a href="vagas.php?excluir=<?= $v['id'] ?>" class="btn btn-danger" onclick="return confirm('Deseja excluir esta vaga?')">Excluir</a>
                                    </td>
                                </tr>
                            <?php endforeach; ?>
                        <?php endif; ?>
                    </tbody>
                </table>
            </div>
        </div>
    </div>
</body>
</html>