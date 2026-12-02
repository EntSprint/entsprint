# Локальные проверки GradeUp

Эти тесты не используют рабочий проект Firebase. Все операции идут в `demo-gradeup-security` на loopback. В `config.js` защищённый режим выключен до готовности серверной инфраструктуры и проверенной миграции. Публикация разрешена владельцем при выполнении этих условий; платные услуги и риск списаний не разрешены.

Требуются Node.js 22, JDK 21 и локальный Chrome. В этой рабочей копии проверенные архивы Node и Java находятся в игнорируемой `.tools`. На другой машине достаточно установить эти runtime и указать `JAVA_HOME`. Не копировать `.private`, `.tools` или дампы в публичный сайт.

```powershell
npm ci
npm ci --prefix functions
npm run build:security
npm run test:static
npm run test:migration
node --test tests/entitlements.test.cjs
npm run test:security
node scripts/check-ui.cjs
node scripts/review-mobile-auth.cjs
node scripts/check-public-files.cjs
node scripts/review-character-motion.cjs
node scripts/review-design.cjs security
$env:GRADEUP_REVIEW_PHASE = 'security'
node scripts/review-mascots.cjs
npm run build:site
```

`test:security` создаёт только синтетический приватный банк, отказывается заменять настоящий банк, запускает Auth, Firestore и Functions Emulator и завершает их после тестов. Включает настоящий локальный Chrome с запросами только на loopback. Правильные ответы для синтетического банка известны тесту намеренно. Регистрация и подтверждение почты проверяются в Auth Emulator, без отправки настоящих писем.

`test:migration` проверяет подписанный план на синтетическом снимке. В составе `test:security` операторская репетиция отдельно проверяет применение, повтор и откат в Firestore Emulator. Планировщик и репетиция не принимают команды переноса в рабочую базу.

`build:site` собирает только разрешённые публичные файлы в `dist` и считает SHA256 каждого файла. Это локальный артефакт для ревью, не публикация. GitHub Pages должен получать только этот артефакт после отдельного согласования. Загрузка корня репозитория как артефакта запрещена процессом выпуска.

После изменения встроенного JavaScript нужно выполнить `npm run build:security`: CSP содержит хеши точных байтов скриптов. `.gitattributes` фиксирует LF для `index.html`, чтобы Git не испортил хеши. SDK собран локально из закреплённых зависимостей; SRI проверяет его байты.

Результаты:

- `docs/security-test-results.json` - последний прогон Auth/Rules/API, локальный генерируемый файл.
- `docs/security-review/results.json` - сценарии защищённого интерфейса и CSP.
- `docs/design-review/security/measurements.json` - адаптивность и локальные сценарии прежнего интерфейса.
- `docs/design-review/security-mascots/checks.json` - 5 персонажей, 6750 сочетаний и реакции.

App Check enforcement и одноразовое потребление токенов намеренно обходятся только внутри Functions Emulator. Вне эмулятора оба включены, а `alreadyConsumed` отклоняется. Реальные reCAPTCHA Enterprise, почтовая доставка, IAM и выставление счетов требуют тестового Firebase проекта и отдельного разрешения.
