FROM node:20-alpine
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY src ./src
COPY server ./server
COPY tsconfig.json ./

ENV PORT=8787
EXPOSE 8787

CMD ["npx", "tsx", "server/index.ts"]
