// Which model and thinking level fit a prompt draft. Runs on every keystroke, so
// it is word matching only: no model call and no tokens.
//
// Follows Anthropic's guidance (choosing a model, effort), read 2026-12-22: Haiku
// for simple asks, Sonnet for scoped work, Opus for complex work; low for small
// changes, medium for everyday work, high where edge cases matter.
//
// Reads English, Hebrew, Arabic, Russian, Spanish, French, German, Portuguese,
// Chinese, Japanese and Korean. It says nothing about a draft it cannot read.

import type { ModelPick } from '../types'
import { words } from './suggest'

/** Drops Latin accents, so "función" and "funcion" match alike. */
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC')

const START = '(?<![\\p{L}\\p{N}_])'
const END = '(?![\\p{L}\\p{N}_])'

type Terms = {
  /** English and other whole words or phrases. */
  exact: string
  /** Beginnings of Spanish, French, German, Portuguese and Russian words. */
  stems: string
  /** Hebrew and Arabic also match with one-letter prefixes attached (ו, ה, ب, ال...). */
  he: string
  ar: string
  /** Chinese, Japanese and Korean match anywhere: no spaces, or endings glued on. */
  cjk: string
}

const re = ({ exact, stems, he, ar, cjk }: Terms, at = '') =>
  new RegExp(
    fold(`${at}(?:${START}(?:${exact})${END}|${START}(?:${stems})|(?<!\\p{L})[והבלמשכ]{0,3}(?:${he})|(?<!\\p{L})(?:ال|[وفبل]){0,3}(?:${ar}))|${cjk}`),
    'giu',
  )

/** Topics that need deep reasoning by themselves. */
const HARD = re({
  exact:
    "architect(?:s|ure|ural)?|system design|re-?design|re-?architect|design (?:a|an|the) [\\w ]{0,20}(?:system|schema|protocol)|race conditions?|deadlocks?|memory (?:leaks?|corruption)|leaks? memory|root causes?|vulnerabilit(?:y|ies)|security (?:review|audit|holes?|issues?|problems?)|concurren(?:t|cy)|distributed|trade-?offs?|complex|tricky|flaky|intermittent(?:ly)?|(?:can ?not|can'?t|could ?n'?t|unable to) reproduce|data (?:loss|corruption)|seg(?:mentation )?faults?|undefined behaviou?r|borrow checker|zero[- ]downtime|complexe?|complexo|situation de concurrence",
  stems:
    'arquitectura|causa raiz|condicion de carrera|fuga de memoria|complej|vulnerabilidad|redisen|cause profonde|cause racine|fuite de memoire|vulnerabilite|architektur|speicherleck|ursache|komplex|sicherheitslucke|arquitetura|vazamento de memoria|condicao de corrida|архитектур|утеч|гонк|первопричин|сложн|перепроектир|уязвимост',
  he: 'ארכיטקטור|מורכב|שורש הבעיה|דליפ[תה]|תנאי מרוץ|פרצ[תה]|לא מצליח(?:ים|ה)? לשחזר|אי אפשר לשחזר|באג מוזר|תתכנ[ןני]ו? מחדש|תכנן מחדש',
  ar: 'معماري|سبب الجذري|تسرب|معقد|تسابق|ثغر',
  cjk: '架构|根本原因|内存泄漏|竞态|死锁|复杂|漏洞|分布式|重新设计|アーキテクチャ|メモリリーク|競合状態|デッドロック|複雑|脆弱性|再設計|경쟁 상태|데드락|메모리 누수|근본 원인|아키텍처|복잡|취약점|다시 설계|재설계',
})

/** Topics that need care, but are not enough for Opus alone. */
const CAREFUL = re({
  exact:
    "security|performance|optimi[sz](?:e|es|ing|ation)|refactor(?:s|ed|ing)?|restructur(?:e|ing)|migrat(?:e|es|ing|ion|ions)|algorithms?|upgrade (?:the|our|my|from)|scaling|scalab(?:le|ility)|(?:not|n'?t) scale|scale to|edge cases?|latency|investigat(?:e|ing|ion)|(?:figure|find) out why|encrypt(?:ion|ed)?",
  stems:
    'rendimiento|seguridad|algoritmo|refactoriz|migrar|optimiza|securite|algorithme|optimise[rz]|leistung|sicherheit|refaktor|refactore|migrier|optimier|desempenho|seguranca|производительност|безопасност|алгоритм|рефактор|миграц|оптимизир|исследу',
  he: 'ביצועים|אבטח|אלגורית|רפקטור|שכתב|תשכתב|תחקו?ר|לחקור|מקרי קצה|מיגרצי',
  ar: 'أداء|أمان|خوارزمي',
  cjk: '性能|安全|算法|重构|迁移|优化|パフォーマンス|セキュリティ|アルゴリズム|リファクタ|移行|最適化|성능|보안|알고리즘|리팩|마이그레이션|최적화',
})

const BUG = re({
  exact:
    "bugs?|debug(?:s|ging)?|(?<!\\b(?:handle|catch|log|report|lint|format|show|display|validation|validate)(?: the| all| any)? )errors?(?! (?:messages?|handling|logging|reporting|tracking|pages?|states?|boundar\\w+|codes?|text|screens?))|exceptions?|crash(?:es|ed|ing)?|fail(?:s|ed|ing|ures?)?|broken|(?:does|do|did|is|are)(?: not|n'?t) work(?:ing)?|not working|stopped working|slow(?:ly)?(?! down)|freez(?:es?|ing)|hangs|stuck|disappear(?:s|ed|ing)?|what'?s wrong|times? out|(?<!\\b(?:set|change|bump|increase|raise|lower|reduce|add|configure)(?: the| a)?(?: \\w+)? )timeouts?|timed out|out of memory|page is (?:blank|empty)|not (?:being )?(?:rendered|rendering|showing|shown|displayed|saved|saving|loading|loaded|found|updated|updating|appearing)|(?:can ?not|can'?t) (?:resolve|load|connect)|(?:does|do|did|wo)n'?t (?:show|load|render|save|appear|open|close|respond|start|run|compile|build|update)|no [\\w ]{1,20} detected|unresponsive|nothing happens|(?:works?|pass(?:es)?) (?:locally|on my)|off by (?:one|a|\\d+)|goes? blank|(?:returns?|gives?|get(?:ting)?) (?:an? )?[45]\\d\\d|keeps (?!the|a)\\w+ing|(?:shows?|gives?|returns?) (?:the )?wrong|wrong (?:results?|values?|data|order|total)|(?:shows?|returns?|downloads?|gives?|opens?|displays?) (?:me )?(?:an? |the )?(?:empty|blank|wrong|incorrect|corrupted)|regressions?|erro|erros|lent",
  stems:
    'no funciona|no anda|se bloquea|se cuelga|fallo|falla|roto|lento|erreur|ne (?:marche|fonctionne) pas|plante|bogue|fehler|funktioniert (?:\\p{L}+ )?nicht|absturz|sturzt|kaputt|langsam|falha|nao funciona|quebrad|travando|ошибк|не работа|слома|пада|баг|тормоз|медленн',
  he: 'באג|שגיא|נשבר|לא (?:עובד|מגיב|נשמר|נטען|נפתח|נסגר)|קורס|תקוע|איטי|נכשל|נעלמ|לא רץ|בעיה עם|נגמר',
  ar: 'خطأ|لا يعمل|لا تعمل|معطل|بطيء',
  cjk: '错误|报错|不能用|不工作|崩溃|坏了|很慢|失败|エラー|動かない|動作しない|バグ|落ちる|遅い|버그|오류|에러|안 ?돼|안 ?되|작동하지|동작하지|느려|没有(?:保存|显示|反应)|表示されない|保存されない|おかしい',
})

/** "It happens sometimes" plus a symptom is one of the hardest kinds of bug. */
const SOMETIMES = re({
  exact: 'sometimes|randomly|occasionally|at random|once in a while|every now and then|a veces|parfois|manchmal|as vezes|иногда',
  stems: 'aleatoriamente|sporadisch|случайн',
  he: 'לפעמים|מדי פעם|באקראי',
  ar: 'أحيان',
  cjk: '有时|偶尔|随机|時々|たまに|ときどき|가끔|때때로',
})
const ODD = /\b(twice|duplicates?|duplicated|wrong|missing|lost|vanish\w*)\b|פעמיים|כפול/iu

const DOING = re({
  exact:
    'add|build|create|implement|write|fix|update|change|remove|delete|test|deploy|connect|integrate|support|handle|replace|move|make sure|crea|crear|construye|construir|implementa|cambia|quita|conecta|cree|creer|construis|modifie|connecte|implemente|supprime|baue|implementiere|crie|construa|conecte|mude|altere|remova',
  stems:
    'anad|agrega|escrib|arregla|corrig|actualiza|elimina|despleg|ajoute|ecris|deploie|fuge|erstell|schreib|behebe|reparier|andere|entfern|verbinde|aktualisier|adicion|escrev|corrij|conserte|atualiz|добав|созда|напиш|исправ|почин|измен|обнов|удали|подключ|разверн|реализ|построй',
  he: 'ת?ה?וסי?[פף]|תבנ[היו]|לבנות|בנה|תכתו?ב|לכתוב|כתוב|תת?ק[ןנ]|לתקן|תקן|תשנ[היו]|לשנות|תעדכ|לעדכן|תבדו?ק|לבדוק|תיצו?ר|ליצור|תמחק|למחוק|תסיר|להסיר|תחבר|לחבר|תעל[היו]|להעלות|תחלי[ףפ]|להחליף|תעביר|להעביר',
  ar: 'أضف|اضف|أنشئ|انشئ|اكتب|أصلح|اصلح|عدل|احذف|حدث|اربط|انشر|غير',
  cjk: '添加|写|增加|创建|编写|修复|修改|删除|更新|部署|连接|实现|追加|作成|作って|書いて|修正|変更|削除|接続|デプロイ|実装|추가|만들|작성|수정|고쳐|변경|삭제|업데이트|배포|연결|구현|반영|적용',
})

const THING = '(?:apps?|application|project|repo(?:sitory)?|code ?base|site|website|modules?|system|backend|frontend|library|service)'
const BIG = re({
  exact: `(?:whole|entire|full) (?:[\\w-]+ )?${THING}|(?:every|each|all)(?: of)?(?: the| our| my)? (?:[\\w-]+ )?(?:files?|pages?|components?|modules?|screens?|endpoints?|services?)(?! in (?:a|the|this) (?:folder|directory))|from scratch|end[- ]to[- ]end|rewrite (?:the|our|my) (?:[\\w-]+ )?${THING}|(?:convert|port) (?:the|our|my) (?:[\\w-]+ )?${THING}|migrate (?:the|our|my|everything|from|to)|build (?:me )?(?:a|an|the) (?:[\\w-]+ ){0,3}(?:${THING}|platform|api|dashboard|game|tool|clone|saas|extension)|toda la|todo el|todo o|toda a|tout le|toute la`,
  stems:
    'todos los archivos|desde cero|tous les fichiers|de zero|das ganze|die ganze|gesamte|alle dateien|von grund auf|todos os arquivos|do zero|весь проект|все файлы|с нуля|всю? систем',
  he: 'הכל|מאפס|כל ה?(?:קבצים|פרויקט|מודול|אפליקצי|מערכת|אתר|דפים|מסכים|קוד)',
  ar: 'المشروع بالكامل|كل الملفات|من الصفر|المشروع كله',
  cjk: '整个|所有文件|从零|从头|全体|すべて|ゼロから|전체|처음부터|모든 파일',
})

const TYPO = re({
  exact: 'typos?|misspell(?:ed|ing|ings)?|spelling|wording|rename|errata|error tipografico|coquille',
  stems: 'renombra|faute de frappe|renomme|tippfehler|benenne|umbenenn|erro de digitacao|renomei|опечат|переимен',
  he: 'שגיאו?ת כתיב|טעו?ת כתיב|תשנ[היו] את השם',
  ar: 'خطأ إملائي|أعد تسمية',
  cjk: '错别字|拼写|重命名|誤字|リネーム|名前を変更|오타|이름을 바꿔',
})
const TWEAK = re({
  exact:
    '(?:bump|set|change)[^.\\n]{0,40} version|(?:change|set|make|update|bump|hide|swap)[^.\\n]{0,40} (?:colou?rs?|padding|margin|fonts?|icon|label|title|text|bigger|smaller|width|height)',
  stems:
    'cambia[^.\\n]{0,30}(?:color|texto|titulo|tamano)|change[^.\\n]{0,30}(?:couleur|texte|titre|taille)|andere[^.\\n]{0,30}(?:farbe|text|titel|grosse)|(?:mude|altere)[^.\\n]{0,30}(?:cor|texto|titulo|tamanho)|(?:измен|поменя)[^.\\n]{0,30}(?:цвет|текст|размер|заголов)',
  he: '(?:תשנ[היו]|לשנות)[^.\\n]{0,30}(?:צבע|טקסט|כותרת|גודל|גופן|פונט)',
  ar: 'غير[^.\\n]{0,30}(?:لون|نص|عنوان|حجم)',
  cjk: '(?:颜色|标题|文字)(?:改|换)|(?:修改|更改|改)[^。\\n]{0,8}(?:颜色|标题|文字)|(?:色|タイトル|文字|サイズ)を(?:変更|変えて)|(?:색|제목|글자|크기)[^\\n]{0,6}(?:변경|바꿔)',
})

/** Openers that ask for an answer, not for work. */
const QUESTION = re(
  {
    exact:
      "what(?:'?s)?|which|where(?:'?s)?|when|who(?:se)?|why|how (?:do|does|did|to|is|are|can|many|much|long|old|far|come)|is|are|was|does|did|do (?:i|you|we|they)|can i|explain|define|tell me|give me an example|show me how|list|que|quien|donde|cuando|cuanto|cual|como|por que|explica|qui|ou|quand|combien|comment|pourquoi|quel(?:le)?|explique|c'?est quoi|was|wer|wo|wann|wie|warum|welche[rs]?|o que|quem|onde|quando|quanto|qual|что|кто|где|когда|сколько|как|почему|как(?:ой|ая|ое|ие)",
    stems: "qu'est|(?:mir |das |es )*erklar|объясни",
    he: `(?:מה|מי|איך|איפה|מתי|כמה|למה|מדוע|האם)${END}|תסביר|הסבר`,
    ar: `(?:ما|ماذا|من هو|أين|متى|كم|كيف|لماذا|هل)${END}|اشرح`,
    cjk: '什么|多少|哪里|谁|为什么|怎么|解释|吗$|何です|とは|ですか|教えて|いくら|どこ|説明|무엇|뭐|어떻게|어디|언제|누구|왜|설명|인가요|나요$',
  },
  '^',
)
/** "What is a deadlock?" is quick. The same topic in the person's own code is not. */
const OWN = /\b(my|our|best|better|good|right|should|code|codebase|repo|project|app|server|this|these|mi|mon|mein|meu)\b|שלי|שלנו|בקוד|הזה|мо[йие]|我的|我们/iu
const REPO = /\b(repo|codebase|our code|my code|this code|this project|(?:this|the|these) (?:branch|pr|changes|implementation|session|plan|findings))\b|בקוד|בפרויקט/iu
/** Questions that ask for a judgement need more than a quick answer. */
const JUDGE = /\b(think|should|would you|improve|complete|correct|worth|ready|confident|valid|enough|better way|next)\b|מה דעתך|כדאי|לשפר/iu
const DEFINITION = /^(what(?:'?s| is| are) (?:a|an)\b|explain what|define)/iu

/** Text work on something the person gives: the text itself is not the task. */
const TEXT = re(
  {
    exact: 'translate|summari[sz]e|proofread|tl;?dr',
    stems: 'traduc|traduz|tradui|resum|ubersetz|fasse|перевед|резюмир',
    he: 'ת?ת?תרג[םמ]|לתרגם|ת?סכ[םמ]|לסכם',
    ar: 'ترجم|لخص',
    cjk: '翻译|总结|翻訳|要約|번역|요약',
  },
  '^',
)
const WRITING = /\b(write|draft|compose|rewrite|polish|shorten)\b[^.\n]{0,30}\b(emails?|posts?|tweet|letter|reply|bio|announcement|caption|story|poem|blog|cv|resume|article|essay|speech)\b|(?:תכתו?ב|תנסח|לנסח)[^.\n]{0,20}(?:מייל|פוסט|מכתב|הודעה|מאמר|תגובה)/iu
const PRODUCT = /\b(app|site|website|ui|interface|components?|files?|pages?|strings|repo|project)\b|אפליקציה|האתר|ממשק/iu

const PLANNING = re({
  exact:
    "brainstorm(?:ing)?|(?<=^|[.!?,\\n] ?|then |please )plan|(?:make|write|come up with|need) a plan|roadmap|pros and cons|should (?:we|i) (?:use|choose|pick|go with|switch)|which (?:approach|framework|stack|design)|(?:market|competitive|competitor|cost) (?:analysis|research)|business plan|white ?paper|literature review|\\d+,?000[- ]words?|(?:review|draft|write) [\\w ]{0,20}contract|plane",
  stems: 'planifi|lluvia de ideas|ventajas y desventajas|vor- und nachteile|planej|спланир|составь план|плюсы и минусы',
  he: 'תתכנ|לתכנן|תכנן|סיעור מוחות|יתרונות וחסרונות|מה עדיף|ניתוח שוק',
  ar: 'خطط|ضع خطة|مزايا وعيوب',
  cjk: '规划|制定计划|优缺点|头脑风暴|計画を|ブレスト|メリットとデメリット|계획|기획|장단점',
})
const REVIEW = re({
  exact: "code review|(?<=^|[.!?,\\n] ?|then |and |please )(?:review|audit|double-?check) (?:this|my|the|our|these)|revisa|relis|revise",
  stems: 'проверь код|uberprufe',
  he: 'תעבו?ר על ה?קוד|סקירת קוד|קוד רוויו',
  ar: 'راجع',
  cjk: '审查|代码审核|レビュー|리뷰|검토',
})
const COMMAND = re(
  {
    exact: 'commit|push|pull|run|merge|install|restart|rebase|open (?:a |the )?(?:pr|pull request)|ejecuta|lance|execute|rode|fuhre|starte',
    stems: 'запусти',
    he: 'תריצ|תריץ|תדחו?[ףפ]|תעש[היו] קומיט|תתקינ|תתקין',
    ar: 'شغل',
    cjk: '运行|実行して|커밋|푸시|머지|プッシュ|コミット|提交|推送',
  },
  '^',
)

/** Git and GitHub steps, wherever they are in a short ask. */
const GIT = /\b(?:commit|push)\b|\b(?:create|open|make|update|merge|submit)\b[^.\n]{0,20}\b(?:prs?|pull requests?|branch|gh issue|github issue)\b|(?:תפתח|תעשה|תיצור)[^.\n]{0,10}(?:PR|קומיט|בראנץ)/iu

/** Greetings and politeness before the real ask. */
const POLITE =
  /^(?:hi|hey|hello|please|pls|can you|could you|would you|will you|i (?:want|need) you to|i'd like you to|just|let'?s|now|then|so|also|and|por favor|hola|puedes|bonjour|salut|s'il (?:te|vous) plait|peux-tu|pouvez-vous|bitte|hallo|kannst du|konnen sie|ola|voce pode|pode|привет|пожалуиста|можешь|בבקשה|היי|שלום|אפשר|תוכלי?|את[הי]? יכולה?|אני רוצה ש|من فضلك|مرحبا|هل يمكنك|请|你好|帮我)(?![\p{Script=Latin}\p{Script=Cyrillic}])[\s,.!:]*/iu
/** Answers to Claude's last message: the model in use is already the right one. */
const REPLY =
  /^(?:yes|yep|yeah|yup|ok(?:ay)?|sure|go(?: ahead| on)?|continue|keep going|do it|proceed|next|thanks?(?: you)?|looks good|lgtm|perfect|great|good|nice|cool|awesome|nah|alright|approved?|no thanks|si|vale|claro|continua|sigue|gracias|oui|d'accord|continue[rz]?|merci|ja|weiter|mach weiter|danke|sim|obrigad[oa]|да|хорошо|продолжаи|спасибо|כן|אוקיי?|סבבה|מעולה|יאללה|תמשיכ?י?ך?|תודה|קדימה|نعم|حسنا|استمر|تابع|شكرا|好的?|是的?|继续|谢谢|はい|続けて|ありがとう)(?![\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Hebrew}\p{Script=Arabic}])[\s,.!:。，、]*/iu

const NOT =
  /(?<![\p{L}])(?:(?<!does |do |did )not|(?:do not|don'?t|no|without|never|nothing|avoid|skip|isn'?t|sin|nada|sans|pas de|ohne|kein\p{L}*|sem|без|не)|בלי|ללא|לא|אל|شيء غير|بدون|لا)(?! (?:sure|know|idea|understand|clear|יודע|בטוח|מבינ?|ברור))\s+(?:[\p{L}'-]+\s+){0,2}[והבלמשכ]{0,2}$|(?:不要|不用|不需要|无需)[^，。\s]{0,4}$/iu

/** The different matches in a text, leaving out those the person ruled out ("no refactor", "בלי"). */
export function hits(text: string, term: RegExp): number {
  const found = new Set<string>()
  for (const m of text.matchAll(term)) if (!NOT.test(text.slice(Math.max(0, m.index - 40), m.index))) found.add(m[0].toLowerCase())
  return found.size
}

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu
const READABLE = /[\p{Script=Latin}\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Cyrillic}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu
/** Small words that show the draft is in a language it reads. */
const FAMILIAR = re({
  exact:
    'the|to|an|and|of|for|i|me|you|we|my|with|on|show|put|when|this|that|it|make|need|want|help|el|los|las|una|por|para|le|les|des|une|du|est|der|das|und|ein|eine|fur|nicht|uma|os|nao|и|в|на|не|мне|для|с',
  stems: 'пожалуиста',
  he: `(?:את|של|זה|עם|על|לי|יש|יותר|אני)${END}`,
  ar: `(?:في|من|إلى|على|هذا|هذه)${END}`,
  cjk: '我|的|这|把|を|に|して|을|를|해줘|해 줘|주세요',
})

const WRITTEN_PLAN = /^(?:implement|execute|build) (?:the following|this|the attached) plan\b/i
const PASTED_ERROR = /traceback|^\s*(?:[\w.]*(?:error|exception))\b.*:|^\s+at .+:\d+/im
const PASTED_LINE = /^(?:\s*(?:at .+[:(]|File "|>|Traceback|[\w.]*(?:Error|Exception)\b.*:|\d{4}-\d\d-\d\d|\[\d)|(?: {4,}|\t)(?![-*•\d])).*$/gm

/** The person's own words: pasted code, logs, quotes, links and file names say nothing about difficulty. */
export const ownWords = (draft: string) =>
  fold(
    draft
      .replace(/[’‘]/g, "'")
      .replace(/```[\s\S]*?(?:```|$)/g, ' ')
      .replace(PASTED_LINE, '')
      .replace(/`[^`\n]*`|"[^"\n]{3,}"|\[(?:image|pasted)[^\]]*\]|https?:\/\/\S+|(?<![\w@.\\/-])(?:[\w@.-]*[\\/])+[\w@.-]+\.\w+|(?<![\w-])[\w-]+\.[a-z]{1,4}\b(?!\s+[A-Z])/g, ' '),
  ).trim()

const strip = (text: string, opener: RegExp) => {
  let t = text.replace(/^[\s¿¡"'([]+/, '')
  for (let next = t.replace(opener, ''); next !== t; next = t.replace(opener, '')) t = next
  return t
}

const sentences = (text: string) => text.split(/[.!?؟]+(?:\s+|$)|[。？！\n]+/).map(s => strip(s, POLITE)).filter(Boolean)

/** Words that carry meaning; two Chinese, Japanese or Korean characters count as one. */
export const sizeOf = (text: string) => words(text.replace(CJK, ' ')).length + (text.match(CJK)?.length ?? 0) / 2

/** Whether a draft only answers Claude's last message ("yes, continue"). */
export function isReply(draft: string): boolean {
  const text = strip(ownWords(draft), POLITE)
  const rest = strip(text, REPLY)
  return rest !== text && !hits(rest, DOING) && !GIT.test(rest) && rest.search(COMMAND) < 0 && sizeOf(strip(rest, POLITE)) <= 2
}

/** Whether every sentence only asks for an answer. */
export function isQuestion(draft: string): boolean {
  const all = sentences(ownWords(draft))
  return all.length > 0 && all.every(s => s.search(QUESTION) >= 0)
}

/** Whether a draft is only a git or shell step ("commit and push"). */
export function isCommand(draft: string): boolean {
  const text = strip(strip(strip(ownWords(draft), POLITE), REPLY), POLITE)
  return sizeOf(text) < 14 && hits(text, DOING) <= 1 && !hits(text, BUG) && (GIT.test(text) || text.search(COMMAND) >= 0)
}

/** The kind of task a draft describes, for the tips. */
export function readKind(draft: string) {
  const text = strip(ownWords(draft), POLITE)
  return {
    isBug: PASTED_ERROR.test(draft) || hits(text, BUG) > 0,
    isReview: hits(text, REVIEW) > 0,
    isBig: isBigJob(draft),
    isSmall: sizeOf(text) < 14 && (hits(text, TYPO) > 0 || hits(text, TWEAK) > 0),
    isText: text.search(TEXT) >= 0,
    isWriting: WRITING.test(text),
    doing: DOING,
  }
}

/** Whether a draft reads like a long job (many turns and tokens). */
export function isBigJob(draft: string): boolean {
  const text = ownWords(draft)
  return hits(text, BIG) > 0 || text.length + (text.match(CJK)?.length ?? 0) > 900
}

const pick = (model: ModelPick['model'], effort: ModelPick['effort'], why: string): ModelPick => ({ model, effort, why })

/**
 * A model and thinking level that fit a draft. The whole text is scored, so an
 * easy opening does not hide a hard task, and one hard word in a small ask does
 * not make it hard. Undefined when the draft is too short, a reply, or in a
 * language it cannot read.
 */
export function pickModel(draft: string): ModelPick | undefined {
  const raw = draft.trim()
  if (raw.startsWith('/') || raw.length + (raw.match(CJK)?.length ?? 0) < 12) return undefined
  const hasError = PASTED_ERROR.test(raw)
  if (isReply(raw)) return undefined
  let text = strip(strip(strip(ownWords(raw), POLITE), REPLY), POLITE)
  const letters = text.match(/\p{L}/gu)?.length ?? 0
  if (!letters) return hasError ? pick('sonnet', 'high', 'bug fix') : undefined
  if ((text.match(READABLE)?.length ?? 0) < letters / 2) return undefined

  // "Translate this: <text>" is judged by the ask, not by the text that follows.
  // A document pasted on its own has no ask to judge; a written plan is several steps, not deep thought.
  if (/^#{1,6} /.test(raw)) return undefined
  if (WRITTEN_PLAN.test(text)) return pick('opus', 'medium', 'several steps')
  const isText = text.search(TEXT) >= 0
  if (isText || WRITING.test(text.slice(0, 80))) text = text.split(/:\s|\n/)[0]!

  const n = sizeOf(text)
  const hard = hits(text, HARD)
  const careful = hits(text, CAREFUL)
  const isBug = hasError || hits(text, BUG) > 0
  const doing = hits(text, DOING)
  const steps = Math.max(doing, text.match(/^\s*(?:\d+[.)]|[-*•])\s+/gm)?.length ?? 0)
  const isRandomBug = hits(text, SOMETIMES) > 0 && (isBug || ODD.test(text) || !doing)
  const isBig = isBigJob(text)
  const deep = hard + (isRandomBug ? 1 : 0)

  if (isText && !deep && !doing && !isBig && !PRODUCT.test(text)) return pick('haiku', 'low', 'quick text task')
  const isOwn = deep + careful ? OWN.test(text) || deep + careful > 1 || n > 8 : REPO.test(text)
  if (isQuestion(text) && !doing && !isOwn && !JUDGE.test(text) && n < 20 && (!isBug || DEFINITION.test(text))) return pick('haiku', 'low', 'quick question')

  const score = Math.min(3, deep && deep + 1) + Math.min(1, careful) + (isBig ? 2 : 0) + (steps >= 4 ? 2 : steps >= 3 ? 1 : 0) + (n >= 40 ? 1 : 0)
  if (score >= 4 && deep && isBig) return pick('opus', 'xhigh', 'long, hard job')
  if (score >= 2 && deep + careful) return pick('opus', 'high', 'needs deep reasoning')
  if (score >= 2) return pick('opus', 'medium', 'several steps')
  if (hits(text, PLANNING)) {
    // Naming a shop is not planning a system.
    return /brainstorm|סיעור/i.test(text) && /\b(names?|titles?|slogans?|gifts?)\b|שמות|שם ל/i.test(text)
      ? pick('sonnet', 'low', 'light brainstorming')
      : pick('opus', 'medium', 'planning and analysis')
  }

  const isSmall = n < 14 && doing <= 2
  if (isSmall && hits(text, TYPO)) return pick('sonnet', 'low', 'small change')
  if (hits(text, REVIEW)) return pick('sonnet', 'high', 'review')
  if (isBug) return pick('sonnet', 'high', 'bug fix')
  if (careful) return pick('sonnet', 'high', 'needs care')
  if (isSmall && hits(text, TWEAK)) return pick('sonnet', 'low', 'small change')
  if (isSmall && doing <= 1 && (text.search(COMMAND) >= 0 || GIT.test(text))) return pick('sonnet', 'low', 'routine step')
  if (WRITING.test(text)) return pick('sonnet', 'medium', 'writing')
  // Nothing matched and no familiar word: probably a language it does not know.
  if (!doing && text.search(FAMILIAR) < 0 && !isQuestion(text)) return undefined
  return pick('sonnet', 'medium', 'everyday task')
}
