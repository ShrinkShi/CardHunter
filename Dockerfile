# CardHunter — 生产镜像（Node 24）
# 构建：docker build -t cardhunter .
# 运行：docker run --rm -p 3000:3000 -e NEXT_PUBLIC_SITE_URL=https://your.domain cardhunter
# 说明：商品页 / 卡网页 / 首页是构建期生成的静态页面，价格历史与数据在 `npm run build` 时读取；
#       重新采集数据后需要重新构建镜像（或重新 npm run build）。
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:24-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/data ./data
EXPOSE 3000
CMD ["npm", "run", "start"]
