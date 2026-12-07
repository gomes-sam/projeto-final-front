# HemoLife Front-end

Interface para a rede HemoLife, feita com React, TypeScript e Vite.

## Executar

Requer Node.js 20 ou superior.

```powershell
npm install
npm run dev
```

O Vite disponibiliza o front em `http://localhost:5173`.

Para validar a versão de produção:

```powershell
npm run build
npm run preview
```

## Funcionalidades

- Painel com indicadores, gráfico de impacto e próximos agendamentos.
- Cadastro e busca de doadores, organizações, unidades e inscrições.
- Criação, filtro e cancelamento de agendamentos, incluindo validação de horário duplicado.
- Relatórios com exportação em CSV.
- Conexão autenticada com a API em `http://localhost:5000` para carregar e gravar dados no PostgreSQL.
- Layout responsivo para desktop e dispositivos móveis.

## Conexão com o backend

1. No backend HemoLife, defina as variáveis do primeiro administrador antes de iniciar:
   `HEMOLIFE_ADMIN_EMAIL`, `HEMOLIFE_ADMIN_SENHA` e, se quiser, `HEMOLIFE_ADMIN_NOME`.
   Na primeira execução o backend cria essa conta com perfil ADMIN; nas seguintes, apenas confirma que ela existe.
2. Inicie o backend (porta 5000) com o PostgreSQL ligado.
3. Inicie o front com `npm install` (só na primeira vez) e `npm run dev`.
4. Abra **Configurações**, mantenha `http://localhost:5000`, informe o e-mail e a senha do administrador e selecione **Conectar ao banco**.

Com a sessão conectada, listas, cadastros de doadores, ONGs, unidades, inscrições e agendamentos usam a API
e ficam gravados no PostgreSQL. A senha fica só na memória da aba: recarregar a página ou selecionar
**Desconectar** volta aos dados de demonstração locais, e os dados do banco reaparecem ao conectar de novo.

Rotas usadas: `GET /api/auth/me`, `GET|POST /api/usuarios`, `GET|POST /api/ongs`, `GET|POST /api/unidades`,
`GET|POST /api/inscricoes`, `GET|POST /api/exames` e `DELETE /api/exames/{id}`. Inscrições e agendamentos
passam pela `DoacaoFacade` do backend, que valida o doador, registra o comando e notifica os observadores.

O perfil ADMIN é necessário para o painel. Um doador só pode ser inscrito ou agendado se tiver tipo sanguíneo,
e só pode agendar exame em uma ONG na qual já está inscrito. Para uso fora da máquina local, publique a API atrás de HTTPS.
