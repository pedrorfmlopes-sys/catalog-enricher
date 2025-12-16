# Playwright base image includes required deps
FROM mcr.microsoft.com/playwright:v1.49.1-jammy

WORKDIR /app
COPY package.json package-lock.json* ./
COPY shared/package.json shared/package-lock.json* ./shared/
COPY server/package.json server/package-lock.json* ./server/
COPY client/package.json client/package-lock.json* ./client/

RUN npm install

COPY shared ./shared
COPY server ./server

RUN npm -w shared run build
RUN npm -w server run build

EXPOSE 4010
CMD ["npm","-w","server","run","start"]
