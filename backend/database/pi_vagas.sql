/*M!999999\- enable the sandbox mode */ 
-- MariaDB dump 10.19  Distrib 10.11.19-MariaDB, for Win64 (AMD64)
--
-- Host: localhost    Database: pi_vagas
-- ------------------------------------------------------
-- Server version	10.11.19-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `chat_historico`
--

DROP TABLE IF EXISTS `chat_historico`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `chat_historico` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `sessao_id` varchar(100) NOT NULL,
  `remetente` enum('usuario','bot') NOT NULL,
  `mensagem` text NOT NULL,
  `intencao_detectada` varchar(60) DEFAULT NULL,
  `criado_em` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=70 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `chat_historico`
--

LOCK TABLES `chat_historico` WRITE;
/*!40000 ALTER TABLE `chat_historico` DISABLE KEYS */;
INSERT INTO `chat_historico` VALUES
(1,'5c8f01ccf3393627803b7b5a6a291fac','usuario','X','DADO_CADASTRO','2026-12-01 22:55:37'),
(2,'5c8f01ccf3393627803b7b5a6a291fac','bot','Por favor, informe uma **Raz├úo Social** v├ílida (m├¡nimo 3 caracteres).','razao_social','2026-12-01 22:55:37'),
(3,'5c8f01ccf3393627803b7b5a6a291fac','usuario','Casa da Padaria','DADO_CADASTRO','2026-12-01 22:56:05'),
(4,'5c8f01ccf3393627803b7b5a6a291fac','bot','├ôtimo, **Casa da Padaria**! Agora digite o **CNPJ** da empresa (ex: 00.000.000/0001-00).','razao_social','2026-12-01 22:56:05'),
(5,'5c8f01ccf3393627803b7b5a6a291fac','usuario','12.000.000/0001-00','DADO_CADASTRO','2026-12-01 22:56:31'),
(6,'5c8f01ccf3393627803b7b5a6a291fac','bot','CNPJ registrado! Qual ser├í o **e-mail corporativo** para login?','cnpj','2026-12-01 22:56:31'),
(7,'5c8f01ccf3393627803b7b5a6a291fac','usuario','casa.padaria@email.com','DADO_CADASTRO','2026-12-01 22:56:48'),
(8,'5c8f01ccf3393627803b7b5a6a291fac','bot','Perfeito! Agora informe um **telefone/WhatsApp** comercial (ou digite **pular**).','email','2026-12-01 22:56:48'),
(9,'5c8f01ccf3393627803b7b5a6a291fac','usuario','81 99995555','DADO_CADASTRO','2026-12-01 22:57:11'),
(10,'5c8f01ccf3393627803b7b5a6a291fac','bot','Quase l├í! Crie uma **senha de acesso** com pelo menos 6 caracteres.','telefone','2026-12-01 22:57:11'),
(11,'5c8f01ccf3393627803b7b5a6a291fac','usuario','asdfgh','DADO_CADASTRO','2026-12-01 22:57:27'),
(12,'5c8f01ccf3393627803b7b5a6a291fac','bot','Confira os dados coletados:\nÔÇó **Raz├úo Social:** Casa da Padaria\nÔÇó **CNPJ:** 12.000.000/0001-00\nÔÇó **E-mail:** casa.padaria@email.com\nÔÇó **Telefone:** 81 99995555\n\nDigite **Confirmar** para salvar o cadastro no banco de dados ou **Reiniciar** para corrigir.','senha','2026-12-01 22:57:27'),
(13,'5c8f01ccf3393627803b7b5a6a291fac','usuario','Quais dados s├úo obrigat├│rios?','DUVIDA_DADOS','2026-12-01 23:02:07'),
(14,'5c8f01ccf3393627803b7b5a6a291fac','bot','Para cadastrar sua empresa precisamos de: **Raz├úo Social**, **CNPJ**, **E-mail Corporativo**, **Telefone** (opcional) e **Senha**. Vamos continuar de onde paramos! Informe o dado solicitado anteriormente.','confirmacao','2026-12-01 23:02:07'),
(15,'5c8f01ccf3393627803b7b5a6a291fac','usuario','O cadastro ├® gratuito?','DUVIDA_CUSTO','2026-12-01 23:02:10'),
(16,'5c8f01ccf3393627803b7b5a6a291fac','bot','O cadastro de empresas e a publica├º├úo de vagas no **PI Vagas** s├úo 100% gratuitos! Podemos continuar seu cadastro?','confirmacao','2026-12-01 23:02:10'),
(17,'5c8f01ccf3393627803b7b5a6a291fac','usuario','Reiniciar','REINICIAR','2026-12-01 23:02:19'),
(18,'5c8f01ccf3393627803b7b5a6a291fac','bot','Fluxo reiniciado! Vamos come├ºar novamente. Qual ├® a **Raz├úo Social** da sua empresa?','razao_social','2026-12-01 23:02:19'),
(19,'a7a502c9f6545a2013ab0eef24ddbe22','usuario','11.000.000/001-09','DADO_CADASTRO','2026-12-02 19:04:19'),
(20,'a7a502c9f6545a2013ab0eef24ddbe22','bot','├ôtimo, **11.000.000/001-09**! Agora digite o **CNPJ** (ex: 00.000.000/0001-00).','razao_social','2026-12-02 19:04:19'),
(21,'probe','usuario','Empresa Exemplo','DADO_CADASTRO','2026-12-02 19:06:21'),
(22,'probe','bot','├ôtimo, **Empresa Exemplo**! Agora digite o **CNPJ** (ex: 00.000.000/0001-00).','razao_social','2026-12-02 19:06:21'),
(23,'72aecc82041136e2b8f59cb8846ae2bb','usuario','Teste','DADO_CADASTRO','2026-12-02 19:06:54'),
(24,'72aecc82041136e2b8f59cb8846ae2bb','bot','├ôtimo, **Teste**! Agora digite o **CNPJ** (ex: 00.000.000/0001-00).','razao_social','2026-12-02 19:06:54'),
(25,'27807ea6bb231bba5bd7b006d0e199ae','usuario','Teste','DADO_CADASTRO','2026-12-02 19:07:34'),
(26,'27807ea6bb231bba5bd7b006d0e199ae','bot','├ôtimo, **Teste**! Agora digite o **CNPJ** (ex: 00.000.000/0001-00).','razao_social','2026-12-02 19:07:34'),
(27,'cd826e48ffbc68c5ae666377ccde2db5','usuario','Teste no XAMPP','DADO_CADASTRO','2026-12-02 19:07:59'),
(28,'cd826e48ffbc68c5ae666377ccde2db5','bot','├ôtimo, **Teste no XAMPP**! Agora digite o **CNPJ** (ex: 00.000.000/0001-00).','razao_social','2026-12-02 19:07:59'),
(29,'3f0d1b63d8fa2b77f3991a0c0f3043b3','usuario','Empresa Teste','DADO_CADASTRO','2026-12-02 19:08:15'),
(30,'3f0d1b63d8fa2b77f3991a0c0f3043b3','bot','├ôtimo, **Empresa Teste**! Agora digite o **CNPJ** (ex: 00.000.000/0001-00).','razao_social','2026-12-02 19:08:15'),
(31,'3f0d1b63d8fa2b77f3991a0c0f3043b3','usuario','00.000.000/0001-00','DADO_CADASTRO','2026-12-02 19:08:16'),
(32,'3f0d1b63d8fa2b77f3991a0c0f3043b3','bot','CNPJ registrado! Qual ser├í o **e-mail corporativo**?','cnpj','2026-12-02 19:08:16'),
(33,'a7a502c9f6545a2013ab0eef24ddbe22','usuario','11.000.000/0001-00','DADO_CADASTRO','2026-12-02 19:09:28'),
(34,'a7a502c9f6545a2013ab0eef24ddbe22','bot','├ôtimo, **11.000.000/0001-00**! Agora digite o **CNPJ** (ex: 00.000.000/0001-00).','razao_social','2026-12-02 19:09:28'),
(35,'a7a502c9f6545a2013ab0eef24ddbe22','usuario','Reiniciar','REINICIAR','2026-12-02 19:09:41'),
(36,'a7a502c9f6545a2013ab0eef24ddbe22','bot','Fluxo reiniciado! Qual ├® a **Raz├úo Social** da sua empresa?','razao_social','2026-12-02 19:09:41'),
(37,'a7a502c9f6545a2013ab0eef24ddbe22','usuario','Armaz├â┬®m S├â┬úo Jos├â┬®','DADO_CADASTRO','2026-12-02 19:10:00'),
(38,'a7a502c9f6545a2013ab0eef24ddbe22','usuario','Reiniciar','REINICIAR','2026-12-02 19:10:30'),
(39,'a7a502c9f6545a2013ab0eef24ddbe22','bot','Fluxo reiniciado! Qual ├® a **Raz├úo Social** da sua empresa?','razao_social','2026-12-02 19:10:30'),
(40,'a7a502c9f6545a2013ab0eef24ddbe22','usuario','Armaz├â┬®m S├â┬úo Jos├â┬®','DADO_CADASTRO','2026-12-02 19:10:47'),
(41,'repro','usuario','Empresa Teste','DADO_CADASTRO','2026-12-02 19:12:22'),
(42,'46fe0fe01ed6832f8610d4ba641f6b04','usuario','ajuda','DUVIDA_DADOS','2026-12-02 19:12:45'),
(43,'46fe0fe01ed6832f8610d4ba641f6b04','bot','Precisamos de: **Raz├úo Social**, **CNPJ**, **E-mail Corporativo**, **Telefone** (opcional) e **Senha**. Informe o dado solicitado anteriormente.','razao_social','2026-12-02 19:12:45'),
(44,'46fe0fe01ed6832f8610d4ba641f6b04','usuario','Empresa Teste','DADO_CADASTRO','2026-12-02 19:12:46'),
(45,'46fe0fe01ed6832f8610d4ba641f6b04','bot','├ôtimo, **Empresa Teste**! Agora digite o **CNPJ** (ex: 00.000.000/0001-00).','razao_social','2026-12-02 19:12:46'),
(46,'e91ab389e15345d73626ec327c26eac1','usuario','ajuda','DUVIDA_DADOS','2026-12-02 19:13:20'),
(47,'e91ab389e15345d73626ec327c26eac1','bot','Precisamos de: **Raz├úo Social**, **CNPJ**, **E-mail Corporativo**, **Telefone** (opcional) e **Senha**. Informe o dado solicitado anteriormente.','razao_social','2026-12-02 19:13:20'),
(48,'e91ab389e15345d73626ec327c26eac1','usuario','Empresa Teste','DADO_CADASTRO','2026-12-02 19:13:22'),
(49,'e91ab389e15345d73626ec327c26eac1','bot','├ôtimo, **Empresa Teste**! Agora digite o **CNPJ** (ex: 00.000.000/0001-00).','razao_social','2026-12-02 19:13:22'),
(50,'a7a502c9f6545a2013ab0eef24ddbe22','usuario','Armaz├â┬®m S├â┬úo Jos├â┬®','DADO_CADASTRO','2026-12-02 19:13:59'),
(51,'a7a502c9f6545a2013ab0eef24ddbe22','bot','├ôtimo, **Armaz├â┬®m S├â┬úo Jos├â┬®**! Agora digite o **CNPJ** (ex: 00.000.000/0001-00).','razao_social','2026-12-02 19:13:59'),
(52,'94762eb97b02933b724a02e59d3d0483','usuario','Armaz├â┬®m S├â┬úo Jos├â┬®','DADO_CADASTRO','2026-12-02 19:15:05'),
(53,'94762eb97b02933b724a02e59d3d0483','bot','├ôtimo, **Armaz├â┬®m S├â┬úo Jos├â┬®**! Agora digite o **CNPJ** (ex: 00.000.000/0001-00).','razao_social','2026-12-02 19:15:05'),
(54,'4df9b3fb4799cbff604d98179818075b','usuario','Armaz├®m S├úo Jos├®','DADO_CADASTRO','2026-12-02 19:15:19'),
(55,'4df9b3fb4799cbff604d98179818075b','bot','├ôtimo, **Armaz├®m S├úo Jos├®**! Agora digite o **CNPJ** (ex: 00.000.000/0001-00).','razao_social','2026-12-02 19:15:19'),
(56,'f26357af6a0fcb63c5fb8bbfdc17584e','usuario','Armaz├®m S├úo Jos├®','DADO_CADASTRO','2026-12-02 19:15:30'),
(57,'f26357af6a0fcb63c5fb8bbfdc17584e','bot','├ôtimo, **Armaz├®m S├úo Jos├®**! Agora digite o **CNPJ** (ex: 00.000.000/0001-00).','razao_social','2026-12-02 19:15:30'),
(58,'a7a502c9f6545a2013ab0eef24ddbe22','usuario','Armaz├®m S├úo Jos├®','DADO_CADASTRO','2026-12-02 19:15:53'),
(59,'a7a502c9f6545a2013ab0eef24ddbe22','bot','O CNPJ precisa ter **14 d├¡gitos**. Digite novamente:','cnpj','2026-12-02 19:15:53'),
(60,'a7a502c9f6545a2013ab0eef24ddbe22','usuario','11.000.000/0001-00','DADO_CADASTRO','2026-12-02 19:16:15'),
(61,'a7a502c9f6545a2013ab0eef24ddbe22','bot','CNPJ registrado! Qual ser├í o **e-mail corporativo**?','cnpj','2026-12-02 19:16:15'),
(62,'a7a502c9f6545a2013ab0eef24ddbe22','usuario','saojose@email.com','DADO_CADASTRO','2026-12-02 19:16:33'),
(63,'a7a502c9f6545a2013ab0eef24ddbe22','bot','Informe o **telefone/WhatsApp** comercial (ou digite **pular**).','email','2026-12-02 19:16:33'),
(64,'a7a502c9f6545a2013ab0eef24ddbe22','usuario','81996000000','DADO_CADASTRO','2026-12-02 19:16:55'),
(65,'a7a502c9f6545a2013ab0eef24ddbe22','bot','Crie uma **senha de acesso** (m├¡nimo 6 caracteres).','telefone','2026-12-02 19:16:55'),
(66,'a7a502c9f6545a2013ab0eef24ddbe22','usuario','[senha omitida]','DADO_CADASTRO','2026-12-02 19:17:09'),
(67,'a7a502c9f6545a2013ab0eef24ddbe22','bot','A senha deve ter no m├¡nimo **6 caracteres**. Digite outra:','senha','2026-12-02 19:17:09'),
(68,'a7a502c9f6545a2013ab0eef24ddbe22','usuario','[senha omitida]','DADO_CADASTRO','2026-12-02 19:17:20'),
(69,'a7a502c9f6545a2013ab0eef24ddbe22','bot','Confira os dados:\nÔÇó **Raz├úo Social:** Armaz├â┬®m S├â┬úo Jos├â┬®\nÔÇó **CNPJ:** 11.000.000/0001-00\nÔÇó **E-mail:** saojose@email.com\nDigite **Confirmar** para salvar ou **Reiniciar** para corrigir.','senha','2026-12-02 19:17:20');
/*!40000 ALTER TABLE `chat_historico` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `empresas`
--

DROP TABLE IF EXISTS `empresas`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `empresas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `razao_social` varchar(150) NOT NULL,
  `cnpj` varchar(18) NOT NULL,
  `email` varchar(120) NOT NULL,
  `telefone` varchar(20) DEFAULT NULL,
  `senha` varchar(255) NOT NULL,
  `criado_em` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `cnpj` (`cnpj`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `empresas`
--

LOCK TABLES `empresas` WRITE;
/*!40000 ALTER TABLE `empresas` DISABLE KEYS */;
INSERT INTO `empresas` VALUES
(1,'Tech Solutions Ltda','00.123.456/0001-00','tech.solutions@email.com','81 9999-9999','$2y$12$Zl1R.3bYh2m8I1514hifs.g.xz5QafBmI53xtTYEwO3Wcj1qd5uSm','2026-12-01 22:20:26'),
(2,'Casa da Padaria','12.000.000/0001-00','casa.padaria@email.com','81 99995555','$2y$12$n5sVfsZ07cAMfT.A4Ul12O2uaSlSWQKluMNTjT3PuGtaFEkVc8viO','2026-12-01 22:57:47'),
(4,'Armaz├®m S├úo Jos├®','11.000.000/0001-00','saojose@email.com','81996000000','$2y$12$W3HnDlKscWtx1qAFWjcw9ellMaEoAQ85kVKaeZIUQJXBsetiUxZDW','2026-12-02 19:17:28');
/*!40000 ALTER TABLE `empresas` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `vagas`
--

DROP TABLE IF EXISTS `vagas`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `vagas` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `empresa_id` int(11) NOT NULL,
  `titulo` varchar(120) NOT NULL,
  `modelo` enum('Presencial','H├¡brido','Remoto') NOT NULL,
  `quantidade` int(11) NOT NULL DEFAULT 1,
  `salario` decimal(10,2) DEFAULT NULL,
  `descricao` text DEFAULT NULL,
  `status` enum('Aberta','Encerrada') DEFAULT 'Aberta',
  `criado_em` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `empresa_id` (`empresa_id`),
  CONSTRAINT `vagas_ibfk_1` FOREIGN KEY (`empresa_id`) REFERENCES `empresas` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `vagas`
--

LOCK TABLES `vagas` WRITE;
/*!40000 ALTER TABLE `vagas` DISABLE KEYS */;
INSERT INTO `vagas` VALUES
(2,1,'Analista de Dados','Presencial',1,4500.00,'Conhecimento em SQL e Python.','Aberta','2026-12-01 22:28:11'),
(3,1,'Desenvolvedor j├║nior','Presencial',1,3500.00,'Conhecimento em frontend e JavaScript','Aberta','2026-12-02 15:25:46'),
(4,4,'Balconista','Presencial',1,1700.00,'Atendimento ao cliente. No├º├úo de inform├ítica.','Aberta','2026-12-02 19:18:49');
/*!40000 ALTER TABLE `vagas` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-02 16:28:04
