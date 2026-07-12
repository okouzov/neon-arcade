# Глобален Leaderboard — настройка (Firebase, безплатно)

По подразбиране резултатите се пазят само в браузъра на всеки играч (localStorage).
За **общ leaderboard между всички посетители** на сайта в GitHub Pages е нужна
безплатна Firebase Realtime Database. Отнема ~5 минути, без кредитна карта.

## Стъпка 1 — Създай Firebase проект
1. Отвори https://console.firebase.google.com и влез с Google акаунта си.
2. **Add project** → име напр. `neon-arcade` → изключи Google Analytics → **Create project**.

## Стъпка 2 — Създай Realtime Database
1. В лявото меню: **Databases & Storage → Realtime Database → Create Database**.
   (В по-стария изглед на конзолата опцията беше **Build → Realtime Database**.
   Ако не я виждаш, ползвай търсачката най-горе: „Search for products" → „Realtime Database".)
2. Локация: **Belgium (europe-west1)** (най-близо до България).
3. Режим: избери **Start in locked mode** → **Enable**.
4. Най-отгоре ще видиш URL адреса на базата, напр.
   `https://neon-arcade-default-rtdb.europe-west1.firebasedatabase.app`
   — копирай го.

## Стъпка 3 — Постави правилата за сигурност
В таб **Rules** изтрий всичко и постави това, после **Publish**:

```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "lb": {
      "$game": {
        ".read": true,
        ".indexOn": ["score"],
        "$entry": {
          ".write": "!data.exists() && newData.hasChildren(['name','score','date'])",
          ".validate": "newData.child('name').isString() && newData.child('name').val().length >= 1 && newData.child('name').val().length <= 12 && newData.child('score').isNumber() && newData.child('score').val() >= 0 && newData.child('score').val() < 10000000 && newData.child('date').isString()"
        }
      }
    }
  }
}
```

Правилата позволяват само: четене на класациите, добавяне на нов валиден резултат.
Никой не може да трие или променя чужди резултати, нито да пише извън `lb/`.

## Стъпка 4 — Включи го в сайта
Отвори `js/cloud.js` и на реда:

```js
const CLOUD_DB_URL = '';
```

постави URL-а от Стъпка 2:

```js
const CLOUD_DB_URL = 'https://neon-arcade-default-rtdb.europe-west1.firebasedatabase.app';
```

(без наклонена черта накрая). Качи промяната в GitHub — готово.

## Как работи после
- В страничния панел заглавието става **„🌍 Global Top 10"** и показва общите резултати.
- Полето **BEST** остава личният рекорд на играча (от неговия браузър).
- При рекорд играчът въвежда име → резултатът отива и в облака.
- Ако Firebase е недостъпен (или URL е празен), сайтът тихо ползва локалните класации.

## Лимити на безплатния план (Spark)
100 едновременни връзки, 1 GB съхранение, 10 GB/месец трафик —
многократно повече от нужното за leaderboard.
