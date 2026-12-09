# KidsCare

App web (PWA) de gestão de cuidado infantil, dividido em **dois apps independentes** que se sincronizam entre abas abertas no mesmo navegador:

- **👶 App do Cuidador(a)** (`index.html`) — para cuidadores(as) independentes, sem vínculo com escola: registro de entrada e saída das crianças (manual e QR via câmera), cadastro de crianças e responsáveis, cobrança (faturas, multas e recibos imprimíveis), chat, diário de bordo e configurações.
- **👶 App dos Pais** (`responsavel.html`) — status dos filhos em tempo real, QR de chegada/retirada para apresentar ao cuidador, diário com histórico, chat com o cuidador(a), faturas com pagamento simulado e recibos.

## Contas de demonstração

Senha inicial de todas: `123456` (pode ser alterada dentro de cada app).

| App | E-mail | Papel |
|---|---|---|
| Cuidador(a) | `cuidador@kidscare.com` | Cuidador(a) |
| Cuidador(a) | `cuidador2@kidscare.com` | Cuidador(a) |
| Pais | `responsavel@email.com` | Responsável (2 filhos) |
| Pais | `joao@email.com` | Responsável (1 filho) |

> Os dados ficam na chave `kidscare_db_v3` do `localStorage` — versões antigas do banco são ignoradas automaticamente.

## Como rodar

É um site 100% estático — não há build nem backend.

```bash
# qualquer servidor estático serve, por exemplo:
python3 -m http.server 8080
# App do Cuidador: http://localhost:8080
# App dos Pais:    http://localhost:8080/responsavel.html
```

Ou publique direto no GitHub Pages. O app é instalável (PWA) e funciona offline após a primeira visita, via service worker.

> Hash de senha e câmera exigem contexto seguro: `localhost` ou HTTPS funcionam; em HTTP puro o app recorre a um hash de fallback e à digitação manual do código do QR.

## Como funciona o QR

1. O responsável abre **📷 Meu QR** no app dos pais — o código é gerado no navegador e vale por 12 horas.
2. O cuidador abre **📷 Escanear QR** no app dele(a) — a câmera lê o código (jsQR) e registra a entrada/saída; também é possível digitar o código manualmente.

## Estrutura

```
index.html          App do Cuidador(a)
responsavel.html    App dos Pais
manifest.json       Manifest PWA
sw.js               Service worker (cache offline)
css/style.css       Estilos compartilhados
js/db.js            Camada de dados compartilhada: persistência (localStorage), autenticação
                    com hash SHA-256 + salt, regras de cobrança, QR, faturamento, notificações
js/portal.js        Interface do app do cuidador(a)
js/guardiao.js      Interface do app dos pais
vendor/jsQR.js      Leitura de QR via câmera (MIT)
vendor/qrcode.js    Geração de QR (MIT)
icons/              Ícones do PWA
```

## Limitações atuais

- Os dados ficam no `localStorage` do navegador: não há sincronização entre dispositivos diferentes nem backups (a troca de mensagens e o status se sincronizam apenas entre abas do mesmo navegador, em tempo real).
- O "pagamento" da fatura é um registro local; não há integração com gateway de pagamento.
- Para produção multiusuário, o próximo passo natural é trocar a camada `js/db.js` por um backend (ex.: Supabase/Firebase) mantendo as interfaces atuais.
