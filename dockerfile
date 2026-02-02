# ========== DEPENDENCIES ==========
FROM node:20.19-alpine3.20 as deps

WORKDIR /usr/src/app

COPY package.json ./
COPY package-lock.json ./

RUN npm install
# ========== BUILDER ==========
FROM node:20.19-alpine3.20 as builder

WORKDIR /usr/src/app

COPY --from=deps /usr/src/app/node_modules ./node_modules
COPY --from=deps /usr/src/app/package*.json ./
COPY . .

RUN npx prisma generate

RUN npm run build

RUN npm ci -f --only-production && npm cache clean --force

RUN npx prisma generate
# ========== PROD IMAGE ==========
FROM node:20.19-alpine3.20 as prod

WORKDIR /usr/src/app

COPY --from=builder /usr/src/app/node_modules ./node_modules
COPY --from=builder /usr/src/app/package*.json ./
COPY --from=builder /usr/src/app/prisma ./prisma
COPY --from=builder /usr/src/app/prisma.config.ts ./
COPY --from=builder /usr/src/app/dist ./dist

ENV NODE_ENV=production

USER node

CMD ["npm", "run", "start:prod"]