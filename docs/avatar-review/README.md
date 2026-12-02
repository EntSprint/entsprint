# Абу: визуальное согласование и требования к ресурсам

Обновление: отдельное согласование отменено пользователем. Этот документ сохранён как история первого этапа. Новая реализация всех пяти персонажей, результаты проверок и ограничения описаны в [текущем отчёте](../design-review/README.md). Концепт Абу использован как основа нового изображения. Ниже приведены исходные заметки, а не актуальный статус ожидания.

Дата: 2026-12-01. Это первый этап художественной задачи, не замена игровых аватаров.

## Что готово

Новая перерисовка Абу создана встроенным image_gen с исходным mascot_monkey.png как референсом. Это не увеличение старой картинки. Сохранены узнаваемое лицо, уши, тёплый коричневый мех, хвост и спокойная поза. Худи, джинсы и белые кроссовки выполнены в одном стиле с тёмным контуром и cel shading.

- [PNG-концепт](abu-concept.png): 1254 x 1254, RGBA, 984528 байт.
- [WebP без потерь](abu-concept.webp): 643086 байт, на 34.7% меньше PNG. Прозрачность сохранена, разрешение не изменялось.
- [Страница согласования](index.html).
- [Скриншот 100%, 200%, 300% и светлого фона](abu-scale-review.png).
- [Измерения исходников](graphics-analysis.json).

Генератор выдал 1254 px вместо запрошенного ориентира 2048 px. Это честно обозначенный концепт. Он не масштабировался до 2048 для имитации детализации. Подтверждён прозрачный alpha; на тёмном и светлом фоне нет прежней белой обводки. Проверены размеры отображения 256, 512 и 768 CSS px при DPR 1. При нативном увеличении растра до 3762 px детализация не гарантирована. Для финального выпуска нужны новые 2048 px masters или качественно отрисованный вектор.

Концепт цельный, отдельных слоёв тела/одежды в нём нет. Он не подключён к каталогу, поэтому выбранная одежда, цены, покупки и все текущие реакции работают с прежними изображениями. После одобрения стиля следующий этап должен включать полноценное производство слоёв и refit рига, а не нарезку цельной картинки с пустотами под одеждой.

## Измеренные причины потери качества

| Персонаж | Файл | Фактический формат | Размер | Alpha |
| --- | --- | --- | --- | --- |
| Абу | assets/mascot_monkey.png | PNG | 992 x 992 | да |
| Ник | assets/mascot_fox.png | JPEG | 1024 x 1024 | нет |
| Акела | assets/mascot_wolf.png | JPEG | 1024 x 1024 | нет |
| Диего | assets/mascot_leopard.png | JPEG | 1024 x 1024 | нет |
| Букля | assets/mascot_owl.png | JPEG | 1024 x 1024 | нет |

1. removeMascotBackdrop уменьшает все источники до 256 px по длинной стороне перед canvas обработкой. SVG затем содержит этот растр как image/use. SVG-обёртка не делает картинку векторной.
2. getMascotPortraitCrop дополнительно выводит портрет в 112 x 132. На HiDPI и при zoom запас пикселей заканчивается.
3. У исходного Абу белая обводка нарисована в самом изображении. Flood fill тёмного фона по порогу max RGB <= 34 не удаляет её и не восстанавливает сглаженные края JPEG.
4. Голова/тело из растра сочетаются с программно нарисованной плоской одеждой, брюками, обувью и аксессуарами. Различаются контур, свет, детали и объём.
5. Текущие MASCOT_FITS и MASCOT_GARMENT_PATHS привязаны к координатам старых источников в viewBox 0 0 100 100. Прямая замена PNG новым рисунком сместит моргание, границы одежды, руку и обувь.
6. Ранее preview был 100% ширины и фиксированные 280 px высоты. На узкой карточке квадратный sprite мог оказаться шире комнаты. В мобильной доработке комната ограничена 360 px и пропорцией 4:3; графика и сами анимации не менялись.

## Технические требования после одобрения

- Единый art bible для всех пяти героев: форма контура, толщина, направление света, 2-3 ступени cel shading и материалы. Сохранить индивидуальные признаки каждого героя: хвост/лицо Абу, рыжие уши Ника, силуэт Акелы, пятна Диего, лицевой диск/перья Букли.
- Предпочтителен настоящий SVG с редактируемыми контурами. Не встраивать растр в SVG и не принимать грубую автоматическую трассировку как улучшение. Если художественное качество SVG ниже концепта, использовать PNG/WebP с настоящей прозрачностью и master 2048 px по длинной стороне.
- Общий холст и координаты всех частей. Слои: tail/back, body, head, leftArm, rightArm, eyesOpen, lids, outfit, pants, shoes, accessories. Восстановить скрытое тело/руки и перекрытия для движения, не оставлять baked одежду в базовом теле.
- Варианты всей существующей одежды и аксессуаров должны использовать тот же стиль, свет, швы и размеры. Одежда закрывает тело без дыр и торчащих частей. Старые inventory IDs, цены и grants не менять.
- У каждого персонажа зафиксировать anchors головы, глаз, плеча, подбородка, талии и обуви. Перенести координаты в MASCOT_FITS и masks после визуальной примерки всех слоёв.
- Сохранить hello, blink/wink, обычные реакции, scared, electric shock и уникальные wolf-aura/howl, ice-stars/ice-recoil, gold-feathers/scroll. Проверить ключевые кадры, а не только неподвижную позу.
- Подготавливать alpha заранее, без удаления фона canvas в браузере. Убрать ограничение 256 px только вместе с готовыми прозрачными источниками; не выполнять тяжёлую обработку master каждого кадра. Производные портреты подготовить под 1x/2x/3x, а не 112 x 132 для всех контекстов.
- Masters хранить отдельно от загружаемых игровых derivatives. Использовать lossless WebP для жёстких линий и alpha либо проверенный near-lossless после сравнения. Целевой runtime budget: до 250 KB на персонажа в обычном размере, lazy loading вне текущей сцены; это ориентир для производства, концепт пока больше.
- QA на navy, белом и контрастном фоне; проверка каймы, дыр, наложений и посадки всех сочетаний. UI zoom 100/200/300%, DPR 1/2/3, ширины 320-1440, reduced motion и полное движение. Zoom браузера не запрещать.

## Промпт созданного концепта

```text
Use case: identity-preserve. Create one premium game mascot redesign preview for GradeUp based on the provided reference of Abu the monkey. This is a NEW DRAWING, not an upscale, sharpen, trace, or filtered version. Preserve recognizable identity: friendly juvenile brown monkey with tan heart-shaped face/muzzle, large dark warm eyes, rounded ears, expressive brow and small hair tuft, curled long tail on the left. Retain full-body front-facing silhouette and calm confident smile, left hand on hip and right arm relaxed with hands fully visible. Clothing: dark navy blue hoodie/sweatshirt with subtle electric blue details, neatly fitting blue jeans, white sneakers with blue details, all in exactly the same cohesive illustration style as face/body. Medium: polished professional 2D game character art with clean purposeful dark contours, subtle cel shading and restrained highlights, readable at small size yet crisp at 300 percent. Natural anatomy, clean clothing seams, hands and tail. Do NOT use a white sticker outline, pale fringe, glow, motion blur, fuzzy painterly edges, film grain, photorealistic fur or 3D plastic. Remove the original white silhouette rim. Genuinely transparent alpha background, not black and not checkerboard; no room, cast shadow, text, watermark, badges or extra objects. Center entire character with ample 8 percent transparent padding including tail, hair, hands and soles. Target 2048 pixels on long side if supported. This is a SINGLE FLATTENED visual concept for approval; do not pretend to provide a layered production rig.
```

В рабочей ветке есть HD-варианты всех пяти персонажей и раздельные подвижные группы рендера. Файлы в [character-motion](../character-motion/) показывают жесты на ответ и завершение теста. Размер исходников 1254 px. Скрытые части тела под нарисованной экипировкой и самостоятельные мастер-слои одежды остаются отдельным художественным этапом.

Для следующего набора мастер-слоёв используйте единый прозрачный холст 2048 px и фиксируйте координаты по реальной анатомии каждого героя. Абу открывает корпус и машет одной рукой, Ник стоит вполоборота с перенесённым на одну ногу весом, Акела сохраняет устойчивый широкий силуэт, Диего подаётся вперёд с опорой на переднюю ногу, Букля держит полураскрытое крыло и поворачивает голову к источнику звука. После базовой позы для каждого героя нужны отдельные рисунки тела, обуви и одежды, совместимые с каталогом. Начинайте с примерки Абу и закрепления его точек плеч, запястий, таза и стоп.
