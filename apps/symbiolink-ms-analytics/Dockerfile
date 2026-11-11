# syntax=docker/dockerfile:1
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json tsconfig*.json nest-cli.json ./
RUN npm install
COPY src ./src
RUN npm run build

FROM node:22-alpine AS runtime
RUN addgroup -S -g 10001 app && adduser -S -u 10001 -G app -H -s /sbin/nologin app
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY --from=build --chown=app:app /app/dist ./dist
USER app
EXPOSE 3002
ENV PORT=3002
CMD ["node", "dist/main.js"]
