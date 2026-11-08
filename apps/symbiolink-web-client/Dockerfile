# syntax=docker/dockerfile:1
# symbiolink-web-client (Angular SSR). The runtime image carries only the build output:
# no sources, no node_modules, no toolchain. `/dev/ui` is not part of the production build.

FROM node:24-alpine AS build
ENV YARN_ENABLE_TELEMETRY=0 \
    NG_CLI_ANALYTICS=false \
    CI=1
# The Yarn version comes from the `packageManager` field of package.json.
RUN corepack enable
WORKDIR /app
COPY package.json yarn.lock .yarnrc.yml ./
RUN yarn install --immutable
COPY angular.json tsconfig.json tsconfig.app.json ./
COPY public ./public
COPY src ./src
RUN yarn build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production \
    PORT=4000
WORKDIR /app
COPY --from=build --chown=node:node /app/dist/symbiolink-web-client ./dist/symbiolink-web-client
USER node
EXPOSE 4000
# NG_ALLOWED_HOSTS (comma separated) is required: angular.json ships `allowedHosts: []`,
# so the SSR server answers 400 to every request until the public host names are listed.
# API_GATEWAY_URL (default http://localhost:3000) is where the SSR server forwards `/api/*`: the browser only talks to
# its own origin, so no CORS is involved. In compose it is http://api-gateway:3000.
CMD ["node", "dist/symbiolink-web-client/server/server.mjs"]
