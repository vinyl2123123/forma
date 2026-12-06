# Картинки «Как делать»: дракончик с телом человека

Дракончик тот же (голова, рога, глаза, чёрная чешуя), но **тело как у человека в полный рост**,
спортивное и без одежды, чтобы было видно положение тела.

На каждое упражнение **3 картинки**: начало, середина, конец. У выпадов, моста, носков, скручиваний, подъёмов ног, «супермена», «звёздочки» и «скалолаза» **2**: начало и конец. У бёрпи **3**. У планки и боковой планки **1**: как держать.

В промптах нет названий упражнений, только описание позы: так нейросеть не путает упражнения.
Ракурс один, самый понятный: почти везде сбоку, у боковой планки и «звёздочки» спереди.

## Как сделать

1. Откройте ту же нейросеть, где делали дракончика (ChatGPT, Gemini и т. д.).
2. Образец `athlete.png` уже есть (промпт ниже, на случай если понадобится переделать).
3. Для каждого упражнения:
   - картинка **1 (начало)**: прикрепите `athlete.png`;
   - картинки **2 и 3**: прикрепите `athlete.png` **и предыдущую картинку** этого упражнения.
     Так дракончик, ракурс и размер будут одинаковыми.
   Удобнее делать все три в одном чате подряд.
4. Проверьте технику глазами: спина ровная, колени куда надо.
   Если что-то криво, сгенерируйте ещё раз.
5. Прозрачный фон (PNG). Называйте файлы **точно как в заголовках** и кладите в `fitness-app/assets/howto/`.
6. Можно делать по одному упражнению: каждое сразу появится в приложении.

---

## 0. `athlete.png` — образец (уже сделан, не для приложения, только для промптов)
```
Use the attached chibi dragon as the reference for the head only: same black dragon head, ivory-beige curved horns, big shiny dark-grey eyes with violet reflection, tiny fangs, small black wings and short tail. Give it a full-height athletic human-proportioned body (realistic adult proportions, normal-sized head, long legs and arms), black scaly skin, barefoot dragon feet. Standing in a neutral side view, arms relaxed. Clean dark outline, soft cel shading, fitness illustration style, full body, centered, transparent background, no text, 1024x1024.
```

## 1. Push-ups — отжимания

### `pushup-1.png` — начало
```
Use the attached athletic dragon as the exact character reference (same head, horns, eyes, wings, tail, black scaly skin, human-proportioned athletic body, no clothes). Show correct exercise technique clearly. Push-up, START: high plank on straight arms, hands slightly wider than shoulders, body in one straight line from head to heels. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `pushup-2.png` — середина
```
Use the attached images as the exact character reference: the athletic dragon and the previous step of this exercise (same character, no clothes, same style, same camera angle and scale). Show correct exercise technique clearly. Push-up, MIDDLE: halfway down, elbows bending at about 45 degrees to the body, body still in one straight line. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `pushup-3.png` — конец
```
Use the attached images as the exact character reference: the athletic dragon and the previous step of this exercise (same character, no clothes, same style, same camera angle and scale). Show correct exercise technique clearly. Push-up, END (bottom): chest almost touching the floor, elbows at about 45 degrees to the body, back not sagging, hips not raised. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

## 2. Chair dips — обратные отжимания от стула

### `dip-1.png` — начало
```
Use the attached athletic dragon as the exact character reference (same head, horns, eyes, wings, tail, black scaly skin, human-proportioned athletic body, no clothes). Show correct exercise technique clearly. Chair dip, START: a simple wooden chair behind the character; hips slid forward off the chair edge, hands gripping the edge next to the hips, fingers forward, arms straight, knees bent, heels on the floor. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `dip-2.png` — середина
```
Use the attached images as the exact character reference: the athletic dragon and the previous step of this exercise (same character, no clothes, same style, same camera angle and scale). Show correct exercise technique clearly. Chair dip, MIDDLE: lowering down in front of the chair, elbows half bent and pointing straight back, not out to the sides. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `dip-3.png` — конец
```
Use the attached images as the exact character reference: the athletic dragon and the previous step of this exercise (same character, no clothes, same style, same camera angle and scale). Show correct exercise technique clearly. Chair dip, END (bottom): elbows bent at 90 degrees and pointing back, shoulders down, back close to the chair. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

## 3. Squats — приседания

### `squat-1.png` — начало
```
Use the attached athletic dragon as the exact character reference (same head, horns, eyes, wings, tail, black scaly skin, human-proportioned athletic body, no clothes). Show correct exercise technique clearly. Squat, START: standing tall, feet shoulder-width apart, toes slightly turned out, arms forward. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `squat-2.png` — середина
```
Use the attached images as the exact character reference: the athletic dragon and the previous step of this exercise (same character, no clothes, same style, same camera angle and scale). Show correct exercise technique clearly. Squat, MIDDLE: halfway down, hips pushed back as if sitting on a chair, back straight, knees following the toes. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `squat-3.png` — конец
```
Use the attached images as the exact character reference: the athletic dragon and the previous step of this exercise (same character, no clothes, same style, same camera angle and scale). Show correct exercise technique clearly. Squat, END (bottom): thighs parallel to the floor, heels flat, knees over the toes, chest up, back straight. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

## 4. Lunges — выпады (2 картинки)

### `lunge-1.png` — начало
```
Use the attached athletic dragon as the exact character reference (same head, horns, eyes, wings, tail, black scaly skin, human-proportioned athletic body, no clothes). Show correct exercise technique clearly. Lunge, START: standing tall and straight, both feet together side by side, legs straight, hands on hips, looking forward. Not stepping yet. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `lunge-2.png` — конец
```
Use the attached images as the exact character reference: the athletic dragon and the previous step of this exercise (same character, no clothes, same style, same camera angle and scale). Show correct exercise technique clearly. Lunge, END (bottom): a big step forward with the right leg, both knees bent at 90 degrees, front knee directly over the front foot, back knee almost touching the floor, torso upright, hands on hips. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

## 5. Glute bridge — ягодичный мост (2 картинки)

### `bridge-1.png` — начало
```
Use the attached athletic dragon as the exact character reference (same head, horns, eyes, wings, tail, black scaly skin, human-proportioned athletic body, no clothes). Show correct exercise technique clearly. Glute bridge, START: lying flat on the back on the floor, the hips and buttocks RESTING ON THE FLOOR (not lifted at all), the whole back touching the floor, knees bent and pointing up, feet flat on the floor close to the buttocks, arms along the body palms down. Relaxed starting position before lifting. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `bridge-2.png` — конец
```
Use the attached images as the exact character reference: the athletic dragon and the previous step of this exercise (same character, no clothes, same style, same camera angle and scale). Show correct exercise technique clearly. Glute bridge, END (top): from the previous pose, the hips are now lifted high off the floor so that knees, hips and shoulders form one straight diagonal line, glutes squeezed, shoulders, feet and arms stay on the floor. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

## 6. Calf raises — подъёмы на носки (2 картинки)

### `calf-1.png` — начало
```
Use the attached athletic dragon as the exact character reference (same head, horns, eyes, wings, tail, black scaly skin, human-proportioned athletic body, no clothes). Show correct exercise technique clearly. Calf raise, START: standing tall and straight next to a plain wall, one paw lightly touching the wall for balance, both heels flat on the floor. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `calf-2.png` — конец
```
Use the attached images as the exact character reference: the athletic dragon and the previous step of this exercise (same character, no clothes, same style, same camera angle and scale). Show correct exercise technique clearly. Calf raise, END (top): same place by the wall, risen high onto the toes, heels lifted as high as possible, body straight and tall. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

## 7. Plank — планка (1 картинка)

### `plank-1.png` — как держать
```
Use the attached athletic dragon as the exact character reference (same head, horns, eyes, wings, tail, black scaly skin, human-proportioned athletic body, no clothes). Show correct exercise technique clearly. Plank hold: forearm plank, elbows directly under the shoulders, forearms parallel on the floor, up on the toes, body in one perfectly straight line from head to heels, hips not too high and not sagging, looking at the floor. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

## 8. Side plank — боковая планка (1 картинка)

### `sideplank-1.png` — как держать
```
Use the attached athletic dragon as the exact character reference (same head, horns, eyes, wings, tail, black scaly skin, human-proportioned athletic body, no clothes). Show correct exercise technique clearly. Side plank hold: lying on the left side propped up on the left forearm, elbow directly under the shoulder, legs straight and stacked, hips lifted so the body forms one straight line from head to feet, right paw on the hip. One single figure, strict front view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

## 9. Crunches — скручивания (2 картинки)

### `crunch-1.png` — начало
```
Use the attached athletic dragon as the exact character reference (same head, horns, eyes, wings, tail, black scaly skin, human-proportioned athletic body, no clothes). Show correct exercise technique clearly. Crunch, START: lying flat on the back, the WHOLE back, shoulders and head resting on the floor (not lifted at all), knees bent and pointing up, feet flat on the floor hip-width apart, fingertips lightly behind the head, elbows out wide. Relaxed starting position. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `crunch-2.png` — конец
```
Use the attached images as the exact character reference: the athletic dragon and the previous step of this exercise (same character, no clothes, same style, same camera angle and scale). Show correct exercise technique clearly. Crunch, END (top): from the previous pose, head and shoulder blades lifted off the floor toward the knees, lower back still pressed to the floor, feet stay flat, elbows wide, a fist-sized gap between chin and chest, not pulling the neck. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, fitness instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

## 10. Leg raises — подъёмы ног (2 картинки)

### `legraise-1.png` — начало
```
Use the attached dragon as the exact character reference (same head, horns, eyes, wings, tail, black scaly skin, human-proportioned athletic body, no clothes). Draw it in exactly this pose: the body lies completely flat on its back on the floor, fully horizontal: head, shoulders, back and buttocks all touch the floor. Both legs are straight and together, stretched out along the floor, heels just a few centimetres above the floor. Arms lie straight along the body on the floor, palms down. The torso does NOT sit up and does NOT lean on the hands. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `legraise-2.png` — конец
```
Use the attached images as the exact character reference: the dragon and its previous pose (same character, no clothes, same style, same camera angle, same scale, same position in the frame). Now draw it in exactly this pose: the body still lies completely flat on its back on the floor, fully horizontal: head, shoulders, back and buttocks stay on the floor, exactly like before. Only the legs move: both legs are straight and together and point straight up at the ceiling, at 90 degrees to the floor, so the body and legs form a letter L lying on its back. Arms lie along the body on the floor. The torso does NOT sit up and does NOT lean on the hands. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

## 11. Superman — «супермен» (2 картинки)

### `superman-1.png` — начало
```
Use the attached dragon as the exact character reference (same head, horns, eyes, wings, tail, black scaly skin, human-proportioned athletic body, no clothes). Draw it in exactly this pose: the body lies completely flat on its belly on the floor, face down, forehead almost on the floor. Arms are stretched straight forward past the head on the floor, legs straight and together on the floor. Everything is relaxed and touching the floor. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `superman-2.png` — конец
```
Use the attached images as the exact character reference: the dragon and its previous pose (same character, no clothes, same style, same camera angle, same scale, same position in the frame). Now draw it in exactly this pose: still lying on its belly in the same place, only the belly and hips touch the floor. The straight arms, the chest with the head, and the straight legs are all lifted a little off the floor at the same time, so the body curves like a shallow banana. Eyes look down at the floor, neck long. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

## 12. Burpees — бёрпи (3 картинки)

### `burpee-1.png` — начало
```
Use the attached dragon as the exact character reference (same head, horns, eyes, wings, tail, black scaly skin, human-proportioned athletic body, no clothes). Draw it in exactly this pose: a deep crouch: knees bent, buttocks low near the heels, both palms flat on the floor in front of the feet, arms straight, back fairly straight, looking at the floor. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `burpee-2.png` — середина
```
Use the attached images as the exact character reference: the dragon and its previous pose (same character, no clothes, same style, same camera angle, same scale, same position in the frame). Now draw it in exactly this pose: the hands stay on the floor in the same place, but both feet are now far back: the body is in a straight line from head to heels, supported on straight arms and toes, hands under the shoulders, hips not sagging and not lifted. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `burpee-3.png` — конец
```
Use the attached images as the exact character reference: the dragon and its previous pose (same character, no clothes, same style, same camera angle, same scale, same position in the frame). Now draw it in exactly this pose: standing upright and jumping straight up: both feet are off the floor, body straight and vertical, both arms stretched straight up above the head. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

## 13. Jumping jacks — прыжки «звёздочка» (2 картинки)

### `jack-1.png` — начало
```
Use the attached dragon as the exact character reference (same head, horns, eyes, wings, tail, black scaly skin, human-proportioned athletic body, no clothes). Draw it in exactly this pose: standing upright facing the viewer, feet together, legs straight, arms straight down along the sides of the body. One single figure, strict front view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `jack-2.png` — конец
```
Use the attached images as the exact character reference: the dragon and its previous pose (same character, no clothes, same style, same camera angle, same scale, same position in the frame). Now draw it in exactly this pose: standing upright facing the viewer, feet wide apart (much wider than the shoulders), legs straight, both arms straight and raised high above the head, hands almost touching, so the body looks like a star or the letter X. One single figure, strict front view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

## 14. Mountain climbers — «скалолаз» (2 картинки)

### `climber-1.png` — начало
```
Use the attached dragon as the exact character reference (same head, horns, eyes, wings, tail, black scaly skin, human-proportioned athletic body, no clothes). Draw it in exactly this pose: the body is in a straight line from head to heels, supported on straight arms and the toes of both feet, hands on the floor directly under the shoulders, hips low and level, looking at the floor. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```

### `climber-2.png` — конец
```
Use the attached images as the exact character reference: the dragon and its previous pose (same character, no clothes, same style, same camera angle, same scale, same position in the frame). Now draw it in exactly this pose: hands stay on the floor in the same place under the shoulders, arms straight, the left leg stays straight back on its toes, and the right knee is bent and pulled forward under the body close to the chest, right foot off the floor. Hips stay low. One single figure, strict side view, full body, the whole pose clearly visible, centered, clean dark outline, soft cel shading, instruction illustration style, transparent background, no text, no labels, no arrows, 1024x1024.
```
