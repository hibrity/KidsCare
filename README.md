# KidsCare

App web (PWA) de gestão de creche em tempo real, com dois portais que se sincronizam entre abas abertas no mesmo navegador:

- **Portal do Cuidador / Instituição** (`index.html`) — dashboard, frequência (manual e QR via câmera), cadastro de crianças, responsáveis e educadores, financeiro (faturas, multas e recibos imprimíveis), chat, diário de bordo e configurações de cobrança.
- **Portal do Responsável** (`responsavel.html`) — status dos filhos em tempo real, QR de chegada/retirada para apresentar na portaria, diário do dia com histórico, chat com a escola, faturas com pagamento simulado e recibos.

## Contas de demonstração

Senha inicial de todas: `123456` (pode ser alterada dentro de cada portal).

| Portal | E-mail | Papel |
|---|---|---|
| Cuidador | `admin@escola.com` | Instituição (admin) |
| Cuidador | `educador@escola.com` | Educador |
| Responsável | `responsavel@email.com` | Responsável (2 filhos) |
| Responsável | `joao@email.com` | Responsável (1 filho) |

## Como rodar

É um site 100% estático — não há build nem backend.

```bash
# qualquer servidor estático serve, por exemplo:
python3 -m http.server 8080
# abra http://localhost:8080
```

Ou publique direto no GitHub Pages. O app é instalável (PWA) e funciona offline após a primeira visita, via service worker.

> Hash de senha e câmera exigem contexto seguro: `localhost` ou HTTPS funcionam; em HTTP puro o app recorre a um hash de fallback e à digitação manual do código do QR.

## Como funciona o QR

1. O responsável abre **📷 Meu QR** no portal dele — o código é gerado no navegador e vale por 12 horas.
2. O cuidador abre **📷 Escanear QR** no portal da instituição — a câmera lê o código (jsQR) e registra a entrada/saída; também é possível digitar o código manualmente.

## Estrutura

```
index.html          Portal do cuidador/instituição
responsavel.html    Portal do responsável
manifest.json       Manifest PWA
sw.js               Service worker (cache offline)
css/style.css       Estilos compartilhados
js/db.js            Camada de dados compartilhada: persistência (localStorage), autenticação
                    com hash SHA-256 + salt, regras de cobrança, QR, faturamento, notificações
js/portal.js        Interface do portal do cuidador
js/guardiao.js      Interface do portal do responsável
vendor/jsQR.js      Leitura de QR via câmera (MIT)
vendor/qrcode.js    Geração de QR (MIT)
icons/              Ícones do PWA
```

## Limitações atuais

- Os dados ficam no `localStorage` do navegador: não há sincronização entre dispositivos diferentes nem backups (a troca de mensagens e o status se sincronizam apenas entre abas do mesmo navegador, em tempo real).
- O "pagamento" da fatura é um registro local; não há integração com gateway de pagamento.
- Para produção multiusuário, o próximo passo natural é trocar a camada `js/db.js` por um backend (ex.: Supabase/Firebase) mantendo as interfaces atuais.
