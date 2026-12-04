# Interests — фронтенд

## Разработка

Нужны Yarn 1 и Node.js 22.22+ в ветке 22.x или Node.js 24+.

```sh
yarn install
yarn dev
```

Vite запускается на [localhost:9991](http://localhost:9991/). Команда `yarn watch` тоже запускает dev-сервер.

Файл `.env` в `frontend-new` поддерживает две переменные, доступные в браузере.

- `APP_BACKEND_URL` — адрес Django API. Если переменная пустая, запросы идут на текущий origin.
- `REACT_APP_GOOGLE_CLIENT_ID` — публичный OAuth Client ID для входа через Google.

Статический анализ запускается командой `yarn lint`.

## Сборка и выкладка

`yarn build` записывает HTML и ассеты в `public/frontend/`. В production ассеты доступны по пути `/frontend/`. Скрипт [выкладки фронтенда](../scripts/build-frontend.sh) собирает приложение в Docker с Node.js 24 и копирует `public/` в `frontend-dist/`, включая `robots.txt` и `favicon.ico` в корне. Для прямого открытия страниц production-сервер должен отдавать `/frontend/index.html` по маршрутам приложения.

Запуск `./build-frontend.sh` из корня репозитория вызывает тот же скрипт сборки.
