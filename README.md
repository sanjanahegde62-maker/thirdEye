# ThirdEye AI

ThirdEye AI is a full-stack automated code-review and quality assurance platform originally developed for the IBM Bob 2.0 Hackathon. It provides static analysis for security vulnerabilities, code-quality diagnostics, human-in-the-loop review approvals, and automated test readiness stubs.

---

## Architecture Overview

The repository is structured as a unified monorepo containing three decoupled components:

```
thirdEye/
├── backend/            # Spring Boot REST API and Static Analysis Engine
├── frontend/           # React 18 + Vite dashboard user interface
├── mcp-server/         # Optional IBM Bob Model Context Protocol (MCP) server
├── .gitignore          # Unified monorepo ignore rules
└── README.md           # Monorepo setup and execution documentation
```

### 1. Backend (`backend/`)
- **Framework**: Spring Boot 4.1.1 (Java 17 target, compatible with Java 21)
- **Security**: Spring Security session-based authentication with BCrypt password hashing and CORS credential support
- **Persistence**: Spring Data JPA with H2 in-memory database by default (PostgreSQL profile supported)
- **Engine**: AST-like regex-based static analysis engine with deterministic rule suites (SQL Injection, Hardcoded Credentials, Dangerous Process Execution, Unsafe Deserialization)
- **Test Suite**: JUnit 5 + Mockito + Spring Boot Test (152 passing automated tests)

### 2. Frontend (`frontend/`)
- **Framework**: React 18 with Vite
- **Styling**: Tailwind CSS with custom theme palettes
- **Routing**: React Router v6
- **API Client**: Modular fetch client with session credential handling and configurable base URL via `VITE_API_BASE_URL`

### 3. IBM Bob MCP Server (`mcp-server/`)
- **Runtime**: Node.js + TypeScript
- **Purpose**: Optional Model Context Protocol adapter exposing ThirdEye backend REST endpoints as native tools for IBM Bob agents.
- **Independence**: The core backend and frontend function fully without running the MCP server.

---

## Prerequisites

- **Java Development Kit (JDK)**: Java 17 or Java 21 (Eclipse Adoptium Temurin recommended)
- **Node.js**: v18.0.0 or higher
- **Package Manager**: npm v9+

---

## Quick Start (Local Development)

### 1. Start the Backend

Open a terminal in the project root:

```bash
cd backend
# On Windows:
.\mvnw.cmd spring-boot:run

# On Linux/macOS:
./mvnw spring-boot:run
```

The Spring Boot backend starts at `http://localhost:8080`.
- **H2 Console**: Accessible at `http://localhost:8080/h2-console` (JDBC URL: `jdbc:h2:mem:thirdeye_test` or `jdbc:h2:file:./data/thirdeye`, user: `sa`, password: empty).
- **Default Seed Users**:
  - `alice` / `password123`
  - `bob` / `password123`
  - `reviewer` / `password123`

### 2. Start the Frontend

Open a second terminal in the project root:

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server will launch at `http://localhost:5173`.
- The frontend connects to `http://localhost:8080` by default (defined in `frontend/.env`).
- Cross-origin credentials (`JSESSIONID`) are passed automatically.

---

## Configuration & Environment Variables

### Frontend (`frontend/.env`)
Create or edit `frontend/.env` (see `frontend/.env.example` for reference):

```bash
# Base URL of the backend API (no trailing slash)
VITE_API_BASE_URL=http://localhost:8080
```

### Backend (`backend/src/main/resources/application.properties`)
The backend defaults to an H2 database for zero-configuration local execution. To connect to PostgreSQL:

```properties
spring.datasource.url=jdbc:postgresql://localhost:5432/thirdeye
spring.datasource.username=postgres
spring.datasource.password=your_password
spring.jpa.hibernate.ddl-auto=update
```

---

## Running Verification & Tests

### Backend Unit & Integration Tests
```bash
cd backend
# Run full suite (152 tests):
.\mvnw.cmd test
```

### Frontend Production Build
```bash
cd frontend
npm run build
```

---

## Optional: IBM Bob MCP Server

The MCP server connects IBM Bob to the ThirdEye backend:

```bash
cd mcp-server
npm install
npm run build
npm start
```
