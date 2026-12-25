# Everything in one container, for hosts that offer a single small server.

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/sync/package.json apps/sync/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY packages/board-model/package.json packages/board-model/
COPY packages/contracts/package.json packages/contracts/
COPY packages/db/package.json packages/db/
COPY packages/server-kit/package.json packages/server-kit/
RUN PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:24-alpine
RUN apk add --no-cache bash caddy redis
WORKDIR /app
COPY --from=build /app/node_modules/@node-rs node_modules/@node-rs
COPY --from=build /app/dist/server server
COPY --from=build /app/packages/db/migrations migrations
COPY --from=build /app/apps/web/dist web
COPY infra/Caddyfile infra/start.sh ./
ENV NODE_ENV=production PORT=10000 XDG_DATA_HOME=/tmp XDG_CONFIG_HOME=/tmp
USER node
EXPOSE 10000
CMD ["bash", "start.sh"]
