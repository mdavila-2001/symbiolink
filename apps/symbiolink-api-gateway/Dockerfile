# syntax=docker/dockerfile:1
# symbiolink-api-gateway (NestJS, ESM). Three stages keep the runtime image free of
# the TypeScript toolchain and of every devDependency (vitest, oxlint, @nestjs/cli...).

FROM node:24-alpine AS base
# This project pins no `packageManager` and no `.yarnrc.yml`, so both are set here:
# Yarn 4 would otherwise default to Plug'n'Play, which the code has never been run with.
ENV YARN_NODE_LINKER=node-modules \
    YARN_ENABLE_TELEMETRY=0 \
    CI=1
RUN corepack enable && corepack prepare yarn@4.18.1 --activate
WORKDIR /app

FROM base AS build
COPY package.json yarn.lock ./
RUN yarn install --immutable
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN yarn build

FROM base AS prod-deps
COPY package.json yarn.lock ./
RUN yarn workspaces focus --production

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
USER node
EXPOSE 3000
CMD ["node", "dist/main"]
