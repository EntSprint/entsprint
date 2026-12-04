# Раздельные персонажи GradeUp

## GradeUp Avatar Studio

Запустите `npm run avatar:studio` из корня и откройте [локальную Studio](http://127.0.0.1:4182). Для другого порта задайте `AVATAR_STUDIO_PORT`. Инструмент использует каталог и цены текущего GradeUp, сохраняет исходный item ID при смене персонажа и выбирает отдельную посадку по персонажу, item ID и реакции. Если посадка ещё не импортирована, Studio показывает список отсутствующих слоёв. Выбор одежды в Studio не создаёт покупку.

1. Выберите персонажа. Кнопка «Загрузить референс тела» добавляет цельную подложку. Для анатомии, одежды и мимики загрузите отдельные PNG RGBA 2048 × 2048. Положение всех частей рассчитывается на общей сетке. Изменяйте порядок через z, поворот и масштаб равномерно, перетаскивайте выбранный слой. Pivot отмечен на холсте. Крепление задаёт точку в координатах родителя.
2. Общий слой применяется во всех состояниях. «Копия для реакции» позволяет зарегистрировать особый вариант с тем же рисунком. Если меняется силуэт, импортируйте PNG именно для этой позы, включая затронутые рукава или обувь. Мимика всегда хранится отдельно для каждой реакции. Для первой версии достаточно зафиксировать нейтральное тело и подготовить четыре выражения. Позы с жестами можно добавить по тому же контракту.
3. «Сохранить проект» скачивает `gradeup-avatars.studio.json` с исходными PNG и позициями. Храните рабочую копию в `.private/avatar-studio/`. Проект можно открыть повторно. Проект и визуальное одобрение существуют отдельно, после повторного открытия соберите новые превью.
4. В «Проверка и экспорт» соберите все четыре состояния. Откройте светлые и тёмные композиции, проверьте при 200% стыки, края, мимику, посадку и оригинальность. Подтвердите четыре пункта. Изменение файла, состава, видимости, порядка или координат требует собрать комплект заново. Выбор реакции, фона и масштаба не меняет пакет.
5. Путь комплекта `.private/avatar-studio/reviews/<ID>/`. Внутри `manifest.json` с четырьмя состояниями и хешами WebP, одобренные manifest каждого состояния, зарегистрированные PNG и WebP 640/960 px. Для локальной проверки действующим renderer выполните `npm run demo -- --avatar-pack=<ID>`. Можно передать несколько аргументов `--avatar-pack=<ID>`. Renderer выбирает полный проверенный комплект по персонажу и активным item ID. Если такого сочетания нет, работает старое отображение. Для демо в режиме `--presentation` приватные изображения не подключаются.

### Абу - файлы для первого комплекта

Используйте один цельный нейтральный референс `.private/avatar-studio/sources/monkey/all/base/body-reference.png`. Его можно загрузить как подложку. Если выбираете прежний эскиз из `.private/abu-master-beta`, сначала подтвердите право на передачу и переработку. Прежний файл 1254 px подходит только как визуальная опора. Анатомические слои нужны в исходном мастер-разрешении. Ниже все пути внутри `.private/avatar-studio/sources/monkey/`.

| Группа | Папка | Файлы |
| --- | --- | --- |
| Анатомия, 11 PNG | `all/base/` | `tail.png`, `torso.png`, `head.png`, `arm-left.png`, `arm-right.png`, `hand-left.png`, `hand-right.png`, `leg-left.png`, `leg-right.png`, `foot-left.png`, `foot-right.png` |
| Мимика, 4 PNG | `idle/face/`, `correct/face/`, `wrong/face/`, `finish/face/` | По одному `face.png` в каждой папке |
| Синее худи, 3 PNG | `all/hoodie_blue/` | `top.png`, `sleeve-left.png`, `sleeve-right.png` |
| Синие джинсы, 1 PNG | `all/jeans_blue/` | `pants.png` |
| Белые кроссовки, 2 PNG | `all/sneakers_white/` | `shoe-left.png`, `shoe-right.png` |

Для жестов, меняющих позу, сохраните цельный референс в `<reaction>/base/body-reference.png` и зарегистрируйте только изменившиеся компоненты в соответствующей папке реакции. Проверьте хвост, воротник под подбородком, рукава под кистями, пояс и перекрытие штанин с обувью. Один и тот же рисунок можно унаследовать во всех состояниях только после проверки его стыков.

### Готовые запросы EZMaker

В Studio откройте «Промпты EZMaker». Для отдельного файла выберите тип и часть в панели слоёв, затем запрос «Отдельный слой из панели». Studio подставляет анатомию персонажа, позу, предмет, крепление, reference, путь PNG и критерии приёмки. Вариант «Мимика выбранной реакции» выдаёт один запрос на каждое из четырёх состояний. Скопируйте текст и самостоятельно прикрепите разрешённый референс в [EZMaker Image to Image](https://ezmaker.ai/image-to-image/#img-img). Если сервис изменил ракурс, размер или фон, используйте результат как эскиз для ручной регистрации.

**Тело Абу** `all/base/body-reference.png`

> Create an original GradeUp monkey with a warm heart-shaped muzzle, brown fur and a curled tail. Use the supplied neutral sketch for proportions. Front view with a subtle three-quarter turn, separate limbs and visible feet. No garments, accessories, backdrop or cast shadow. Match a 2048 x 2048 transparent RGBA canvas with the floor at y=1920 and 64px safe margin. Dark organic contours, restrained cel shading.

**Мимика** `idle/face/face.png`, `correct/face/face.png`, `wrong/face/face.png`, `finish/face/face.png`

> Use the registered Abu head as the only reference. Deliver a separate facial overlay on the same 2048 x 2048 transparent RGBA canvas. Keep head position, eye sockets, ears, muzzle contour and fur markings fixed. Output only the expression and local fur-colored coverage of the old features. Make the expression neutral and attentive.

Для остальных файлов замените финальное предложение соответственно на `Make the expression pleased and focused.`, `Make the expression supportive and reflective.` и `Make the expression proud and joyful.`

**Худи, джинсы и кроссовки**

> Use the registered neutral Abu body as the reference. Fit a navy hoodie with cyan edge accents, a front pouch and ribbed cuffs. Output only the torso piece on the original 2048 x 2048 RGBA canvas. Keep the neckline below the chin. All pixels outside the garment must be transparent. Preserve body proportions, fabric shading and floor alignment.

Для рукавов замените `torso piece` на `left sleeve` или `right sleeve`, добавьте `Keep the cuff behind the hand and preserve the shoulder overlap.` Для джинсов запросите `blue straight-leg jeans only, with a clear tail opening and overlap at both shoe cuffs.` Для обуви запросите отдельно `the left white low-top sneaker with blue trim only` и `the right white low-top sneaker with blue trim only`. Полный запрос для каждого файла, включая нужный reference и стык, доступен в Studio.

**Аксессуар, пример для очков** `all/glasses/accessory.png`

> Fit an original pair of thin navy glasses to the registered neutral Abu head. Keep the lens centers aligned with the pupils and fit the temples to the ears. Preserve the muzzle, position and silhouette. Output only the glasses on the same transparent 2048 x 2048 RGBA canvas. No body, shadows, background or logo.

## Статус

4 декабря built-in ImageGen отредактировал один источник в два зарегистрированных эскиза Абу. `.private/abu-master-beta/master-neutral.png` задаёт нейтральную анатомию и силуэт. `.private/abu-master-beta/hoodie-fit.png` показывает прилегание нави-худи на этой позе. Оба эскиза - 1254x1254 RGBA с полным диапазоном alpha. Стыки воротника и манжет визуально чище на светлом и тёмном фоне. Контрольная композиция - `.private/abu-master-beta/fitting-collars-and-cuffs.png`. Это цельные файлы. Одежда, лапы и анатомия пока не разложены на отдельные слои, силуэт и pixels за пределами одежды слегка изменились. Пригодность для рига ещё не подтверждена.

Промпт нейтрального мастера: сохранить пропорции головы, тёплые глаза, сердцевидную светлую морду и завитый хвост. Удалить весь прежний костюм. Развести руки и ноги для прозрачных зазоров. Оставить тёмный органический контур и плоское cel-затенение, чистый alpha без обводки и тени. Промпт примерки: редактировать только торс и рукава на том же холсте. Нави-худи с цельной манжетой и карманом, шея видна перед капюшоном, лапы выше манжет. Зафиксировать лицо, хвост, ступни, свет и кадр.

Для следующей итерации использовать нейтральный эскиз как визуальную опору. Вручную зарегистрировать геометрию головы, тела, обеих рук, хвоста и ног в мастере 2048px и утвердить pivot каждого. Затем отрисовать футболку и худи поверх зарегистрированной геометрии, штаны и обувь отдельными слоями. Одобрить один комплект для нейтральной позы, перенести его на три реакционные позы Абу и только после этого перейти к Нику, Акеле, Диего и Букле. Действующий гардероб хранит прежние идентификаторы.

Существующие item ID, цены, инвентарь и реакции сохранены. Это не означает, что старые слои художественно исправны. В этом запуске ImageGen создал новое тело Абу без одежды и отдельный hoodie. Два исходника по 1254x1254 и композиции находятся в `.private/abu-layers-readiness`. При проверке на светлом фоне видны несовпадение ширины рукавов с шерстью и конфликт воротника с подбородком. Отдельных анатомических слоёв и всех поз ещё нет. Публикация отклонена. Остальные четыре персонажа не объявлены исправленными.

## Контракт для художника и импорта

Использовать 2048x2048 RGBA, одинаковые границы холста, пол y=1920, поля не менее 64px для хвостов и поднятых рук. Нельзя увеличивать маленький мастер, чтобы формально пройти проверку качества. Слои: хвост сзади, ноги/ступни, торс, каждая рука или крыло, голова, одежда торса, каждый рукав, штаны, обувь, кисти и аксессуары. Окончательный порядок зависит от позы и должен быть записан, а не угадан общим CSS.

Каждый слой имеет стабильный ID, parent, z и собственный pivot `[x,y]`. У шарниров нужно продолжение анатомии и перекрытие под одеждой; запястье перед манжетой, низ верха над поясом, обувь полностью покрывает стопу. Нельзя маскировать старый костюм геометрическими пятнами или CSS-смещением. Капюшон и голова разделены, чтобы ткань не перекрывала подбородок. Все runtime-файлы экспортируются только после визуального одобрения.

| Персонаж | Собственный силуэт и реакции |
| --- | --- |
| Абу | Асимметричная энергичная стойка, кудрявый хвост; небольшой жест кулаком / открытая ладонь и наклон головы / обе руки вверх |
| Ник | Вес на задней ноге, угловатые уши, хвост сбоку; короткий уверенный жест / поднятая бровь / широкий жест одной рукой |
| Акела | Устойчивая стойка, широкие плечи, низкий хвост; медленный кивок / низкая открытая ладонь / выпрямление корпуса |
| Диего | Разнесённые стопы, спортивный наклон и длинный хвост; короткий выпад / расслабление плеч / сбалансированная победная стойка |
| Букля | Собственная анатомия крыльев и перьев; взмах / наклон головы и мягкое моргание / раскрытые крылья |

Внешность и имена требуют проверки на самостоятельность и узнаваемые заимствования. Не выдавать использование генератора за доказательство оригинальности или исключительных прав.

## Gate

`node scripts/check-character-layers.cjs <private-manifest.json>` проверяет размер, alpha, разделение компонентов, pivots, parent cycles, четыре позы и привязку визуального review к SHA256 текущих байтов. Изменение PNG отменяет прежнее одобрение. Это технический gate, а не художественная экспертиза. Обязательны ручная проверка всех стыков на светлом/тёмном фоне при 200%, одежды, аксессуаров, нейтральной позы и реакций на верный/неверный ответ и завершение. До этого старый renderer остаётся доступным, новые ассеты не подменяют покупки.

## Промпты последней попытки

Built-in ImageGen, не API/CLI. Для тела: исходный Абу как reference, сохранить коричневую шерсть, светлое сердцевидное лицо и хвост; удалить всю одежду, воротник, рукава, джинсы и обувь; непрерывная анатомия; расслабленные разнесённые руки, видимые стопы; квадратный прозрачный холст без текста и тени, целевой мастер 2048px.

Для hoodie: использовать полученное тело как reference; только тёмно-синий верх с cyan-окантовкой, торсом, двумя рукавами и манжетами; сохранить весь холст и точные координаты; тело, голова, руки, ноги и хвост должны быть прозрачными; не центрировать отдельный предмет заново; не менять позу. Генератор вернул меньший мастер и недостаточно точное прилегание. Для следующего прохода нужен зарегистрированный многослойный исходник, включая голову над воротником и индивидуальные рукава, а не ещё один общий костюм поверх тела.

## Пакет генерации EZMaker: Абу и один комплект

### Перед загрузкой

Исходники `.private/abu-master-beta/master-neutral.png` и `.private/abu-master-beta/hoodie-fit.png` - приватные изображения 1254x1254. Не загружать их в EZMaker или другой внешний сервис, пока владелец не подтвердил право передавать и изменять эти файлы. Имена и сходство с персонажами известных франшиз также требуют отдельной проверки. Без подтверждения не использовать эти картинки: вместо них заказывать самостоятельный образ, не связанный с существующим персонажем.

Начать с одного полного изображения в одежде, не генерировать тело, рукава, штаны и обувь отдельными независимыми прогонами. `master-neutral.png` - основной reference. `hoodie-fit.png` использовать только как дополнительную подсказку по стилю и крою, если интерфейс позволяет добавить второй reference. Результат - контрольная композиция для ручной регистрации слоёв, а не готовый runtime-ассет.

### Один запрос

- Основной source: `.private/abu-master-beta/master-neutral.png`.
- Дополнительный source при поддержке интерфейса: `.private/abu-master-beta/hoodie-fit.png`.
- Запрошенный формат: PNG RGBA, 2048x2048, прозрачный фон.
- Имя результата: `abu-hoodie-outfit-candidate.png`.
- Сохранить результат в `.private/abu-master-beta/ezmaker/abu-hoodie-outfit-candidate.png`.
- Если сервис не выдаёт прозрачный PNG в нужном размере без растягивания маленького результата, сохранить оригинал в приватную папку как есть и остановиться. Не масштабировать его до 2048px для формального прохождения gate и не подключать на сайт.

Готовый prompt на английском:

```text
Create one original GradeUp mascot outfit-fit reference from the authorized uploaded reference image(s). Do not imitate or name any third-party character or franchise. The character is an original friendly brown monkey student with warm amber eyes, a light heart-shaped muzzle, rounded ears and one large curled tail; use the uploaded image only when the owner has confirmed the rights to adapt it.

Return one centered full-body PNG on a transparent background, square 2048 x 2048 RGBA. Render at native resolution; do not upscale existing pixels. Keep the same front-facing pose, perspective, proportions, silhouette, subject position and lighting as the neutral reference. Keep every anatomical feature unchanged outside the clothing. Preserve a clear 64 px minimum transparent safety margin around the ears, tail, hands and feet, and place the soles on the shared floor line at y=1920.

Fit exactly one coherent outfit to the existing anatomy: a plain deep-navy pullover hoodie with a simple hood resting behind the neck, a clean collar fully below the chin, two anatomically matched sleeves, cuffs ending above the visible hands, and a hem above the waistband; dark-blue straight-leg trousers; simple white low-top shoes that cover the full feet. Keep both hands, face, ears, tail and all exposed fur visible. Sleeves must meet the wrists without gaps, overlap, extra fur tufts or mismatched widths. Keep the hoodie clear of the muzzle and chin. Do not add a logo, emblem, text, props, accessories, ground shadow or decorative background.

This is a fit reference only, not a production layer export. Do not rearrange or independently recenter any garment piece. If exact pose, transparent alpha or native 2048 x 2048 output cannot be maintained, return the unaltered source rather than inventing a new composition.
```

### Приёмка до разложения на слои

1. `node scripts/avatar-layer-tools.cjs inspect <candidate.png>` должен подтвердить PNG, 2048x2048, alpha min 0 и max 255.
2. Сравнить с `master-neutral.png` поверх светлого и нави фона при 100% и 200%. Проверить лицо, силуэт головы, хвост, кисти и ступни вне областей одежды.
3. Отклонить кадр при любом смещении позы/перспективы, изменении масштаба, новом контуре тела, грязном alpha, выступающей шерсти, зазоре у запястья, несовпадении рукавов или конфликте капюшона с подбородком.
4. Не принимать результат автоматического удаления фона как подтверждение чистого края.
5. Только после ручного одобрения один художник регистрирует базовую анатомию и одежду отдельными слоями на общем холсте 2048x2048. Затем запускаются проверка слоёв и два контрольных composite.

### Локальные инструменты

`scripts/avatar-layer-tools.cjs` использует уже установленный `sharp`; зависимости не добавляются.

- `node scripts/avatar-layer-tools.cjs inspect <image.png>` - размеры, формат и диапазон alpha без изменения исходника.
- `node scripts/avatar-layer-tools.cjs remove-background <source.png> <candidate.png> [tolerance]` - опциональная flood-fill очистка равномерного фона, связанного с краями; углы с разным цветом отклоняются. Пишет только новый PNG в `.private`. Исходник остаётся неизменным, а края всё равно нужно проверить вручную.
- `node scripts/avatar-layer-tools.cjs compose <private-manifest.json> <private-output-dir>` - накладывает зарегистрированные 2048px слои по их общему origin и z-order на светлый и нави фоны, не двигая отдельные изображения, и создаёт прозрачный runtime-кандидат.
- После ручного сравнения кандидата на обоих фонах выполнить `node scripts/avatar-layer-tools.cjs review-manifest <manifest.json> <composite-transparent.png> <private-reviewed-manifest.json>`. Команда сохраняет SHA-256 точного прозрачного PNG и digest слоёв в новом манифесте с `qa.approved: false`. Визуальный gate остаётся закрытым, пока человек не проверит фон, соединения и оригинальность и только затем вручную не подтвердит поля `qa`.
- `node scripts/avatar-layer-tools.cjs export-webp <reviewed-manifest.json> <approved-composite.png> <private-output.webp> [640|960]` - повторно проверяет слои и визуальное одобрение, сверяет digest и SHA-256 байтов composite с записью review. Любое изменение composite после одобрения блокирует экспорт. Размеры и имя источника не служат художественным одобрением.
