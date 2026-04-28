# Full-stack verification notes

## Browser verification

- Финальный hero-блок отображается в тёмной премиальной стилистике и обращается напрямую к франчайзи.
- В навигации доступны разделы: «Что вы получаете», «Ваши 5 папок», «Загрузка файлов», «Как работать с пакетом».
- Панель загрузки документов видна в браузере и активна для администратора.
- После исправления server/db.ts реальная загрузка тестового ZIP-файла прошла успешно: счётчик документов увеличился с 0 до 1.
- Загруженный тестовый документ появился в списке документов раздела на странице preview.
- Для каждого из 5 разделов присутствует быстрый переход к загрузке в конкретную папку.

## Test artifact used

- Uploaded file: `/home/ubuntu/tmp-franchise-demo.zip`
- Preview URL used during verification: `https://3000-i7qi9fxpqrp1dp8mqcfga-ae89986e.us2.manus.computer`

## Automated verification

- `pnpm check` — passed
- `pnpm test` — passed
