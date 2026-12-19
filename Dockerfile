# MeadowBee MCP — Streamable HTTP container for Google Cloud Run (public-only mode)
# Used by both `gcloud run deploy --source .` and cloudbuild.yaml.

# ---- build stage: compile TypeScript with dev deps ----
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---- runtime stage: prod deps + compiled output + icon asset ----
FROM node:22-slim
ENV NODE_ENV=production \
    MCP_TRANSPORT=http \
    MCP_PUBLIC_ONLY=true \
    HOST=0.0.0.0 \
    PORT=8080
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund --ignore-scripts && npm cache clean --force
COPY --from=build /app/dist ./dist
# httpServer.ts resolves the connector icon at dist/../assets/icon-512.png
COPY assets ./assets
USER node
EXPOSE 8080
# Explicit --http: `npm start` passes --stdio, which overrides MCP_TRANSPORT and never binds $PORT.
CMD ["node", "dist/cli.js", "--http", "--public-only"]
