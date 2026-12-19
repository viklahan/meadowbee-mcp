FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV MCP_TRANSPORT=http
ENV MCP_PUBLIC_ONLY=true
ENV MCP_RATE_LIMIT_MAX=60
ENV PORT=8080
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
COPY assets ./assets
COPY LICENSE PRIVACY.md server.json ./
USER node
EXPOSE 8080
CMD ["node", "dist/cli.js", "--http"]
