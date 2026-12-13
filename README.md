# הבית

אפליקציית אנדרואיד קטנה שמרכזת במקום אחד את האפליקציות של ריקי ויואל:
יחד, Club it, היום שלי, אימון קצר, Sprout (והתזונאי, כשתהיה אליה גישה).

## מה היא עושה
- כרטיס לכל אפליקציה: פתיחה אם היא מותקנת, התקנה אם לא, ועדכון כשיש גרסה חדשה.
- החלפה בין ריקי ליואל, וכל אחד בוחר אילו אפליקציות מוצגות אצלו (נשמר בטלפון).
- רשימה של מה מחובר למה בין האפליקציות.

הבית לא נוגעת בנתונים של האפליקציות האחרות. כל אפליקציה נשארת נפרדת ושומרת על הנתונים שלה.

## מאיפה מגיעות הגרסאות
| אפליקציה | חבילה | גרסה אחרונה |
|---|---|---|
| יחד | com.yachad.app | Supabase Storage, app-releases/version.json |
| Club it | com.baktana.clubit | RikiGrossman/Club-it, release app-latest |
| היום שלי | com.mytasks.app | my-task, release latest |
| אימון קצר | com.baktana.shortworkout | Sport-, release latest |
| Sprout | com.baktana.english.sideload | baktana-english, release android-latest |

רשימת האפליקציות נמצאת ב-`android/app/src/main/assets/index.html` (APPS),
ואפליקציה חדשה צריכה להופיע גם ב-`<queries>` ב-AndroidManifest.xml וב-APPS ב-MainActivity.java.

## בנייה
כל push ל-main בונה APK בענן ומפרסם אותו כ-release בשם latest (Home.apk).
המפתח הקבוע ב-android/signing מאפשר להתקין גרסה חדשה מעל הישנה.
