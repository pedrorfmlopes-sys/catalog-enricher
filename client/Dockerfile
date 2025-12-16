FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
COPY shared/package.json shared/package-lock.json* ./shared/
COPY client/package.json client/package-lock.json* ./client/
RUN npm install
COPY shared ./shared
COPY client ./client
RUN npm -w shared run build
EXPOSE 5173
CMD ["npm","-w","client","run","dev","--","--host","0.0.0.0","--port","5173"]
