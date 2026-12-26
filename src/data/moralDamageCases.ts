/**
 * Моральный вред: решения судов РК, госпошлина и расчёт. Общие данные калькулятора и разбора на странице.
 *
 * Закон сумм не называет (ГК ст. 951–952, НП ВС № 7 от 27.11.2015), поэтому ориентир — реальные решения: 100 дел,
 * о которых суды и СМИ сообщили в 2023–2026 годах (96 — с января 2024). Собрано 26.12.2026, каждая сумма сверена со статьёй
 * по ссылке. awarded — тенге на ОДНОГО истца («по 3 млн каждому ребёнку» → 3 млн), только моральный вред: без лечения,
 * похорон и юриста. claimed — сколько просили, если известно. Медиации и добровольные выплаты не включены, отменённое
 * кассацией решение на 25 млн ₸ (Алматы, 10.2026) — тоже. Выборка — то, что попало в новости, а не статистика судов.
 *
 * Нормы прочитаны 25–26.12.2026 на old.adilet.zan.kz:
 * - НК (K2500000214): ст. 665 п. 1 пп. 7 (0,5 МРП) и пп. 15 (1% от суммы иска о порочащих сведениях), ст. 668 пп. 1, 5, 20
 *   (без пошлины: трудовые, вред здоровью и смерть кормильца, незаконное осуждение, стража, административный арест);
 *   ст. 400 п. 1 пп. 14 и ст. 436 пп. 9 — от ИПН освобождён вред жизни и здоровью «за исключением морального вреда»;
 *   ст. 363 — 10%; КГД в 2020 году разъяснял то же по старому кодексу (dialog.egov.kz, вопрос 622850);
 * - УПК ст. 167 ч. 3 — гражданский иск в уголовном деле без пошлины; ГПК ст. 113 п. 1 — юрист, не больше 300 МРП;
 * - Закон о Фонде компенсации потерпевшим (Z1800000131), ст. 6–7: 30, 40 и 50 МРП.
 */
export const MORAL_CATEGORIES = [
  'light', 'medium', 'severe', 'death', 'medical', 'labor', 'honor', 'photo', 'consumer', 'adminArrest', 'criminal',
] as const;
export type MoralCategory = (typeof MORAL_CATEGORIES)[number];

export interface MoralCase {
  category: MoralCategory;
  /** ГГГГ-ММ публикации */
  date: string;
  claimed?: number;
  awarded: number;
  ru: string;
  kk: string;
  url: string;
}

/** ⚠️ Rollover: МРП года. В ветке rollover-2027 — из budgetConstants.ts. */
export const MRP = 4325;

type Row = [date: string, claimed: number, awarded: number, ru: string, kk: string, url: string];

// Суммы — в тысячах тенге, 0 — сколько просили, неизвестно
const ROWS: Record<MoralCategory, Row[]> = {
  light: [
    ['2026-12', 0, 200, 'Актюбинская область: вред здоровью после похода в кафе', 'Ақтөбе облысы: кафеден кейінгі денсаулыққа зиян',
      'https://www.nur.kz/society/2464529-kazahstanka-otsudila-kompensaciyu-posle-pohoda-v-kafe/'],
    ['2026-12', 10_000, 250, 'Срочник получил травму в воинской части', 'Мерзімді қызметші әскери бөлімде жарақат алған',
      'https://www.nur.kz/incident/crime/2468774-vyshedshiy-iz-komy-srochnik-ne-smog-vzyskat-10-mln-tenge-s-minoborony-i-voinskih-chastey-v-kazahstane/'],
    ['2026-09', 10_000, 500, 'Экибастуз: студент ударил девочку в реабилитационном центре', 'Екібастұз: студент оңалту орталығында қызды ұрған',
      'https://www.nur.kz/incident/crime/2424960-udaril-devochku-v-reabilitacionnom-centre-sud-vynes-prigovor-studentu-iz-ekibastuza-video/'],
    ['2026-05', 0, 314, 'Астана: драка подростков, платят родители', 'Астана: жасөспірімдер төбелесі, ата-анасы төлейді',
      'https://kazpravda.kz/n/draka-mezhdu-podrostkami-sud-obyazal-vyplatit-kompensatsiyu-moralnogo-vreda/'],
    ['2025-09', 0, 95, 'Костанай: женщину покусала собака', 'Қостанай: әйелді ит қапқан',
      'https://www.nur.kz/society/2289864-kazahstanka-poluchit-kompensaciyu-za-napadenie-sobaki/'],
    ['2025-09', 0, 500, 'Кызылорда: пешехода сбили на «зебре»', 'Қызылорда: жаяу адамды «зебрада» қаққан',
      'https://www.nur.kz/incident/road-accident/2285511-kyzylordinec-otsudil-million-posle-dtp-v-kotorom-byl-razbit-telefon-podarennyy-tetey/'],
    ['2025-02', 3000, 350, 'Астана: травма головы в детском саду', 'Астана: балабақшадағы бас жарақаты',
      'https://www.zakon.kz/obshestvo/6467374-rebenok-poluchil-travmu-golovy-v-detsadu-v-astane-roditeli-otsudili-moralnyy-ushcherb.html'],
    ['2024-12', 1500, 200, 'Область Улытау: собака покусала мальчика', 'Ұлытау облысы: ит баланы қапқан',
      'https://rus.azattyq-ruhy.kz/society/77923-sobaka-pokusala-malchika-v-oblasti-ulytau-ee-khoziain-vyplatit-200-tysiach-tenge'],
    ['2024-02', 800, 50, 'Тараз: женская драка', 'Тараз: әйелдер төбелесі',
      'https://www.nur.kz/incident/crime/2063547-mat-troih-detey-nakazali-za-draku-v-taraze/'],
  ],
  medium: [
    ['2026-05', 0, 500, 'Петропавловск: перелом ноги из-за ямы, платит акимат', 'Петропавл: шұңқырдан аяғы сынған, әкімдік төлейді',
      'https://tengrinews.kz/kazakhstan_news/kazahstanka-otsudila-akimata-polmilliona-tenge-pereloma-nogi-599756/'],
    ['2026-04', 0, 750, 'Павлодар: алабай покусал доставщика', 'Павлодар: алабай жеткізушіні қапқан',
      'https://rus.azattyq-ruhy.kz/zakon-i-poriadok/107252-alabai-pokusal-dostavshchika-v-pavlodare-khoziain-sobaki-zaiavil-o-nevinovnosti'],
    ['2025-12', 0, 100, 'Астана: водитель наехал на ногу пешехода', 'Астана: жүргізуші жаяу адамның аяғын басып кеткен',
      'https://www.nur.kz/incident/crime/2324045-ostavili-bez-pomoshchi-sud-vynes-prigovor-naehavshemu-na-nogu-cheloveka-voditelyu-v-astane/'],
    ['2025-12', 1500, 300, 'Астана: школьник избил одноклассницу, перелом', 'Астана: оқушы сыныптасын соққыға жыққан, сынық',
      'https://www.nur.kz/incident/crime/2318459-shkolnik-izbil-odnoklassnicu-v-astane-ego-roditeli-zaplatyat-300-tysyach-tenge/'],
    ['2025-12', 1500, 500, 'Шахтинск: травма ребёнка в детском саду', 'Шахтинск: балабақшадағы бала жарақаты',
      'https://www.nur.kz/society/2317004-polnyy-rot-krovi-detsad-v-shahtinske-obyazali-vyplatit-500-tys-tenge-za-travmu-rebenka/'],
    ['2024-08', 5000, 2000, 'Караганда: избит водитель скорой помощи', 'Қарағанды: жедел жәрдем жүргізушісі соққыға жығылған',
      'https://www.zakon.kz/sobytiia/6446060-obidchika-voditelya-skoroy-lishili-svobody-v-karagande.html'],
  ],
  severe: [
    ['2026-12', 20_000, 7000, 'Павлодарская область: рабочий потерял ногу, III группа', 'Павлодар облысы: жұмысшы аяғынан айырылған, III топ',
      'https://www.nur.kz/incident/accident/2466484-20-mln-tenge-potreboval-za-poteryannuyu-nogu-pavlodarec/'],
    ['2026-11', 7000, 3000, 'Актобе: подростка сбил пьяный водитель', 'Ақтөбе: жасөспірімді мас жүргізуші қаққан',
      'https://www.zakon.kz/obshestvo/6537527-pyanyy-kazakhstanets-poekhal-za-pivom-sbil-detey-i-obrugal-ikh-za-eto.html'],
    ['2026-11', 10_000, 4000, 'Павлодар: на работе ампутирован палец ноги', 'Павлодар: жұмыста аяқ бармағынан айырылған',
      'https://www.zakon.kz/obshestvo/6537501-pokalechennyy-na-rabote-kazakhstanets-poshel-v-sud-protiv-svoego-rabotodatelya.html'],
    ['2026-10', 60_000, 10_000, 'Уральск: ребёнок попал в ДТП с КамАЗом, I группа', 'Орал: бала КамАЗ-бен ЖКО-ға түскен, I топ',
      'https://www.nur.kz/incident/road-accident/2445753-10-mln-tenge-v-kachestve-kompensacii-moralnogo-vreda-rebenku-vzyskali-v-uralske/'],
    ['2026-10', 10_000, 7000, 'Актау: рабочий упал с высоты', 'Ақтау: жұмысшы биіктен құлаған',
      'https://www.nur.kz/incident/accident/2440114-kazahstanec-otsudil-7-mln-tenge-posle-padeniya-s-vysoty/'],
    ['2026-09', 0, 4000, 'Область Абай: горняк, III группа', 'Абай облысы: кенші, III топ',
      'https://kazpravda.kz/n/postradavshiy-na-rudnike-gornyak-otsudil-4-mln-tenge-v-oblasti-abay/'],
    ['2026-08', 0, 10_000, 'Актобе: травма на работе, II группа', 'Ақтөбе: жұмыстағы жарақат, II топ',
      'https://www.nur.kz/incident/accident/2413628-aktyubincu-vyplatyat-na-rabote-bolee-10-mln-tenge/'],
    ['2026-06', 0, 1000, 'Костанай: водитель мопеда пострадал в ДТП', 'Қостанай: мопед жүргізушісі ЖКО-да зардап шеккен',
      'https://www.nur.kz/incident/road-accident/2393353-okolo-2-mln-tenge-vyplatyat-voditelyu-mopeda-posle-dtp-v-kostanae/'],
    ['2026-01', 0, 3000, 'Акмолинская область: перелом шеи на работе, III группа', 'Ақмола облысы: жұмыста мойын сынған, III топ',
      'https://www.nur.kz/society/2331738-akmolinec-slomal-sheyu-na-rabote/'],
    ['2026-01', 0, 2000, 'Костанай: рабочего завалило тонной муки', 'Қостанай: жұмысшыны бір тонна ұн басып қалған',
      'https://www.zakon.kz/obshestvo/6503637-2-mln-tenge-poluchit-rabochiy-za-to-chto-ostalsya-pod-tonnoy-muki-v-kostanae.html'],
    ['2025-07', 0, 5000, 'Экибастуз: рабочий потерял зрение на глазу, III группа', 'Екібастұз: жұмысшы көзінен айырылған, III топ',
      'https://rus.azattyq-ruhy.kz/society/89349-bogatyr-komir-vyplatit-5-mln-tenge-rabochemu-za-poteriu-zreniia'],
    ['2024-11', 0, 10_000, 'Жамбылская область: на женщину упала крыша, инвалидность', 'Жамбыл облысы: әйелдің үстіне шатыр құлаған, мүгедектік',
      'https://www.lada.kz/kazakhstan-news/131072-kazpochta-zaplatit-zhenshchine-18-5-mln-tenge-iz-za-upavshei-kryshi.html'],
    ['2024-07', 5000, 5000, 'Актобе: шахтёр, III группа', 'Ақтөбе: шахтер, III топ',
      'https://www.nur.kz/society/2142052-aktyubinec-otsudil-u-rabotodatelya-5-mln-tenge/'],
  ],
  death: [
    ['2026-12', 0, 5000, 'СКО: каждому из четырёх родных рабочих, погибших на канализационной станции', 'СҚО: кәріз станциясында қаза тапқан жұмысшылардың төрт туысының әрқайсысына',
      'https://informburo.kz/novosti/rukovoditeli-predpriiatiia-lisilis-svobody-posle-gibeli-dvux-rabocix-na-kanalizacionnoi-stancii-v-sko'],
    ['2026-12', 0, 10_000, 'Запад Казахстана: родным 10-летней девочки, сбитой на дороге', 'Батыс Қазақстан: жолда қағылған 10 жасар қыздың туыстарына',
      'https://www.zakon.kz/proisshestviia/6543233-gibel-10letney-kati-na-doroge-sud-vynes-prigovor-po-gromkomu-delu-na-zapade-kazakhstana.html'],
    ['2026-08', 100_000, 10_000, 'Алматы: отцу погибшей в ДТП, водитель был пьян', 'Алматы: ЖКО-да қаза тапқан қыздың әкесіне, жүргізуші мас болған',
      'https://tengrinews.kz/kazakhstan_news/apellyatsiya-delu-aleksandra-paka-smertelnom-dtp-reshil-sud-605611/'],
    ['2026-07', 0, 4000, 'Уральск: сыну, врачи приняли больного за пьяного', 'Орал: ұлына, дәрігерлер науқасты мас деп ойлаған',
      'https://www.zakon.kz/sobytiia/6526363-pozhiloy-kazakhstanets-umer-posle-togo-kak-vrachi-prinyali-ego-za-pyanogo.html'],
    ['2026-07', 10_000, 700, 'ЗКО: каждому из родных, врачи не распознали рак', 'БҚО: туыстарының әрқайсысына, дәрігерлер қатерлі ісікті анықтамаған',
      'https://www.zakon.kz/sobytiia/6526130-rak-prinyali-za-obychnoe-nedomoganie-oshibka-vrachey-stoila-kazakhstantsu-zhizni.html'],
    ['2026-05', 0, 3000, 'Караганда: семье нападавшего, превышение самообороны', 'Қарағанды: шабуылдаушының отбасына, қажетті қорғаныс шегінен асу',
      'https://www.nur.kz/incident/crime/2373099-protknul-ruku-kazahstanku-obyazali-vyplatit-4-mln-tenge-seme-napavshego-na-nee-s-nozhom-muzhchiny/'],
    ['2026-02', 0, 2000, 'Павлодарская область: сыну водителя, погибшего в Майкаине', 'Павлодар облысы: Майқайыңда қаза тапқан жүргізушінің ұлына',
      'https://www.zakon.kz/obshestvo/6507871-syn-pogibshego-na-maykaine-voditelya-otsudil-dva-milliona-tenge.html'],
    ['2026-02', 100_000, 20_000, 'Шымкент: матери убитой женщины, апелляция повысила сумму', 'Шымкент: өлтірілген әйелдің анасына, апелляция соманы көтерген',
      'https://informburo.kz/novosti/sud-v-symkente-peresmotrel-prigovor-skolniku-priznannomu-vinovnym-v-ubiistve-zenshhiny'],
    ['2026-01', 0, 10_000, 'Тараз: родным школьника, погибшего в драке', 'Тараз: төбелесте қаза тапқан оқушының туыстарына',
      'https://kazpravda.kz/n/sud-vynes-prigovor-po-delu-o-smertelnoy-drake-shkolnikov/'],
    ['2026-01', 100_000, 20_000, 'Область Жетысу: родным женщины, убитой мужем', 'Жетісу облысы: күйеуі өлтірген әйелдің туыстарына',
      'https://www.zakon.kz/obshestvo/6503819-zhestokoe-ubiystvo-ayzat-dzhumanovoy-sud-vynes-prigovor-muzhu.html'],
    ['2025-11', 0, 10_000, 'Семей: родным рабочего, погибшего на работе', 'Семей: жұмыста қаза тапқан жұмысшының туыстарына',
      'https://informburo.kz/novosti/dvux-celovek-osudili-po-delu-o-gibeli-rabocego-v-semee-i-osvobodili-po-amnistii'],
    ['2025-11', 0, 5000, 'Матери 16-летнего подростка, вина трёх больниц', '16 жастағы жасөспірімнің анасына, үш аурухананың кінәсі',
      'https://www.zakon.kz/obshestvo/6496811-kazakhstanka-otsudila-u-trekh-bolnits-5-mln-za-smert-16letnego-syna.html'],
    ['2025-09', 0, 3000, 'ВКО: каждому ребёнку погибшего на работе', 'ШҚО: жұмыста қаза тапқан адамның әр баласына',
      'https://www.nur.kz/society/2291400-vdova-poluchila-8-mln-tenge-eshche-11-mln-vyplatyat-detyam-i-sestram-pogibshego-kazahstanca/'],
    ['2025-05', 0, 10_000, 'Актобе: каждому из двух истцов, работники погибли в ДТП', 'Ақтөбе: екі талапкердің әрқайсысына, қызметкерлер ЖКО-да қаза тапқан',
      'https://www.nur.kz/incident/road-accident/2244501-bolee-20-mln-tenge-zaplatit-rabotodatel-za-smert-sotrudnikov-v-aktyubinskoy-oblasti/'],
    ['2025-02', 0, 5000, 'Акмолинская область: брату, сестра умерла в больнице', 'Ақмола облысы: ауруханада қайтыс болған әйелдің бауырына',
      'https://kazpravda.kz/n/bolnica-vyplatit-bratu-umershey-5-mln-tenge-v-akmolinskoy-oblasti/'],
    ['2025-01', 0, 11_000, 'Жамбылская область: матери подростка, избитого в школе', 'Жамбыл облысы: мектепте соққыға жығылған жасөспірімнің анасына',
      'https://tengrinews.kz/kazakhstan_news/smert-shkolnom-tualete-mat-pogibshego-podrostka-nedovolna-559835/'],
    ['2024-08', 10_000, 5000, 'Павлодар: дочери, больницы плохо лечили отца', 'Павлодар: қызына, ауруханалар әкесін дұрыс емдемеген',
      'https://tengrinews.kz/kazakhstan_news/doch-umershego-patsienta-poluchila-5-millionov-moralnoy-545335/'],
    ['2024-06', 0, 4000, 'Уральск: сыну, две больницы ошиблись с диагнозом матери', 'Орал: ұлына, екі аурухана анасының диагнозында қателескен',
      'https://kazpravda.kz/n/syn-posle-smerti-materi-nakazal-medikov-za-postavlennyy-ey-nevernyy-diagnoz-v-uralske/'],
    ['2024-05', 0, 6000, 'Кызылорда: жене с тремя детьми, муж погиб на месторождении', 'Қызылорда: үш баласы бар әйеліне, күйеуі кен орнында қаза тапқан',
      'https://www.nur.kz/incident/accident/2099321-6-mln-tenge-vyplatyat-kyzylordinke-s-tremya-detmi-za-smert-muzha/'],
  ],
  medical: [
    ['2026-12', 0, 600, 'Астана: ребёнку удалили зубы без согласия родителей', 'Астана: баланың тістерін ата-анасының келісімінсіз жұлған',
      'https://informburo.kz/novosti/udalili-rebenku-cetyre-zuba-i-isportili-prikus-sud-obiazal-stomatologiiu-v-astane-vozmestit-ushherb'],
    ['2026-10', 0, 300, 'Поликлиника затянула лечение после ДТП', 'Емхана ЖКО-дан кейінгі емді созған',
      'https://www.zakon.kz/obshestvo/6535637-kazakhstanka-otsudila-300-tysyach-tenge-u-polikliniki-za-zatyanutoe-lechenie-posle-dtp.html'],
    ['2026-10', 5000, 350, 'Актау: импланты поставили без договора', 'Ақтау: импланттарды шартсыз қойған',
      'https://www.nur.kz/society/2436373-kazahstancu-vo-vremya-lecheniya-postavili-implanty-bez-soglasovaniya-v-aktau-chto-reshil-sud/'],
    ['2026-07', 0, 700, 'Костанай: неудачное увеличение губ', 'Қостанай: сәтсіз ерін үлкейту',
      'https://www.zakon.kz/obshestvo/6525620-kostanayka-vyigrala-sud-za-isporchennye-guby.html'],
    ['2025-09', 0, 500, 'Алматы: после лечения ампутировали палец', 'Алматы: емнен кейін саусағын кесіп тастаған',
      'https://www.zakon.kz/obshestvo/6491944-kazakhstanke-amputirovali-palets-posle-nekachestvennogo-lecheniya-v-medtsentre-almaty.html'],
    ['2025-09', 0, 500, 'Кызылорда: зуб удалил ассистент вместо врача', 'Қызылорда: тісті дәрігердің орнына ассистент жұлған',
      'https://tengrinews.kz/kazakhstan_news/kazahstanets-otsudil-polmilliona-za-udalnnyiy-zub-581107/'],
    ['2025-09', 0, 1500, 'Акмолинская область: пациентку сняли с учёта, нашли метастазы', 'Ақмола облысы: науқасты есептен шығарған, метастаз табылған',
      'https://kazpravda.kz/n/v-akmolinskoy-oblasti-patsientke-vyplatyat-15-mln-tenge-kompensatsii/'],
    ['2025-02', 0, 500, 'Актобе: импланты пришлось удалить', 'Ақтөбе: импланттарды алып тастауға тура келген',
      'https://www.nur.kz/society/2221937-aktyubinka-zaplatila-za-implanty-1-5-mln-tenge-i-v-itoge-udalila-ih/'],
  ],
  labor: [
    ['2026-12', 0, 200, 'Тараз: почти два года не платили зарплату', 'Тараз: екі жылға жуық жалақы төлемеген',
      'https://www.nur.kz/society/2463657-kazahstancu-vyplatyat-zarplatu-pochti-v-5-mln-tenge/'],
    ['2026-11', 0, 50, 'Алматы: ритейлер незаконно уволил сотрудника', 'Алматы: ритейлер қызметкерді заңсыз шығарған',
      'https://digitalbusiness.kz/2026-11-21/kazahstanets-otsudil-u-krupnogo-riteylera-15-mln-tenge-posle-uvolneniya-i-vernulsya-na-rabotu/'],
    ['2026-11', 0, 200, 'Жамбылская область: незаконное увольнение из больницы', 'Жамбыл облысы: ауруханадан заңсыз шығару',
      'https://www.zakon.kz/obshestvo/6537159-uvolennyy-kazakhstanets-cherez-sud-zastavil-vernut-ego-na-rabotu-i-otsudil-2-mln-tenge.html'],
    ['2026-10', 0, 50, 'Акмолинская область: увольнение подписали под давлением', 'Ақмола облысы: жұмыстан шығаруға қысыммен қол қойғызған',
      'https://www.nur.kz/society/2442918-akmolinka-podpisala-prikaz-ob-uvolnenii-pod-davleniem-i-byla-vosstanovlena-v-dolzhnosti/'],
    ['2026-09', 0, 100, 'Жамбылская область: школа уволила учителя после 10 лет работы', 'Жамбыл облысы: мектеп 10 жыл істеген мұғалімді шығарған',
      'https://informburo.kz/novosti/uvolennaia-posle-10-let-raboty-ucitelnica-vyigrala-sud-u-skoly-v-zambylskoi-oblasti'],
    ['2026-04', 0, 20, 'Кокшетау: кафе не заплатило за работу', 'Көкшетау: кафе еңбекақы төлемеген',
      'https://www.nur.kz/society/2369571-21-letniy-kazahstanec-ne-poluchil-dengi-posle-uvolneniya-iz-kafe-i-podal-v-sud/'],
    ['2026-04', 0, 100, 'Актау: водителя восстановили на работе', 'Ақтау: жүргізушіні жұмысқа қайтарған',
      'https://www.lada.kz/aktau_news/society/152253-v-aktau-sud-obiazal-rabotodatelia-vosstanovit-uvolennogo-voditelia.html'],
    ['2026-04', 0, 100, 'Актобе: незаконное увольнение за отсутствие', 'Ақтөбе: жұмыста болмағаны үшін заңсыз шығару',
      'https://www.nur.kz/society/2365332-kazahstanca-uvolili-za-otsutstvie-na-rabote-no-on-ne-soglasilsya-i-poluchil-milliony/'],
    ['2025-07', 0, 100, 'Акмолинская область: воспитателя восстановили на работе', 'Ақмола облысы: тәрбиешіні жұмысқа қайтарған',
      'https://www.nur.kz/society/2268600-vospitatelya-vosstanovili-na-rabote-posle-uvolneniya-i-vzyskali-dengi-v-akmolinskoy-oblasti/'],
    ['2025-04', 0, 100, 'Увольнение признано незаконным, работника восстановили', 'Жұмыстан шығару заңсыз деп танылып, қызметкер қайтарылған',
      'https://informburo.kz/novosti/uvolennyi-kazaxstanec-dobilsia-vosstanovleniia-v-dolznosti-cerez-sud'],
  ],
  honor: [
    ['2026-12', 1000, 100, 'Обвинения в пьянстве и присвоении денег в соцсетях', 'Әлеуметтік желіде маскүнемдік пен ақша иемдену туралы айып',
      'https://www.nur.kz/incident/crime/2464513-kazahstanka-potrebovala-million-tenge-posle-obvineniy-v-pyanstve-i-prisvoenii-deneg/'],
    ['2026-09', 0, 300, 'Усть-Каменогорск: посты в Instagram, с каждого из двух ответчиков', 'Өскемен: Instagram жазбалары, екі жауапкердің әрқайсысынан',
      'https://rus.azattyq-ruhy.kz/zakon-i-poriadok/116971-za-posty-v-instagram-i-foto-v-whatsapp-kazakhstantsev-obiazali-vyplatit-kompensatsii'],
    ['2025-10', 0, 200, 'Караганда: видео с непристойной озвучкой', 'Қарағанды: әдепсіз дыбысталған видео',
      'https://www.nur.kz/society/2295726-kazahstanka-poluchit-dengi-za-video-so-vstrechi-odnoklassnikov-s-neprilichnoy-ozvuchkoy/'],
    ['2025-05', 1000, 200, 'Караганда: комментарий в Facebook', 'Қарағанды: Facebook-тегі пікір',
      'https://www.zakon.kz/sobytiia/6478448-kommentariy-v-Facebook-oboshelsya-kazakhstantsu-v-200-tysyach-tenge.html'],
    ['2025-05', 0, 50, 'Актау: оскорбления в WhatsApp', 'Ақтау: WhatsApp-тағы балағат сөздер',
      'https://www.nur.kz/incident/crime/2247015-bolee-polumilliona-tenge-zaplatit-kazahstanec-za-soobshcheniya-zhenshchine-v-whatsapp/'],
    ['2025-03', 0, 200, 'Костанайская область: клевета в группе WhatsApp', 'Қостанай облысы: WhatsApp тобындағы жала',
      'https://www.nur.kz/incident/crime/2230728-kazahstanka-dokazala-chto-ee-oklevetali-v-gruppe-v-whatsapp/'],
    ['2025-02', 150, 100, 'Астана: оскорбления в WhatsApp', 'Астана: WhatsApp-тағы балағат сөздер',
      'https://www.nur.kz/incident/crime/2224265-sud-astany-vstal-na-zashchitu-kazahstanki-v-dele-ob-oskorbleniyah-v-whatsapp/'],
  ],
  photo: [
    ['2026-12', 0, 100, 'Караганда: фото мужчины в Instagram', 'Қарағанды: ер адамның фотосы Instagram-да',
      'https://www.nur.kz/society/2464563-karagandinec-otsudil-100-tys-tenge-za-svoe-foto-v-instagram/'],
    ['2026-09', 0, 20, 'Жамбылская область: фото в домовых чатах, с каждой из двух соседок', 'Жамбыл облысы: үй чатындағы фото, екі көршінің әрқайсысынан',
      'https://tengrinews.kz/kazakhstan_news/oskorbitelnyie-postyi-lichnyim-mneniem-kazahstantsev-609725/'],
    ['2026-07', 0, 200, 'Актау: видео в Instagram, каждому из двух истцов', 'Ақтау: Instagram-дағы видео, екі талапкердің әрқайсысына',
      'https://tengrinews.kz/kazakhstan_news/video-instagram-oboshlos-blogeru-aktau-sotni-tyisyach-tenge-604390/'],
    ['2024-12', 500, 100, 'Сатпаев: фото и анкетные данные в Facebook', 'Сәтбаев: Facebook-тегі фото мен жеке деректер',
      'https://www.nur.kz/incident/crime/2200286-kazahstanec-potreboval-polmilliona-tenge-ot-blogera-za-publikaciyu-ego-foto/'],
  ],
  consumer: [
    ['2026-10', 0, 200, 'Алматы: 45 минут в самолёте без кондиционера', 'Алматы: ұшақта кондиционерсіз 45 минут',
      'https://informburo.kz/novosti/derzali-45-minut-na-bortu-bez-kondicionera-kazaxstanec-otsudil-u-aviakompanii-kompensaciiu-moralnogo-vreda'],
    ['2026-10', 0, 20, 'Шымкент: магазин продал неисправный утюг', 'Шымкент: дүкен ақаулы үтік сатқан',
      'https://rus.azattyq-ruhy.kz/society/117994-zhitelnitsa-shymkenta-kupila-utiug-za-64-tysiachi-tenge-a-cherez-sud-vernula-bolshe'],
    ['2026-02', 2000, 250, 'Костанай: некачественные конфеты', 'Қостанай: сапасыз кәмпит',
      'https://rus.azattyq-ruhy.kz/zakon-i-poriadok/103734-kostanaika-kupila-konfety-i-zasudila-supermarket'],
    ['2026-02', 0, 500, 'Алматы: пассажирку не пустили в самолёт', 'Алматы: жолаушы әйелді ұшаққа кіргізбеген',
      'https://www.zakon.kz/sobytiia/6508512-kazakhstanku-ne-pustili-v-samolet-i-ona-obratilas-v-sud-vyneseno-reshenie.html'],
    ['2026-01', 0, 50, 'Караганда: сорвался вылет на Фукуок', 'Қарағанды: Фукуокқа ұшу болмай қалған',
      'https://www.zakon.kz/obshestvo/6505762-kazakhstanets-pered-samym-vyletom-na-fukuok-uznal-chto-otpusk-sorvan-izza-overbukinga-vozmestili-li-ushcherb.html'],
    ['2026-01', 0, 20, 'Павлодар: не вернули предоплату за диван', 'Павлодар: диванның алдын ала төлемін қайтармаған',
      'https://www.nur.kz/society/2334387-pavlodarke-prishlos-suditsya-posle-togo-kak-ona-peredumala-pokupat-divan/'],
    ['2025-07', 0, 100, 'Шымкент: авиакомпания задержала багаж', 'Шымкент: авиакомпания багажды кешіктірген',
      'https://informburo.kz/novosti/kazaxstanka-vzyskala-moralnyi-ushherb-s-aviakompanii-iz-za-zaderzki-bagaza'],
    ['2025-06', 0, 250, 'Актобе: посетителя не пустили в ночной клуб', 'Ақтөбе: келушіні түнгі клубқа кіргізбеген',
      'https://www.zakon.kz/obshestvo/6480664-kazakhstanets-sdelal-nochnoy-klub-svoim-dolzhnikom.html'],
    ['2025-05', 0, 5000, 'Алматы: условия перевозки больного ребёнка', 'Алматы: науқас баланы тасымалдау шарттары',
      'https://www.zakon.kz/obshestvo/6477195-kazakhstanets-otsudil-5-mln-tenge-u-aviakompanii-za-narushenie-usloviy-transportirovki-bolnogo-rebenka.html'],
    ['2025-01', 0, 5000, 'Алматы: 12-летнюю девочку не взяли на рейс', 'Алматы: 12 жасар қызды рейске алмаған',
      'https://www.nur.kz/incident/crime/2211153-12-letnyuyu-devochku-ne-vzyali-na-reys-reshenie-po-apellyacionnoy-zhalobe-obyasnili-v-sude-almaty/'],
    ['2025-01', 0, 100, 'ЗКО: автосалон затянул ремонт', 'БҚО: автосалон жөндеуді созған',
      'https://www.nur.kz/society/2210951-avtosalon-zaplatil-kazahstancu-bolee-2-mln-tenge/'],
    ['2024-01', 300, 100, 'ЗКО: дефекты новых квартир, каждому дольщику', 'БҚО: жаңа пәтер ақаулары, әр үлескерге',
      'https://tengrinews.kz/kazakhstan_news/sozdali-pretsedent-sud-obyazal-vyiplatit-moralnuyu-523735/'],
  ],
  adminArrest: [
    ['2026-10', 0, 200, 'Петропавловск: четверо суток', 'Петропавл: төрт тәулік',
      'https://www.nur.kz/society/2446599-ispytal-zapredelnyy-stress-kazahstanec-otsudil-kompensaciyu-za-nezakonnyy-arest/'],
    ['2024-03', 1000, 200, 'Актобе: арест за съёмку полицейских', 'Ақтөбе: полицейлерді түсіргені үшін қамау',
      'https://www.nur.kz/society/2064189-arest-za-semku-politseyskih-gosudarstvo-vyplatit-aktyubintsu-200-tysyach-tenge/'],
    ['2024-01', 2000, 200, 'Актобе: девять суток', 'Ақтөбе: тоғыз тәулік',
      'https://www.nur.kz/society/2053593-polmilliona-tenge-otsudil-aktyubinets-u-minfina-za-nezakonnyy-arest/'],
    ['2023-02', 30_000, 300, 'Павлодар: 15 суток', 'Павлодар: 15 тәулік',
      'https://www.nur.kz/incident/crime/2010444-pavlodarets-nezakonno-otsidel-15-sutok-i-potreboval-ot-politsii-30-mln-tenge/'],
  ],
  criminal: [
    ['2026-07', 15_000, 1500, 'Актобе: оправдана по делу о хищении', 'Ақтөбе: жымқыру ісі бойынша ақталған',
      'https://rus.azattyq-ruhy.kz/news/112197-opravdannoi-po-delu-o-khishchenii-aktiubinke-gosudarstvo-vyplatit-1-5-mln-tenge'],
    ['2026-02', 15_000, 3000, 'Уральск: полгода под стражей', 'Орал: жарты жыл қамауда',
      'https://www.zakon.kz/obshestvo/6506443-kazakhstanets-otsudil-pochti-8-mln-tenge-za-nezakonnyy-arest.html'],
    ['2025-07', 0, 9000, 'Акмолинская область: три года обвинений предпринимателя', 'Ақмола облысы: кәсіпкерге үш жыл бойы айып тағылған',
      'https://rus.azattyq-ruhy.kz/news/89944-kazakhstanets-otsidel-po-oshibke-i-otsudil-u-gosudarstva-bolee-40-mln-tenge'],
    ['2024-08', 0, 2000, 'Актобе: подписка о невыезде на время следствия и суда', 'Ақтөбе: тергеу мен сот кезінде ешқайда кетпеу туралы қолхат',
      'https://tengrinews.kz/kazakhstan_news/kazahstanke-vyiplatyat-2-milliona-tenge-kompensatsii-546189/'],
    ['2024-06', 100_000, 3000, 'Алматы: оправдан бывший руководитель ведомства', 'Алматы: ведомствоның бұрынғы басшысы ақталған',
      'https://tengrinews.kz/kazakhstan_news/opravdannyiy-eks-nachalnik-dchs-almatyi-potreboval-100-538397/'],
    ['2023-12', 30_000, 7000, 'Актобе: оправдан после приговора к семи годам', 'Ақтөбе: жеті жылға сотталғаннан кейін ақталған',
      'https://www.nur.kz/incident/crime/2050171-66-mln-tenge-zaplatyat-opravdannomu-po-delu-o-razvraschenii-rebenka-v-aktobe/'],
    ['2023-04', 0, 10_000, 'Астана: бывший чиновник, следственный изолятор и оправдание', 'Астана: бұрынғы шенеунік, тергеу изоляторы және ақтау',
      'https://kazpravda.kz/n/sud-obyazal-minfin-vyplatit-anatoliyu-shkarupe-10-mln-tenge/'],
    ['2023-01', 100_000, 5000, 'Актобе: оправдан чиновник, приговорённый к семи годам', 'Ақтөбе: жеті жылға сотталған шенеунік ақталған',
      'https://informburo.kz/novosti/opravdannyi-cinovnik-iz-aktobe-otsudil-u-gosudarstva-5-mln-tenge'],
  ],
};

export const MORAL_CASES: MoralCase[] = MORAL_CATEGORIES.flatMap((category) => ROWS[category].map(([date, claimed, awarded, ru, kk, url]) => ({
  category, date, awarded: awarded * 1000, ru, kk, url, ...(claimed ? { claimed: claimed * 1000 } : {}),
})));

export interface Practice {
  count: number;
  min: number;
  /** Четверть решений не выше этой суммы */
  low: number;
  median: number;
  /** Три четверти решений не выше этой суммы */
  high: number;
  max: number;
}

const middle = (sorted: number[]) => {
  const half = sorted.length / 2;
  return Number.isInteger(half) ? (sorted[half - 1] + sorted[half]) / 2 : sorted[Math.floor(half)];
};

/** Новые решения — первыми */
export const casesOf = (category: MoralCategory) =>
  MORAL_CASES.filter((c) => c.category === category).sort((a, b) => b.date.localeCompare(a.date));

export function practiceOf(category: MoralCategory): Practice {
  const sums = casesOf(category).map((c) => c.awarded).sort((a, b) => a - b);
  const at = (share: number) => sums[Math.ceil(share * sums.length) - 1];
  return { count: sums.length, min: sums[0], low: at(0.25), median: middle(sums), high: at(0.75), max: sums[sums.length - 1] };
}

/** Во скольких решениях присудили столько же или больше */
export const awardedAtLeast = (category: MoralCategory, sum: number) =>
  casesOf(category).filter((c) => c.awarded >= sum).length;

/** Решения, где известно, сколько просили */
export const CLAIMED_CASES = MORAL_CASES.filter((c) => c.claimed !== undefined) as (MoralCase & { claimed: number })[];
/** Какую долю заявленной суммы присуждают: середина по таким решениям */
export const AWARDED_SHARE = middle(CLAIMED_CASES.map((c) => c.awarded / c.claimed).sort((a, b) => a - b));

export const FEE_FLAT_MRP = 0.5;
export const FEE_HONOR_RATE = 0.01;
export const LAWYER_CAP_MRP = 300;
export const INCOME_TAX_RATE = 0.1;
/** Фонд компенсации потерпевшим, МРП */
export const FUND_MRP = { minor: 30, severe: 40, death: 50 };

/** Категории, где иск освобождён от пошлины всегда (НК ст. 668 пп. 1, 5, 20) */
const FREE: MoralCategory[] = ['light', 'medium', 'severe', 'medical', 'labor', 'adminArrest'];
/** Где вред причинён уголовным правонарушением и иск можно заявить в самом деле (УПК ст. 166–167) */
export const CRIMINAL_CASE: MoralCategory[] = ['light', 'medium', 'severe', 'death', 'medical', 'honor'];

export interface FeeOptions {
  /** Иск заявлен в уголовном деле */
  inCriminalCase?: boolean;
  /** Погибший содержал истца */
  breadwinner?: boolean;
  /** Вместе с деньгами просят опровергнуть или удалить публикацию — отдельное неимущественное требование */
  removal?: boolean;
  /** Был приговор или содержание под стражей */
  detained?: boolean;
}

export type FeeKind = 'free' | 'flat' | 'percent';

/** Госпошлина за требование о моральном вреде, ₸ */
export function courtFee(category: MoralCategory, claim: number, options: FeeOptions = {}): { kind: FeeKind; amount: number } {
  const free = FREE.includes(category)
    || (options.inCriminalCase && CRIMINAL_CASE.includes(category))
    || (category === 'death' && options.breadwinner)
    || (category === 'criminal' && options.detained);
  if (free) return { kind: 'free', amount: 0 };
  const flat = FEE_FLAT_MRP * MRP;
  const removal = options.removal && (category === 'honor' || category === 'photo') ? flat : 0;
  return category === 'honor'
    ? { kind: 'percent', amount: claim * FEE_HONOR_RATE + removal }
    : { kind: 'flat', amount: flat + removal };
}

/** Коротко: «350 тыс.», «1,5 млн». Без Intl — одинаково в пререндере и в браузере */
export function shortSum(sum: number, kk: boolean): string {
  const [n, unit] = sum >= 1_000_000 ? [sum / 1_000_000, 'млн'] : [sum / 1000, kk ? 'мың' : 'тыс.'];
  return `${String(Math.round(n * 10) / 10).replace('.', ',')}${String.fromCharCode(160)}${unit}`;
}

/** «300–750 тыс.», «700 тыс. – 20 млн» */
export function shortRange(from: number, to: number, kk: boolean): string {
  if (from === to) return shortSum(from, kk);
  const [a, b] = [shortSum(from, kk), shortSum(to, kk)];
  const [na, ua] = a.split(String.fromCharCode(160));
  return ua === b.split(String.fromCharCode(160))[1] ? `${na}–${b}` : `${a} – ${b}`;
}
