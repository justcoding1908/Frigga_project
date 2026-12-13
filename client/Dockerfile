# Built from the repository root (see docker-compose.yml), where the lockfile is.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY client/package.json client/
RUN npm ci -w client --no-audit --no-fund
COPY client client
# Vite writes these into the files it builds. /api is passed to the server by nginx.
ARG VITE_API_URL=/api
ARG VITE_DEMO_LOGIN=false
ENV VITE_API_URL=$VITE_API_URL VITE_DEMO_LOGIN=$VITE_DEMO_LOGIN
RUN npm run build -w client

FROM nginx:stable-alpine
COPY client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/client/dist /usr/share/nginx/html
