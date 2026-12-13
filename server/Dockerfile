# Built from the repository root (see docker-compose.yml), where the lockfile is.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY server/package.json server/
RUN npm ci -w server --no-audit --no-fund
COPY server server
RUN npm run build -w server

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
RUN npm ci -w server --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/server/dist server/dist
COPY server/docker-start.js server/
# Holds the signing secret, if one has to be made up.
RUN mkdir /data && chown node /data
USER node
WORKDIR /app/server
EXPOSE 4000
CMD ["node", "docker-start.js"]
