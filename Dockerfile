# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json vite.config.ts index.html ./
COPY src/ src/
ARG VITE_API_BASE_URL=http://localhost:8080
ARG VITE_OWNER_ID=rm368677
# A SPA e estatica: o Vite grava estes valores DENTRO do bundle no build. Nao existe
# variavel de ambiente de runtime para mudar o endereco da API depois.
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_OWNER_ID=$VITE_OWNER_ID
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist/ /usr/share/nginx/html/
EXPOSE 8080
