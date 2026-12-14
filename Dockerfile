# Base
FROM node:24-bookworm-slim AS base

WORKDIR /app

COPY package.json ./
RUN npm install -g "$(node -p 'require("./package.json").packageManager')"

ENV NEXT_TELEMETRY_DISABLED=1


# Dependencies install
FROM base AS deps

COPY pnpm-lock.yaml pnpm-workspace.yaml ./

RUN pnpm install --frozen-lockfile


# Dev
FROM deps AS development

COPY . .

EXPOSE 3000

CMD ["pnpm", "dev", "--hostname", "0.0.0.0"]


# Build
FROM deps AS builder

COPY . .

RUN pnpm build


# Production
FROM node:24-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static

USER node

EXPOSE 3000

CMD ["node", "server.js"]
