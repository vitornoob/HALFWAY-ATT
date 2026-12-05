<?php
require __DIR__ . '/config/conexao.php';
$_SESSION = [];
session_destroy();
header('Location: index.php');
exit;