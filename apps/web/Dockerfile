# Versión y digest fijos para builds reproducibles; Dependabot propone las actualizaciones menores.
FROM node:24.23.0-alpine@sha256:c20202e30389495313c0525dea9595a486ff2b09dda6bdf40bf95706e2498a54
WORKDIR /app
COPY --chown=node:node apps/web/server.mjs apps/web/package.json ./
COPY --chown=node:node apps/web/public/ ./public/
USER node
CMD ["node","server.mjs"]
