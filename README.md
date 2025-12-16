# Catalog Enricher (Monorepo)

Aplicação independente para enriquecer tabelas (Excel/CSV) com links e assets (imagens, fichas técnicas, 2D/3D, etc.) a partir do website de um fabricante.

Inclui:
- **Catalog Enricher** (UI + API + Jobs + Export)
- **Credentials Vault** (perfis Odoo cifrados + handoff token + sessão)

> Nota: Nesta fase o Enricher **não chama o Odoo**. Apenas prepara o Vault + handshake para integração futura com o Odoo Importer.

## Requisitos
- Node 18+
- (Opcional) Docker

## Quickstart (local)
```bash
npm install
npm run dev:all
```

Backend: http://localhost:4010  
Frontend: http://localhost:5173

## Variáveis (.env)
Copia `server/.env.example` para `server/.env` e define `VAULT_MASTER_KEY`.

## Docker (dev)
```bash
docker compose up --build
```

## Integração futura com o Odoo Importer
Ver `INTEGRATION_NOTES.md`.
