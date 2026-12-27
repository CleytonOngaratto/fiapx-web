# fiapx-web

Front-end do **FIAP X — Sistema de Processamento de Vídeos**: upload de vídeos, acompanhamento de
status e download do zip de frames. **Vite + React + TypeScript**, servida por nginx em produção.

Os serviços vivem em [`fiapx-services`](https://github.com/CleytonOngaratto/fiapx-services) e as
dependências de runtime em [`fiapx-infra`](https://github.com/CleytonOngaratto/fiapx-infra).

## Rodar

```bash
# 1. dependências de runtime
cd ../fiapx-infra/dev && docker compose up -d

# 2. o par RSA do JWT, que a API lê de ./secrets e NENHUM script cria ali
cd ../../fiapx-services && mkdir -p secrets
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out secrets/privateKey.pem
openssl rsa -pubout -in secrets/privateKey.pem -out secrets/publicKey.pem

# 3. a API, noutro terminal, aberto na pasta que contém os três repos
#    (o jar precisa existir, e o java do PATH pode ser antigo demais; NÃO exporte
#     MSYS_NO_PATHCONV aqui: com ele o ./mvnw morre em ClassWorlds Launcher)
cd fiapx-services
export JAVA_HOME=/c/DESENVOLVIMENTO/Java/jdk-25
./mvnw -pl video-api -am package -DskipTests
"$JAVA_HOME/bin/java" -jar video-api/target/quarkus-app/quarkus-run.jar

# 4. a SPA — o .env é obrigatório no dev, veja Configuração abaixo
cd ../fiapx-web && cp .env.example .env && npm install && npm run dev
```

⚠️ **O passo 2 não estava aqui até 2026-12-27, e sem ele a API não sobe.**
`video-api/src/main/resources/application.properties` resolve
`file:./secrets/publicKey.pem` e `file:./secrets/privateKey.pem` **relativos ao diretório de
trabalho**; `fiapx-services/secrets/` não existe num clone novo e é *gitignored*. O
`create-jwt-keys-secret.sh` do `fiapx-infra` **não serve aqui**: ele escreve em `.secrets/` na pasta
que contém os repositórios, para montar o `Secret` do Kubernetes, não para o dev local. O perfil
`%test` usa um par versionado do *classpath*, e é por isso que a suíte passa com o diretório ausente —
só o `run` sofre.

Abra <http://localhost:5173>.

| Script | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento na 5173 |
| `npm run build` | `tsc --noEmit` e depois o bundle em `dist/` |
| `npm test` | Vitest |
| `npm run test:coverage` | Vitest com o portão de cobertura: **linhas 80 · funções 80 · statements 80 · ramos 75** |

### Os três campos declarados e ainda não exibidos

O `GET /videos` devolve **14 campos** e a SPA declarava **11**. Os três que faltavam entraram em
`src/api/types.ts` em 2026-12-27 — `zipExpiresAt`, `framesDone` e `framesTotal` —, mas **nenhum
componente os exibe ainda**, e isto está escrito aqui porque não estava escrito em lugar nenhum:

| Campo | Por que não aparece | O que falta |
|---|---|---|
| `framesDone` · `framesTotal` | chegam **nulos**, de propósito e com teste que o declara — o progresso por Redis tem manifesto escrito (`fiapx-infra/k8s/redis.yaml`) e **nenhum produtor nem consumidor** | o produtor no worker, o consumidor na API, e então uma barra no `VideoList` |
| `zipExpiresAt` | o valor é real **só contra S3 de verdade**; sob o S3Mock dos testes e do dev ele é `null`, porque o mock aceita a regra de ciclo de vida e **não a aplica** | decidir se a demo mostra uma data que o ambiente local não produz |

A barra que existe hoje é outra: a de **bytes do upload**, renderizada em `UploadPanel.tsx` e
alimentada pelo `XMLHttpRequest` de `src/api/client.ts`, via `upload.onprogress`. Ela não tem
relação com Redis nem com quadros.

### Configuração

O valor é lido **no build** — a SPA é estática, não existe variável de runtime:

| Variável | Padrão | Valor no `.env.example` |
|---|---|---|
| `VITE_API_BASE_URL` | **`/api`** (relativo) | `http://localhost:8080` |

⚠️ **O padrão é relativo de propósito, e por isso `npm run dev` NÃO funciona sem `.env`.** No cluster
a SPA e a API são **mesma origem** — o nginx repassa `/api` para o Service do `video-api` —, então um
host absoluto cravado no bundle prenderia a imagem a uma máquina só. Mas no desenvolvimento local são
duas origens (SPA em 5173, API em 8080) e **o Vite não tem proxy** — `vite.config.ts` declara
`plugins`, `server`, `preview` e `test`, e **nenhuma chave `proxy`** —, então `/api` bateria no
fallback da própria SPA. É por isso que o passo 3 copia o `.env.example`, e é esse par de origens
que faz o CORS do Quarkus ser necessário no dev e desnecessário no cluster.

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
