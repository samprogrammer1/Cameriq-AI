FROM node:20-alpine

RUN apk add --no-cache openssl

WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY apps/api/package.json apps/api/

RUN npm ci --workspace=@cameriq/shared-types --workspace=@cameriq/api --include-workspace-root

COPY packages/shared-types packages/shared-types
COPY apps/api apps/api

RUN npm run build --workspace=@cameriq/shared-types \
  && npx prisma generate --schema=apps/api/prisma/schema.prisma \
  && npm run build --workspace=@cameriq/api

ENV NODE_ENV=production
ENV API_PORT=4000

EXPOSE 4000

CMD ["sh", "-c", "npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma && node apps/api/dist/src/main.js"]
