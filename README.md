# בקטנה (הבית)

אפליקציית אנדרואיד קטנה שמרכזת במקום אחד את האפליקציות שלנו:
שנינו, Club it, היום שלי, אימון קצר, Baktana English, בקבוע.

היא גנרית: בלי שמות של אנשים, וכל מי שמתקין אותה רואה את כל האפליקציות ומסתיר את אלה שהוא לא צריך (נשמר בטלפון).

## שתי מהדורות
| | הבית (sideload) | בקטנה (Google Play) |
|---|---|---|
| חבילה | `com.baktana.home` | `com.baktana.home.play` |
| שם | הבית | בקטנה |
| אפליקציה שלא מותקנת | התקנה והורדת עדכונים ישר מ-GitHub | כפתור "להורדה מגוגל פליי", או "בקרוב בגוגל פליי" |
| הרשאת התקנה מהמקור | כן | לא, גוגל פליי מעדכנת |

כדי שאפליקציה תקבל כפתור הורדה בבקטנה, מוסיפים לה `playPkg` ב-`APPS` ב-`index.html` אחרי שהיא פורסמה בגוגל פליי. ל-Club it אין כרגע `playPkg`: `com.baktana.clubit.play` הוא של האפליקציה הישנה שהוסרה.

## מה היא עושה
- מסך "היום": משימות, מטלות וחיובים קרובים מ"היום שלי", "שנינו" ו"בקבוע" (פירוט למטה).
- כרטיס לכל אפליקציה: פתיחה אם היא מותקנת (גם אם זו מהדורת Play שלה), ובמהדורת ה-sideload גם התקנה ועדכון כשיש גרסה חדשה.
- רשימה של מה מחובר למה בין האפליקציות.

## מסך "היום"
קריאה בלבד: שום דבר לא נכתב לנתונים של האפליקציות האחרות. הקוד ב-`android/app/src/main/assets/today.js`, בדיקות: `node --test tests/*.test.js`.

| מה | מאיפה | התחברות | מה מוצג |
|---|---|---|---|
| משימות | "היום שלי": Firestore (`sport-cfddd`), המסמך `users/{uid}`, השדה `tasks` | חשבון Firebase, אימייל וסיסמה | פתוחות: באיחור, עד 7 ימים קדימה, ובלי תאריך |
| מטלות | "שנינו": Supabase, `chores` | חשבון Supabase, אימייל וסיסמה | באיחור ועד 7 ימים קדימה (בלי תאריך לא מוצגות) |
| חשבונות | "שנינו": Supabase, `bills` | אותו חשבון | לא שולמו, עד 14 יום |
| חיובים | "בקבוע": Supabase, `minuyim_subscriptions` | אותו חשבון | פעילים, עד 14 יום |

אנדרואיד לא מאפשרת לקרוא את ההתחברות של אפליקציה אחרת, ולכן מתחברים בבית פעם אחת לכל חשבון. הסיסמה לא נשמרת.

עוד לא נתמך: כניסה עם Google, סימון "בוצע" מתוך הבית, ופתיחת הפריט עצמו באפליקציה שלו (לחיצה פותחת רק את האפליקציה).

## מאיפה מגיעות הגרסאות
| אפליקציה | חבילה | גרסה אחרונה |
|---|---|---|
| שנינו | com.yachad.app | Supabase Storage, app-releases/version.json |
| Club it | com.clubit.app | RikiGrossman/Club-it, release android-latest |
| היום שלי | com.mytasks.app | my-task, release latest |
| אימון קצר | com.baktana.shortworkout | Sport-, release latest |
| Baktana English | com.baktana.english.sideload | baktana-english, release android-latest |
| בקבוע | com.baktana.minuyim | Supabase Storage, app-releases/minuyim-version.json |

רשימת האפליקציות נמצאת ב-`android/app/src/main/assets/index.html` (APPS),
ואפליקציה חדשה צריכה להופיע גם ב-`<queries>` ב-AndroidManifest.xml וב-APPS ב-MainActivity.java.

## בנייה
כל push ל-main בונה APK בענן ומפרסם אותו כ-release בשם latest (Home.apk).
ה-workflow `Play bundle` בונה את מהדורת Play כ-AAB לא חתום (release בשם `play-latest`), שחותמים במפתח ההעלאה של גוגל פליי.
המפתח הקבוע ב-android/signing מאפשר להתקין גרסה חדשה מעל הישנה.
