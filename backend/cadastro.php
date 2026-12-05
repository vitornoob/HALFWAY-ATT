<?php
// Executa o chatbot sob demanda pelo PHP, sem iniciar um servidor Flask.
if ($_SERVER['REQUEST_METHOD'] === 'POST' && stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== false) {
    header('Content-Type: application/json; charset=utf-8');

    if (session_status() === PHP_SESSION_NONE) {
        session_start();
    }

    $responder = static function (array $dados, int $status = 200): void {
        http_response_code($status);
        echo json_encode($dados, JSON_UNESCAPED_UNICODE);
        exit;
    };

    try {
        $input = json_decode(file_get_contents('php://input'), true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $e) {
        $responder(['resposta' => 'A mensagem enviada é inválida.'], 400);
    }

    if (!is_array($input)) {
        $responder(['resposta' => 'A mensagem enviada é inválida.'], 400);
    }

    $modo = $input['modo'] ?? 'cadastro';
    if (!in_array($modo, ['cadastro', 'vagas'], true)) {
        $responder(['resposta' => 'Modo de conversa inválido.'], 400);
    }

    if ($modo === 'vagas' && empty($_SESSION['empresa_id'])) {
        $responder(['resposta' => 'Sessão expirada. Faça login novamente.'], 401);
    }

    $mensagem = $input['mensagem'] ?? '';
    if (!is_string($mensagem)) {
        $responder(['resposta' => 'A mensagem enviada é inválida.'], 400);
    }

    $chaveSessao = "bot_estado_{$modo}";
    $estado = $_SESSION[$chaveSessao] ?? null;
    $campoDicionario = $modo === 'cadastro' ? 'dados' : 'rascunho';
    if (is_array($estado) && array_key_exists($campoDicionario, $estado) && $estado[$campoDicionario] === []) {
        $estado[$campoDicionario] = new stdClass();
    } elseif ($estado instanceof stdClass && property_exists($estado, $campoDicionario) && $estado->{$campoDicionario} === []) {
        $estado->{$campoDicionario} = new stdClass();
    }

    $payload = [
        'modo'       => $modo,
        'mensagem'   => $mensagem,
        'sessao_id'  => session_id(),
        'empresa_id' => $_SESSION['empresa_id'] ?? null,
        'estado'     => $estado
    ];

    $scriptPython = __DIR__ . DIRECTORY_SEPARATOR . 'chatbot_python' . DIRECTORY_SEPARATOR . 'bot_pi.py';
    $pythonExecutavel = getenv('BOT_PYTHON') ?: 'python';
    $process = proc_open([$pythonExecutavel, $scriptPython], [
        0 => ['pipe', 'r'],
        1 => ['pipe', 'w'],
        2 => ['pipe', 'w']
    ], $pipes, dirname($scriptPython));

    if (!is_resource($process)) {
        error_log('Não foi possível iniciar o processo do chatbot Python.');
        $responder(['resposta' => 'Não foi possível iniciar o assistente.'], 500);
    }

    fwrite($pipes[0], json_encode($payload, JSON_UNESCAPED_UNICODE));
    fclose($pipes[0]);
    $saida = stream_get_contents($pipes[1]);
    $erroPython = stream_get_contents($pipes[2]);
    fclose($pipes[1]);
    fclose($pipes[2]);
    $codigoSaida = proc_close($process);

    $resposta = json_decode($saida);
    if ($codigoSaida !== 0 || !($resposta instanceof stdClass) || !isset($resposta->resposta)) {
        error_log(sprintf(
            'Falha no chatbot Python (código %s, saída %d bytes): %s',
            var_export($codigoSaida, true),
            strlen($saida),
            trim($erroPython)
        ));
        $responder(['resposta' => 'O assistente não conseguiu processar a mensagem. Tente novamente.'], 500);
    }

    if (property_exists($resposta, 'estado')) {
        if ($resposta->estado === null) {
            unset($_SESSION[$chaveSessao]);
        } else {
            $_SESSION[$chaveSessao] = $resposta->estado;
        }
        unset($resposta->estado);
    }

    $responder((array) $resposta);
}
?>
<?php
require __DIR__ . '/config/conexao.php';

$mensagem = '';
$tipo_msg = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $razao_social = trim($_POST['razao_social'] ?? '');
    $cnpj         = trim($_POST['cnpj'] ?? '');
    $email        = trim($_POST['email'] ?? '');
    $telefone     = trim($_POST['telefone'] ?? '');
    $senha        = $_POST['senha'] ?? '';

    if ($razao_social && $cnpj && $email && $senha) {
        try {
            $senhaHash = password_hash($senha, PASSWORD_DEFAULT);
            $sql = "INSERT INTO empresas (razao_social, cnpj, email, telefone, senha) 
                    VALUES (:razao_social, :cnpj, :email, :telefone, :senha)";
            $stmt = $pdo->prepare($sql);
            $stmt->execute([
                ':razao_social' => $razao_social,
                ':cnpj'         => $cnpj,
                ':email'        => $email,
                ':telefone'     => $telefone,
                ':senha'        => $senhaHash
            ]);

            $mensagem = "Empresa cadastrada com sucesso! Você já pode fazer login.";
            $tipo_msg = "alert-success";
        } catch (PDOException $e) {
            $mensagem = "Erro ao cadastrar: CNPJ ou E-mail já existente.";
            $tipo_msg = "alert-error";
        }
    } else {
        $mensagem = "Preencha todos os campos obrigatórios.";
        $tipo_msg = "alert-error";
    }
}
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Cadastro de Empresa - PI Vagas</title>
    <link rel="stylesheet" href="css/style.css?v=3">
</head>
<body>
    <div class="auth-wrapper">
        <div class="card">
            <h1>Cadastro de Empresa</h1>
            <p class="subtitle">Preencha os dados ou use o Assistente Virtual no canto inferior</p>

            <?php if ($mensagem): ?>
                <div class="alert <?= $tipo_msg ?>" id="msg-retorno"><?= htmlspecialchars($mensagem) ?></div>
            <?php endif; ?>

            <form method="POST" action="cadastro.php" id="form-cadastro-empresa">
                <div class="form-group">
                    <label for="razao_social">Razão Social *</label>
                    <input type="text" id="razao_social" name="razao_social" required placeholder="Ex: Tech Solutions Ltda">
                </div>

                <div class="form-group">
                    <label for="cnpj">CNPJ *</label>
                    <input type="text" id="cnpj" name="cnpj" required placeholder="00.000.000/0001-00">
                </div>

                <div class="form-group">
                    <label for="email">E-mail Corporativo *</label>
                    <input type="email" id="email" name="email" required placeholder="contato@empresa.com.br">
                </div>

                <div class="form-group">
                    <label for="telefone">Telefone</label>
                    <input type="text" id="telefone" name="telefone" placeholder="(81) 99999-9999">
                </div>

                <div class="form-group">
                    <label for="senha">Senha de Acesso *</label>
                    <input type="password" id="senha" name="senha" required placeholder="Crie uma senha forte">
                </div>

                <button type="submit" id="btn-salvar-empresa" class="btn btn-primary">Cadastrar Empresa</button>
            </form>

            <div class="text-center">
                <p>Já possui cadastro? <a href="index.php" id="link-login">Fazer Login</a></p>
            </div>
        </div>
    </div>

    <!-- Botão Flutuante e Janela do Chatbot -->
    <button type="button" class="chat-toggle-btn" id="btn-abrir-chat">💬 Assistente Virtual</button>

    <div class="chat-widget hidden" id="chat-widget">
        <div class="chat-header">
            <strong>🤖 Assistente PI Vagas</strong>
            <button type="button" id="btn-fechar-chat" title="Minimizar">✕</button>
        </div>

        <div class="chat-messages" id="chat-messages">
            <div class="msg msg-bot">Olá! Sou o assistente de cadastro. Vou te guiar pelas perguntas necessárias.

1️⃣ Qual é a <strong>Razão Social</strong> da sua empresa?</div>
        </div>

        <div class="chat-quick-replies">
            <button type="button" class="chip-btn" onclick="enviarRapido('Quais dados são obrigatórios?')">Quais dados?</button>
            <button type="button" class="chip-btn" onclick="enviarRapido('O cadastro é gratuito?')">É gratuito?</button>
            <button type="button" class="chip-btn" onclick="enviarRapido('Reiniciar')">Reiniciar</button>
        </div>

        <form class="chat-input-area" id="form-chat">
            <input type="text" id="chat-input" placeholder="Digite sua resposta..." autocomplete="off" required>
            <button type="submit" id="btn-enviar-chat">Enviar</button>
        </form>
    </div>

    <script>
        const chatWidget = document.getElementById('chat-widget');
        const btnAbrir = document.getElementById('btn-abrir-chat');
        const btnFechar = document.getElementById('btn-fechar-chat');
        const formChat = document.getElementById('form-chat');
        const chatInput = document.getElementById('chat-input');
        const chatMessages = document.getElementById('chat-messages');

        btnAbrir.addEventListener('click', () => chatWidget.classList.toggle('hidden'));
        btnFechar.addEventListener('click', () => chatWidget.classList.add('hidden'));

        function adicionarMensagem(texto, tipo) {
            const div = document.createElement('div');
            div.className = `msg ${tipo === 'usuario' ? 'msg-user' : 'msg-bot'}`;
            String(texto).split(/(\*\*.*?\*\*)/g).forEach((trecho) => {
                if (trecho.startsWith('**') && trecho.endsWith('**')) {
                    const destaque = document.createElement('strong');
                    destaque.textContent = trecho.slice(2, -2);
                    div.appendChild(destaque);
                } else {
                    div.appendChild(document.createTextNode(trecho));
                }
            });
            chatMessages.appendChild(div);
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }

        async function processarMensagem(texto) {
            adicionarMensagem(texto, 'usuario');
            chatInput.value = '';

            try {
                const res = await fetch('cadastro.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ modo: 'cadastro', mensagem: texto })
                });
                const data = await res.json();
                adicionarMensagem(data.resposta, 'bot');

                // Preenche automaticamente os inputs da tela ao confirmar os dados
                if (data.preencherFormulario) {
                    document.getElementById('razao_social').value = data.preencherFormulario.razao_social;
                    document.getElementById('cnpj').value = data.preencherFormulario.cnpj;
                    document.getElementById('email').value = data.preencherFormulario.email;
                    document.getElementById('telefone').value = data.preencherFormulario.telefone;
                    document.getElementById('senha').value = data.preencherFormulario.senha;
                }
            } catch (err) {
                adicionarMensagem('Erro ao conectar com o servidor do chatbot.', 'bot');
            }
        }

        formChat.addEventListener('submit', (e) => {
            e.preventDefault();
            const texto = chatInput.value.trim();
            if (texto) processarMensagem(texto);
        });

        function enviarRapido(texto) {
            processarMensagem(texto);
        }
    </script>
</body>
</html>