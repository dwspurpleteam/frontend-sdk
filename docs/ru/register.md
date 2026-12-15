# Подключить плагин к звонку

[Содержание](../../README.ru.md) · [English](../en/register.md)

Плагин Join Log показывает имя пользователя и получает события входа. Для него нужны страница в браузере и сервер. Реестр хранит адреса и права плагина. Код разместите на своем сервере до публикации

## 1. Подготовьте три адреса

* `frontend.url-web` открывается внутри iframe в Meet. Разрешите встраивание с `https://calls.vareonix.cc` в политике `frame-ancestors`
* На запрос GET к `backend.health-url` верните HTTP 200 без перенаправления
* На `backend.control-url` принимайте POST от Plugin Manager при запуске и остановке. Подтвердите обработку ответом 2xx

## 2. Создайте карточку и опубликуйте версию

Откройте [реестр](https://calls.vareonix.cc/plugins) и нажмите «Создать плагин». Придумайте уникальный ID вместо `join-log`. Укажите название `Join Log` и описание `Shows who joined`. Сохраните карточку. Для существующего плагина выберите «Добавить версию»

Вставьте манифест в редактор JSON. Замените ID и все три адреса. Сверьте название и описание с карточкой. Выберите формат 1.1 и нажмите «Опубликовать версию»

```json
{
  "manifest-version": "1.1",
  "plugin-id": "join-log",
  "plugin-version": "1.0.0",
  "name": "Join Log",
  "description": "Shows who joined",
  "frontend": { "url-web": "https://plugins.example.com/join/" },
  "backend": {
    "health-url": "https://plugins.example.com/health",
    "control-url": "https://plugins.example.com/control",
    "events": { "available-event-types": ["participant.joined"] }
  }
}
```

Сравните свой файл с [манифестом attendance](https://github.com/dwspurpleteam/plugins/blob/main/plugin-attendance/manifests/plugin-attendance-1.0.2-manifest-1.1.json)

Используйте публичные адреса HTTPS. Реестр отклоняет localhost и частные IP для сервера. Опубликованную версию изменить нельзя. Для исправления увеличьте `plugin-version`, например до `1.0.1`. Поле `manifest-version` задает формат документа

Для автоматизации используйте [API реестра](https://github.com/dwspurpleteam/plugin-registry#http-api). На `https://calls.vareonix.cc` отправьте `POST /v1/plugins` с полями `id`, `name`, `description`, затем `POST /v1/plugins/{id}/versions` с полным манифестом. Оба запроса принимают JSON

## 3. Проверьте в Meet

1. Войдите в [Meet](https://calls.vareonix.cc/meet/) как модератор. Откройте панель плагинов, выберите Join Log и нужную версию. Проверьте права и подключите плагин
2. Дождитесь `ACTIVE`. Откройте окно плагина и проверьте свое имя. Пригласите второго участника. Сервер должен получить `participant.joined`
3. Отключите плагин в панели. Проверьте, что сервер получил `deactivate` и закрыл подписку. Закрытие окна само по себе не подтверждает остановку

Если версии нет в списке, проверьте `GET /v1/plugins/{id}/versions/{version}/manifest`. Если запуск завис, проверьте ответы health и control. Если окно пустое, проверьте адрес страницы и запреты на встраивание в консоли браузера

---

[Быстрый старт](start.md) · **Регистрация** · [Справочник](reference.md)
