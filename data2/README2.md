# FH6 Unified Physics & Car Database — Docker & Web Explorer

Ambiente Docker completo para o banco unificado do **Forza Horizon 6** em **PostgreSQL 16 (`UTF-8`)** com interface web interativa para explorar os 705 veículos, os 4 schemas (`core`, `physics`, `raw_sqlite`, `raw_html`), curvas de torque/potência e geração de tunes ao vivo em PL/pgSQL (`physics.fn_generate_tune`).

## Serviços Ativos (`docker-compose.yml`)

| Serviço | Container | Porta Local | Descrição |
|---|---|---|---|
| `fh6-db` | `fh6-db` (`postgres:16-alpine`) | `127.0.0.1:5432` | Banco PostgreSQL 16 (`fh6`, usuário `postgres`, senha `postgres`) inicializado automaticamente via `unified_db_sql/run_all.sql` com volume persistente `fh6_pgdata`. |
| `fh6-web` | `fh6-web` (FastAPI + Uvicorn) | `http://localhost:8080` | Interface web simples e responsiva: catálogo dos 705 carros, gráfico SVG de torque/potência, simulador de tune PL/pgSQL ao vivo, explorador das 145 tabelas + 4 views e console SQL somente-leitura. |

## Comandos Principais

```powershell
# Subir (ou reconstruir) o banco e a interface web
docker compose up -d --build

# Verificar saúde dos containers
docker compose ps

# Reaplicar o bundle SQL idempotente manualmente no banco em execução
docker exec fh6-db psql -h 127.0.0.1 -U postgres -d fh6 -v ON_ERROR_STOP=1 -c "\cd /unified_db_sql" -c "\i run_all.sql"

# Executar o validador completo (SQL estático + paridade física + PG16 ao vivo)
python etl/validate_parity.py

# Parar os containers mantendo os dados no volume fh6_pgdata
docker compose stop

# Recriar o banco do zero (remove o volume persistente)
docker compose down -v
docker compose up -d --build
```
