# syntax=docker/dockerfile:1
# symbiolink-ms-analytics (NestJS, ESM). Three stages keep the runtime image free of the TypeScript toolchain
# and of every devDependency (vitest, oxlint, @nestjs/cli...). Credentials arrive through the environment at run time.

FROM node:24-alpine AS base
ENV YARN_ENABLE_TELEMETRY=0 \
    CI=1
RUN corepack enable && corepack prepare yarn@4.18.1 --activate
WORKDIR /app

FROM base AS build
COPY package.json yarn.lock .yarnrc.yml ./
RUN yarn install --immutable
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN yarn build

FROM base AS prod-deps
COPY package.json yarn.lock .yarnrc.yml ./
RUN yarn workspaces focus --production

FROM node:24-alpine AS runtime
ENV NODE_ENV=production \
    PORT=3002
WORKDIR /app
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
USER node
EXPOSE 3002
CMD ["node", "dist/main"]
