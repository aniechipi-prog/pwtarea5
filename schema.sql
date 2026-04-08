-- ============================================================
--  BiblioSys - Sistema de Biblioteca Online
--  Esquema de Base de Datos
-- ============================================================

CREATE DATABASE IF NOT EXISTS bibliosys CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE bibliosys;

-- ------------------------------------------------------------
-- Tabla: roles
-- ------------------------------------------------------------
CREATE TABLE roles (
  id   INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(30) NOT NULL
);

INSERT INTO roles (name) VALUES ('Administrator'), ('Librarian'), ('Reader');

-- ------------------------------------------------------------
-- Tabla: users
-- ------------------------------------------------------------
CREATE TABLE users (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  username  VARCHAR(50)  NOT NULL,
  email     VARCHAR(100) UNIQUE NOT NULL,
  password  VARCHAR(255) NOT NULL,          -- bcrypt hash
  role_id   INT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (role_id) REFERENCES roles(id)
);

-- Usuarios de prueba (contraseñas: admin123 / biblio123 / lector123)
INSERT INTO users (username, email, password, role_id) VALUES
  ('Admin Principal',    'admin@biblio.com',  '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 1),
  ('María Bibliotecaria','biblio@biblio.com', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 2),
  ('Juan Lector',        'lector@biblio.com', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 3),
  ('Ana García',         'ana@biblio.com',    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 3);

-- ------------------------------------------------------------
-- Tabla: books
-- ------------------------------------------------------------
CREATE TABLE books (
  id       INT AUTO_INCREMENT PRIMARY KEY,
  title    VARCHAR(150) NOT NULL,
  author   VARCHAR(100) NOT NULL,
  year     INT,
  genre    VARCHAR(50),
  quantity INT NOT NULL DEFAULT 0
);

INSERT INTO books (title, author, year, genre, quantity) VALUES
  ('Cien Años de Soledad',        'Gabriel García Márquez',   1967, 'Realismo Mágico', 3),
  ('El Quijote',                  'Miguel de Cervantes',      1605, 'Novela',          2),
  ('Sapiens',                     'Yuval Noah Harari',        2011, 'Historia',        4),
  ('1984',                        'George Orwell',            1949, 'Distopía',        2),
  ('El Principito',               'Antoine de Saint-Exupéry', 1943,'Fábula',          5),
  ('Dune',                        'Frank Herbert',            1965, 'Ciencia Ficción', 2),
  ('Brevísima Historia del Tiempo','Stephen Hawking',         1988, 'Ciencia',         3),
  ('La Casa de los Espíritus',    'Isabel Allende',           1982, 'Realismo Mágico', 1);

-- ------------------------------------------------------------
-- Tabla: transactions
-- ------------------------------------------------------------
CREATE TABLE transactions (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  user_id        INT NOT NULL,
  book_id        INT NOT NULL,
  date_of_issue  DATE NOT NULL,
  date_of_return DATE NOT NULL,
  returned       TINYINT(1) NOT NULL DEFAULT 0,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (book_id) REFERENCES books(id)
);
