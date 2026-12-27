# fiapx-web

Front-end do **FIAP X — Sistema de Processamento de Vídeos**: upload de vídeos, acompanhamento de
status e download do zip de frames. **Vite + React + TypeScript**, servida por nginx em produção.

Os serviços vivem em [`fiapx-services`](https://github.com/CleytonOngaratto/fiapx-services) e as
dependências de runtime em [`fiapx-infra`](https://github.com/CleytonOngaratto/fiapx-infra).

## Rodar

```bash
# 1. dependências de runtime
cd ../fiapx-infra/dev && docker compose up -d

# 2. a API, noutro terminal
cd ../../fiapx-services && java -jar video-api/target/quarkus-app/quarkus-run.jar

# 3. a SPA — o .env e OBRIGATORIO no dev, veja Configuracao abaixo
cd ../fiapx-web && cp .env.example .env && npm install && npm run dev
```

Abra <http://localhost:5173>.

| Script | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento na 5173 |
| `npm run build` | `tsc --noEmit` e depois o bundle em `dist/` |
| `npm test` | Vitest |
| `npm run test:coverage` | Vitest com o portão de cobertura: **linhas 80 · funções 80 · statements 80 · ramos 75** |

### Configuração

O valor é lido **no build** — a SPA é estática, não existe variável de runtime:

| Variável | Padrão | Valor no `.env.example` |
|---|---|---|
| `VITE_API_BASE_URL` | **`/api`** (relativo) | `http://localhost:8080` |

⚠️ **O padrão é relativo de propósito, e por isso `npm run dev` NÃO funciona sem `.env`.** No cluster
a SPA e a API são **mesma origem** — o nginx repassa `/api` para o Service do `video-api` —, então um
host absoluto cravado no bundle prenderia a imagem a uma máquina só. Mas no desenvolvimento local são
duas origens (SPA em 5173, API em 8080) e **o Vite não tem proxy** (`vite.config.ts` traz só
`server: { port: 5173 }`), então `/api` bateria no fallback da própria SPA. É por isso que o passo 3
copia o `.env.example`, e é esse par de origens que faz o CORS do Quarkus ser necessário no dev e
desnecessário no cluster.

⚠️ **Corrige o que esta tabela dizia até 2026-12-27**, quando a coluna *Padrão* trazia
`http://localhost:8080`: aquele é o valor do `.env.example`, não o padrão. O padrão está em
`src/main.tsx` (`import.meta.env.VITE_API_BASE_URL ?? '/api'`) e no `Dockerfile`
(`ARG VITE_API_BASE_URL=/api`). A versão anterior também não mandava criar o `.env`, então seguir o
*Rodar* ao pé da letra num clone novo deixava toda chamada à API cair no fallback da SPA.

Não há mais variável de usuário. A identidade vem do `sub` de um JWT RS256 que a própria SPA
obtém em `POST /auth/login` e guarda em `sessionStorage`; cada requisição à API leva
`Authorization: Bearer`. O único pedido sem esse cabeçalho é o `PUT` na URL assinada: header a
mais ali quebra a assinatura.

### Versões travadas, e por quê

O Node desta máquina é **20.17.0**. `vite@7+` exige `^20.19.0`, e `vitest@5` exige `^22.12.0`: nenhum
dos dois instala aqui. `jsdom@27+` instala mas **quebra em execução** — ele usa `require()` num módulo
ESM (`@exodus/bytes`), que só funciona a partir do Node 22. O que fecha é **vite 6.4.6 · vitest 4.1.12 ·
jsdom 26.1.0**. A CI roda em Node 22, então subir estes pisos é possível — mas só junto com o Node
local, senão o desenvolvimento para.

## `spike-presigned/` — por que uma página, e não `curl`

Esta página **não** é a SPA e não entra no bundle: ela é o instrumento de spike que isola o upload
assinado em quatro passos visíveis, e segue sendo o que prova o PUT contra **S3 real**.

O upload é um `PUT` em URL assinada feito **pelo navegador, direto no object storage**. Três coisas só
acontecem num navegador de verdade, e nenhuma delas o `curl` exercita:

1. o **preflight `OPTIONS`** com o `Origin` real, que o navegador manda sozinho;
2. o **host da URL assinada como o navegador o resolve** — a API assina com o endpoint que *ela*
   conhece, e o navegador pode não alcançá-lo;
3. o **`XMLHttpRequest.upload.onprogress`**, que é a barra de progresso.

Por isso a página é servida **noutra origem** (`:8090`) e não pela API (`:8080`).

```bash
cd spike-presigned && node serve.mjs
```

Abra <http://localhost:8090>. Se a API estiver noutra porta, use
`http://localhost:8090/?api=http://localhost:8081`.

A página mostra cada passo com status e detalhe: pedir a URL assinada (CORS da API), o `PUT` direto no
storage (CORS do bucket, com a barra de progresso), o **ETag lido pelo navegador** e o `POST /complete`.
Quando algo falha, ela diz **qual** das duas superfícies de CORS recusou — que é a informação que o
console do navegador esconde atrás de um "Failed to fetch".
