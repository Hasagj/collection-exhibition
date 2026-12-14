# Этап сборки frontend. Node.js и npm нужны только для компиляции TypeScript и Vite.
FROM node:22-alpine AS build

WORKDIR /app

# Копируем lock-файл отдельно, чтобы Docker мог повторно использовать слой
# с npm-зависимостями, если изменились только исходники интерфейса.
COPY package.json package-lock.json ./
RUN npm ci

COPY . ./
RUN npm run build

# На втором этапе нужен только веб-сервер для готовых статических файлов.
FROM nginx:alpine AS runtime

# Собранный Vite-каталог будет раздаваться Nginx.
COPY --from=build /app/dist /usr/share/nginx/html

# Эта конфигурация также проксирует API-запросы в backend внутри Compose-сети.
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

