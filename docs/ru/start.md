# Покажите имя участника

[Содержание](../../README.ru.md) · [English](../en/start.md)

Meet открывает страницу плагина внутри iframe. SDK запрашивает у родительского окна данные текущего звонка и пользователя. Для этого примера нужен проект с TypeScript и сборщиком, например Vite

## Установите пакет

Добавьте в `.npmrc` проекта две строки. Задайте `NODE_AUTH_TOKEN` в окружении. Используйте токен GitHub с правом `read:packages` и доступом к пакету. Оставьте ссылку на переменную в файле

```ini
@dwspurpleteam:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

Эта команда ставит сборку из `dev` под коротким именем для импорта

```sh
npm install --save-exact '@dwspurpleteam/plugin-frontend-sdk@npm:@dwspurpleteam/plugin-frontend-sdk-dev-0.1.0@0.1.0-build.19.1'
```

## Выведите данные на странице

Добавьте в HTML элемент `<p id="welcome"></p>`. В точке входа приложения после создания элемента вызовите SDK

```ts
import { init, PluginSdkError } from '@dwspurpleteam/plugin-frontend-sdk';

async function showWelcome(output: HTMLElement) {
  const sdk = init();
  try {
    const { call, user } = await sdk.getLaunchParams();
    output.textContent = user.displayName + ' · ' + call.name;
  } catch (error) {
    output.textContent = error instanceof PluginSdkError
      ? error.hostCode ?? error.code
      : 'Unexpected error';
  } finally {
    sdk.destroy();
  }
}

const output = document.getElementById('welcome');
if (output) void showWelcome(output);
```

Соберите приложение и разместите его по HTTPS. Укажите адрес страницы в `frontend.url-web`. Проверьте пути к скриптам и стилям, если приложение лежит в подпапке. При прямом открытии страницы ожидайте `INVALID_OPTIONS`. Для проверки запустите плагин в Meet

В Meet iframe разрешает скрипты и скачивание файлов. У него нет права `allow-same-origin`. Учитывайте это при работе с хранилищем браузера и CORS. Не передавайте в браузер `activationSecret`. Проверяйте права на своем сервере независимо от данных SDK

---

**Быстрый старт** · [Регистрация](register.md) · [Справочник](reference.md)
