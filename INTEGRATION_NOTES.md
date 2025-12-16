# Integração (cola final) com Odoo Importer

O Catalog Enricher aceita um `handoff` no URL:
- `http://localhost:5173/enrich?handoff=<TOKEN>`

Fluxo recomendado:
1) O Odoo Importer guarda/atualiza credenciais no Vault.
2) O Odoo Importer pede um handoff token.
3) O Odoo Importer abre o Enricher com `?handoff=...`.

## Endpoints Vault (exemplos curl)

### Criar/atualizar perfil Odoo
```bash
curl -X POST http://localhost:4010/api/vault/odoo/profiles   -H "Content-Type: application/json"   -d '{"orgId":"divitek","name":"Produção","odooUrl":"https://odoo.exemplo.pt","db":"odoo","username":"admin","apiKey":"XXXX"}'
```

### Listar perfis (sem apiKey)
```bash
curl "http://localhost:4010/api/vault/odoo/profiles?orgId=divitek"
```

### Gerar handoff token
```bash
curl -X POST http://localhost:4010/api/vault/handoff   -H "Content-Type: application/json"   -d '{"orgId":"divitek","profileId":"<uuid>"}'
```

### Trocar handoff por sessão
```bash
curl -X POST http://localhost:4010/api/vault/handoff/exchange   -H "Content-Type: application/json"   -d '{"handoffToken":"<token>"}'
```

O frontend do Enricher faz esta troca automaticamente quando abre com `?handoff=...`.
