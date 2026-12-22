// @ts-nocheck
import { expect, test } from 'claude-code/testing'
import { isBigJob, isQuestion, isReply, pickModel } from '../hooks/fit'

/** Real-looking drafts and the model and thinking level each should get. */
const CASES: Record<string, [string, string][]> = {
  questions: [
    ['please tell me what time zone Tokyo is in', 'haiku low'],
    ['what is a race condition?', 'haiku low'],
    ['Can you explain what an API is?', 'haiku low'],
    ['why is the sky blue?', 'haiku low'],
    ['hey, how do I undo the last commit in git?', 'haiku low'],
    ['what is the best architecture for a distributed job queue?', 'opus high'],
    ['what is the root cause of this crash in the worker?', 'opus high'],
  ],
  small: [
    ['Fix the typo in the security page title', 'sonnet low'],
    ['Change the button colour to blue, nothing complex, no refactor needed', 'sonnet low'],
    ['rename the variable below\n```\nconst architecture = migrate(security)\n```', 'sonnet low'],
    ['change the button color to blue', 'sonnet low'],
    ['bump the version to 0.18.0', 'sonnet low'],
    ['fix the spelling error in the title', 'sonnet low'],
    ['commit and push this please', 'sonnet low'],
    ['run the tests and tell me the result', 'sonnet low'],
  ],
  everyday: [
    ['this is not a security issue, just hide the banner on mobile', 'sonnet medium'],
    ['create a python script that renames all files in a folder', 'sonnet medium'],
    ['update dependencies to the latest version', 'sonnet medium'],
    ['add an error message under the email field', 'sonnet medium'],
    ['show a spinner while the list is loading', 'sonnet medium'],
    ['every time I save, show a small toast', 'sonnet medium'],
    ['scale the logo down on small screens', 'sonnet medium'],
    ['write a SQL query that lists the users who signed up last week', 'sonnet medium'],
    ['update the text in security.md and docs/performance/intro.md', 'sonnet low'],
    ['add a settings switch, nothing complex, and do not refactor anything', 'sonnet medium'],
  ],
  bugs: [
    ['Users in Brazil see old numbers but everyone else is fine. Figure out why and fix it', 'sonnet high'],
    ['users get logged out randomly', 'opus high'],
    ['Azure function times out under load', 'sonnet high'],
    ['make sure there are no errors, then add a footer', 'sonnet medium'],
    ['Orders randomly disappear after a sync between two servers', 'opus high'],
    ['Our checkout sometimes charges people twice and we cannot reproduce it', 'opus high'],
    ['debug the login button', 'sonnet high'],
    ['why does my build fail on Windows?', 'sonnet high'],
    ['my query is really slow since yesterday', 'sonnet high'],
    ['I am not sure why the upload crashes', 'sonnet high'],
    ['the test is flaky, it fails randomly in CI', 'opus high'],
    ['the server does not scale, find the memory leak', 'opus high'],
    ['fix the borrow checker lifetimes in the Rust parser', 'opus high'],
    ['segfault in the C++ audio thread when the window closes', 'opus high'],
    [`fix this\n\n\`\`\`\nTypeError: x is undefined\n${'    at run (/srv/app/security/migrate.js:10:5)\n'.repeat(30)}\`\`\``, 'sonnet high'],
    [`fix this\nTraceback (most recent call last):\n${'  File "/srv/app/refactor.py", line 10, in run\n'.repeat(30)}ValueError: bad input`, 'sonnet high'],
  ],
  review: [
    ['convert the codebase from JavaScript to TypeScript', 'opus medium'],
    ['optimize the performance of this query', 'sonnet high'],
    ['review this PR for bugs before I merge', 'sonnet high'],
    ['do a security review of the login code', 'opus high'],
    ['refactor this function so it is easier to read', 'sonnet high'],
    ['refactor the whole project to use hooks', 'opus high'],
  ],
  planning: [
    ['write a 3,000-word market analysis of electric bikes', 'opus medium'],
    ['plan how to split the app into two services', 'opus medium'],
    ['should we use Postgres or MongoDB for this project?', 'opus medium'],
    ['brainstorm ideas for the onboarding screen', 'opus medium'],
    ['upgrade me to the free plan page text', 'sonnet medium'],
  ],
  writing: [
    ['rewrite this email so it sounds more polite', 'sonnet medium'],
    ['write a LinkedIn post about my new project', 'sonnet medium'],
    ['translate this to Hebrew: the system has a security problem, investigate the complex architecture', 'haiku low'],
    ['summarize this article in three points', 'haiku low'],
    ['Translate this title. Then find the race condition in the payment queue and redesign it', 'opus high'],
  ],
  lists: [
    ['1. add login\n2. add signup\n3. add password reset\n4. write tests\n5. deploy', 'opus medium'],
    ['Please do these:\n1. dark mode\n2. bigger font\n3. new icon\n4. footer links', 'opus medium'],
  ],
  hebrew: [
    ['תעשה את זה יותר יפה', 'sonnet medium'],
    ['יש לי בעיה עם הקוד, הוא לא רץ', 'sonnet high'],
    ['תשפר את הביצועים של השאילתה', 'sonnet high'],
    ['אני רוצה לבנות אפליקציה לניהול משימות מאפס', 'opus medium'],
    ['כמה זה 15 אחוז מ-230?', 'haiku low'],
    ['ומה ההבדל ביניהם?', 'haiku low'],
    ['לתקן שגיאת כתיב בכותרת', 'sonnet low'],
    ['תוסיפי דף התחברות, תחברי למסד הנתונים, תכתבי בדיקות ותעלי לאוויר', 'opus medium'],
    ['צריך לשכתב את כל מודול ההתחברות ולהעביר אותו למסד נתונים חדש', 'opus high'],
    ['מה זה אלגוריתם מיון?', 'haiku low'],
    ['תתרגם את המשפט הזה לאנגלית', 'haiku low'],
    ['תשנה את הצבע של הכפתור לכחול', 'sonnet low'],
    ['אפשר להוסיף מצב כהה למסך ההגדרות?', 'sonnet medium'],
    ['הכפתור של ההתחברות לא עובד', 'sonnet high'],
    ['תוסיף כפתור פשוט, בלי ארכיטקטורה מורכבת', 'sonnet medium'],
    ['תתכנן איך לחלק את האפליקציה לשני שירותים', 'opus medium'],
    ['רעיון קל. תמצא את שורש הבעיה בדליפת הזיכרון של השרת', 'opus high'],
    ['תבנה דף נחיתה, תחבר את הטופס, תכתוב בדיקות ותעלה לאוויר', 'opus medium'],
    ['תתקן את ה-race condition ב-payment queue', 'opus high'],
  ],
  arabic: [
    ['ما هي عاصمة فرنسا؟', 'haiku low'],
    ['ما هي الخوارزمية؟ اشرح لي', 'haiku low'],
    ['أضف زر الوضع الداكن إلى الصفحة', 'sonnet medium'],
    ['زر تسجيل الدخول لا يعمل', 'sonnet high'],
    ['ابحث عن السبب الجذري لتسرب الذاكرة في الخادم', 'opus high'],
  ],
  russian: [
    ['Найди причину состояния гонки в очереди платежей и перепроектируй её', 'opus high'],
    ['что такое замыкание в JavaScript?', 'haiku low'],
    ['добавь тёмную тему на страницу настроек', 'sonnet medium'],
    ['кнопка входа не работает', 'sonnet high'],
    ['найди утечку памяти и состояние гонки на сервере', 'opus high'],
  ],
  spanish: [
    ['La aplicación se bloquea a veces después de unas horas y no sabemos por qué. Encuentra el problema y arréglalo', 'opus high'],
    ['¿Cuál es la capital de Francia?', 'haiku low'],
    ['Encuentra la causa raíz de la condición de carrera en la cola de pagos y rediséñala', 'opus high'],
    ['¿qué es un algoritmo?', 'haiku low'],
    ['añade un modo oscuro a la página de ajustes', 'sonnet medium'],
    ['el botón de inicio de sesión no funciona', 'sonnet high'],
    ['encuentra la causa raíz de la fuga de memoria del servidor', 'opus high'],
  ],
  french: [
    ["qu'est-ce que la récursivité ?", 'haiku low'],
    ['ajoute un mode sombre à la page des réglages', 'sonnet medium'],
    ['le bouton de connexion ne marche pas', 'sonnet high'],
    ['trouve la cause profonde de la fuite de mémoire du serveur', 'opus high'],
  ],
  german: [
    ['was ist eine Rekursion?', 'haiku low'],
    ['füge einen dunklen Modus zur Einstellungsseite hinzu', 'sonnet medium'],
    ['der Login-Button funktioniert nicht', 'sonnet high'],
    ['finde das Speicherleck im Server und die Ursache', 'opus high'],
  ],
  portuguese: [
    ['o que é uma closure?', 'haiku low'],
    ['adicione um modo escuro na página de ajustes', 'sonnet medium'],
    ['o botão de login não funciona', 'sonnet high'],
    ['encontre a causa raiz do vazamento de memória no servidor', 'opus high'],
  ],
  'real prompts, reworded from a public set of coding sessions': [
    ["ok now let's commit the changes and create a PR", 'sonnet low'],
    ['Yes, commit this and push', 'sonnet low'],
    ['the export button downloads an empty file', 'sonnet high'],
    ['the logo is not rendered correctly', 'sonnet high'],
    ["Module not found: Can't resolve 'date-fns'", 'sonnet high'],
    ['the voice button says no speech detected', 'sonnet high'],
    ['create a gh issue for "Encrypted token storage"', 'sonnet low'],
    ['what should I work on next?', 'sonnet medium'],
    ['is this implementation complete?', 'sonnet medium'],
    ['what would you improve in this file?', 'sonnet medium'],
    ['brainstorm names for my bakery', 'sonnet low'],
    ['Implement the following plan:\n\n# Plan: security migration\n\nfix the race condition', 'opus medium'],
  ],
  korean: [
    ['로그인 버튼이 작동하지 않아요', 'sonnet high'],
    ['설정 페이지에 다크 모드를 추가해줘', 'sonnet medium'],
    ['클로저가 뭐예요? 설명해 주세요', 'haiku low'],
    ['서버 메모리 누수의 근본 원인을 찾아줘', 'opus high'],
  ],
  'chinese and japanese': [
    ['決済キューの競合状態の根本原因を見つけて、システム全体を再設計してください', 'opus xhigh'],
    ['什么是闭包？请解释', 'haiku low'],
    ['在设置页面添加深色模式', 'sonnet medium'],
    ['登录按钮不能用，报错了', 'sonnet high'],
    ['找出服务器内存泄漏的根本原因', 'opus high'],
    ['クロージャとは何ですか', 'haiku low'],
    ['設定ページにダークモードを追加して', 'sonnet medium'],
    ['ログインボタンが動かない', 'sonnet high'],
    ['サーバーのメモリリークの根本原因を調べて', 'opus high'],
  ],
}

for (const [group, cases] of Object.entries(CASES)) {
  test(`model hint: ${group}`, () => {
    const wrong = []
    for (const [draft, want] of cases) {
      const p = pickModel(draft)
      const got = p ? `${p.model} ${p.effort}` : 'none'
      if (got !== want) wrong.push(`${got}, not ${want}: ${draft.slice(0, 70)}`)
    }
    expect(wrong).toEqual([])
  })
}

test('model hint: says nothing when it cannot tell', () => {
  const wrong = [
    'yes, go ahead please', 'ok continue with it', 'looks good, thanks!', 'כן, תמשיך בבקשה', 'sí, continúa por favor',
    '/model opus and more', 'เพิ่มโหมดมืดในหน้าการตั้งค่า', 'zoek de oorzaak van het geheugenlek',
    '```\nconst a = 1\nconst b = 2\n```',
  ].filter(x => pickModel(x))
  expect(wrong).toEqual([])
  // agreeing and then asking for more is a real task
  expect(pickModel('yes, and also add a dark mode switch')?.model).toBe('sonnet')
})

test('big job: pasted text and everyday words do not count', () => {
  expect(isBigJob('rewrite this email so it is shorter')).toBe(false)
  expect(isBigJob('every time I click save it closes')).toBe(false)
  expect(isBigJob(`why this error?\n\`\`\`\n${'x = 1\n'.repeat(200)}\`\`\``)).toBe(false)
  expect(isBigJob('rewrite the whole app from scratch')).toBe(true)
  expect(isBigJob('update every component to the new theme')).toBe(true)
  expect(isBigJob('תכתוב מחדש את כל הפרויקט')).toBe(true)
})

test('questions and replies are recognised, so they get no "say what done looks like" tip', () => {
  expect(isQuestion('capital of France?')).toBe(false)
  expect(isQuestion('What is the capital of France?')).toBe(true)
  expect(isQuestion('What is this? Add a dark mode')).toBe(false)
  expect(isQuestion('כמה זה 15 אחוז מ-230?')).toBe(true)
  expect(isReply('yes, continue with that')).toBe(true)
  expect(isReply('fix it')).toBe(false)
})

test('a very long draft is judged quickly', () => {
  const t = Date.now()
  for (const x of ['aaaa-'.repeat(2000), 'a/b-c.'.repeat(2000), 'fix the login page of my app '.repeat(400), '修复登录页面'.repeat(1000)]) pickModel(x)
  expect(Date.now() - t < 1000).toBe(true)
})
