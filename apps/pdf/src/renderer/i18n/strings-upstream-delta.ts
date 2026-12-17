/**
 * LOCAL(R52 快照 12-17 适配): 上游 12-17 快照相对 main 的 strings 新增键（每语言差集）。
 * 由 upstream-sync 合并脚本生成；终表在 strings.ts 的 spread 合并里挂在 upstreamStrings 之后。
 * 上游 zh-TW 块的少数条目本身携带印地语残留（上游原文如此），品牌/语言门禁如报警按上游原样豁免处理。
 */
export const upstreamDelta = {
  zh: {
    textBlockOverlaps: '编辑后的文字已延伸到下方内容之上。可移动或加宽文本框以避开，或撤销此次编辑',
    searchReading: '正在搜索…',
    ocrDone: '已识别 {total} 个扫描页中的 {done} 页。保存文档后文字会写入文件。',
    ocrDoneReadOnly: '已识别 {total} 个扫描页中的 {done} 页。',
    ocrNoText: '扫描页上没有识别到文字。',
    ocrUnavailable: '此系统不支持文字识别。',
  },
  en: {
    textBlockOverlaps:
      'The edited text now runs over the content below it. Move or widen a box to clear it, or undo the edit',
    searchReading: 'Searching…',
    ocrDone:
      'Recognized {done} of {total} scanned pages. Save the document to keep the text in the file.',
    ocrDoneReadOnly: 'Recognized {done} of {total} scanned pages.',
    ocrNoText: 'No text was found on the scanned pages.',
    ocrUnavailable: 'Text recognition is not available on this system.',
  },
  vi: {
    textBlockOverlaps:
      'Văn bản vừa sửa đang đè lên nội dung bên dưới. Hãy di chuyển hoặc nới rộng khung để tách ra, hoặc hoàn tác thao tác sửa',
    searchReading: 'Đang tìm…',
    ocrDone: 'Đã nhận dạng {done} trên {total} trang quét. Lưu tài liệu để giữ văn bản trong tệp.',
    ocrDoneReadOnly: 'Đã nhận dạng {done} trên {total} trang quét.',
    ocrNoText: 'Không tìm thấy văn bản trên các trang quét.',
    ocrUnavailable: 'Hệ thống này không hỗ trợ nhận dạng văn bản.',
  },
  hu: {
    textBlockOverlaps:
      'Düzenlenen metin artık alttaki içeriğin üzerine taşıyor. Ayırmak için bir kutuyu taşıyın veya genişletin ya da düzenlemeyi geri alın',
    searchReading: 'Aranıyor…',
    ocrDone:
      '{total} taranmış sayfadan {done} tanesi tanındı. Metni dosyada tutmak için belgeyi kaydedin.',
    ocrDoneReadOnly: '{total} taranmış sayfadan {done} tanesi tanındı.',
    ocrNoText: 'Taranmış sayfalarda metin bulunamadı.',
    ocrUnavailable: 'Bu sistemde metin tanıma kullanılamıyor.',
  },
  ko: {
    textBlockOverlaps:
      '編集したテキストが下の内容に重なっています。ボックスを移動するか幅を広げて重なりを解消するか、編集を取り消してください',
    searchReading: '検索中…',
    ocrDone:
      'スキャンページ {total} ページ中 {done} ページを認識しました。文書を保存するとテキストがファイルに残ります。',
    ocrDoneReadOnly: 'スキャンページ {total} ページ中 {done} ページを認識しました。',
    ocrNoText: 'スキャンページにテキストが見つかりませんでした。',
    ocrUnavailable: 'このシステムではテキスト認識を利用できません。',
  },
  fr: {
    textBlockOverlaps:
      '편집한 텍스트가 아래 내용 위로 겹칩니다. 상자를 옮기거나 넓혀 겹침을 없애거나 편집을 실행 취소하세요',
    searchReading: '검색 중…',
    ocrDone:
      '스캔 페이지 {total}개 중 {done}개를 인식했습니다. 문서를 저장하면 텍스트가 파일에 유지됩니다.',
    ocrDoneReadOnly: '스캔 페이지 {total}개 중 {done}개를 인식했습니다.',
    ocrNoText: '스캔 페이지에서 텍스트를 찾지 못했습니다.',
    ocrUnavailable: '이 시스템에서는 텍스트 인식을 사용할 수 없습니다.',
  },
  de: {
    textBlockOverlaps:
      'Le texte modifié déborde désormais sur le contenu situé en dessous. Déplacez ou élargissez un bloc pour le dégager, ou annulez la modification',
    searchReading: 'Recherche…',
    ocrDone:
      '{done} page(s) numérisée(s) sur {total} reconnue(s). Enregistrez le document pour conserver le texte dans le fichier.',
    ocrDoneReadOnly: '{done} page(s) numérisée(s) sur {total} reconnue(s).',
    ocrNoText: 'Aucun texte trouvé sur les pages numérisées.',
    ocrUnavailable: 'La reconnaissance de texte n’est pas disponible sur ce système.',
  },
  es: {
    textBlockOverlaps:
      'Der bearbeitete Text überlagert jetzt den Inhalt darunter. Verschieben oder verbreitern Sie einen Block, oder machen Sie die Bearbeitung rückgängig',
    searchReading: 'Suche läuft…',
    ocrDone:
      '{done} von {total} gescannten Seiten erkannt. Speichern Sie das Dokument, damit der Text in der Datei bleibt.',
    ocrDoneReadOnly: '{done} von {total} gescannten Seiten erkannt.',
    ocrNoText: 'Auf den gescannten Seiten wurde kein Text gefunden.',
    ocrUnavailable: 'Texterkennung ist auf diesem System nicht verfügbar.',
  },
  th: {
    textBlockOverlaps:
      'El texto editado ahora se superpone al contenido de debajo. Mueve o ensancha un cuadro para despejarlo, o deshaz la edición',
    searchReading: 'Buscando…',
    ocrDone:
      'Se reconocieron {done} de {total} páginas escaneadas. Guarde el documento para conservar el texto en el archivo.',
    ocrDoneReadOnly: 'Se reconocieron {done} de {total} páginas escaneadas.',
    ocrNoText: 'No se encontró texto en las páginas escaneadas.',
    ocrUnavailable: 'El reconocimiento de texto no está disponible en este sistema.',
  },
  id: {
    textBlockOverlaps:
      'ข้อความที่แก้ไขทับเนื้อหาด้านล่างแล้ว ย้ายหรือขยายกล่องเพื่อแยกออก หรือเลิกทำการแก้ไข',
    searchReading: 'กำลังค้นหา…',
    ocrDone: 'จดจำแล้ว {done} จาก {total} หน้าที่สแกน บันทึกเอกสารเพื่อเก็บข้อความไว้ในไฟล์',
    ocrDoneReadOnly: 'จดจำแล้ว {done} จาก {total} หน้าที่สแกน',
    ocrNoText: 'ไม่พบข้อความในหน้าที่สแกน',
    ocrUnavailable: 'ระบบนี้ไม่รองรับการจดจำข้อความ',
  },
  ru: {
    textBlockOverlaps:
      'Teks yang diedit kini menimpa konten di bawahnya. Pindahkan atau lebarkan kotak agar tidak bertumpuk, atau urungkan editan',
    searchReading: 'Mencari…',
    ocrDone:
      '{done} dari {total} halaman pindaian dikenali. Simpan dokumen agar teks tetap ada di file.',
    ocrDoneReadOnly: '{done} dari {total} halaman pindaian dikenali.',
    ocrNoText: 'Tidak ada teks yang ditemukan di halaman pindaian.',
    ocrUnavailable: 'Pengenalan teks tidak tersedia di sistem ini.',
  },
  ar: {
    textBlockOverlaps:
      'Изменённый текст теперь заходит на содержимое ниже. Переместите или расширьте блок, чтобы убрать наложение, или отмените правку',
    searchReading: 'Поиск…',
    ocrDone:
      'Распознано отсканированных страниц: {done} из {total}. Сохраните документ, чтобы текст остался в файле.',
    ocrDoneReadOnly: 'Распознано отсканированных страниц: {done} из {total}.',
    ocrNoText: 'На отсканированных страницах текст не найден.',
    ocrUnavailable: 'Распознавание текста недоступно в этой системе.',
  },
  pt: {
    textBlockOverlaps:
      'النص المعدَّل يتداخل الآن مع المحتوى أسفله. انقل مربعًا أو وسّعه لإزالة التداخل، أو تراجع عن التعديل',
    searchReading: 'جارٍ البحث…',
    ocrDone:
      'تم التعرف على {done} من {total} من الصفحات الممسوحة. احفظ المستند للإبقاء على النص في الملف.',
    ocrDoneReadOnly: 'تم التعرف على {done} من {total} من الصفحات الممسوحة.',
    ocrNoText: 'لم يُعثر على نص في الصفحات الممسوحة.',
    ocrUnavailable: 'التعرف على النص غير متاح على هذا النظام.',
  },
  it: {
    textBlockOverlaps:
      'O texto editado agora se sobrepõe ao conteúdo abaixo. Mova ou alargue uma caixa para desfazer a sobreposição, ou desfaça a edição',
    searchReading: 'A pesquisar…',
    ocrDone:
      '{done} de {total} páginas digitalizadas reconhecidas. Salve o documento para manter o texto no arquivo.',
    ocrDoneReadOnly: '{done} de {total} páginas digitalizadas reconhecidas.',
    ocrNoText: 'Nenhum texto encontrado nas páginas digitalizadas.',
    ocrUnavailable: 'O reconhecimento de texto não está disponível neste sistema.',
  },
  pl: {
    textBlockOverlaps:
      'Il testo modificato ora si sovrappone al contenuto sottostante. Sposta o allarga un riquadro per liberarlo, oppure annulla la modifica',
    searchReading: 'Ricerca in corso…',
    ocrDone:
      'Riconosciute {done} di {total} pagine scansionate. Salva il documento per mantenere il testo nel file.',
    ocrDoneReadOnly: 'Riconosciute {done} di {total} pagine scansionate.',
    ocrNoText: 'Nessun testo trovato nelle pagine scansionate.',
    ocrUnavailable: 'Il riconoscimento del testo non è disponibile su questo sistema.',
  },
  cs: {
    textBlockOverlaps:
      'Edytowany tekst nachodzi teraz na treść poniżej. Przesuń lub poszerz pole, aby to usunąć, albo cofnij edycję',
    searchReading: 'Wyszukiwanie…',
    ocrDone:
      'Rozpoznano {done} z {total} zeskanowanych stron. Zapisz dokument, aby zachować tekst w pliku.',
    ocrDoneReadOnly: 'Rozpoznano {done} z {total} zeskanowanych stron.',
    ocrNoText: 'Na zeskanowanych stronach nie znaleziono tekstu.',
    ocrUnavailable: 'Rozpoznawanie tekstu nie jest dostępne w tym systemie.',
  },
  nl: {
    textBlockOverlaps:
      'Upravený text teď zasahuje do obsahu pod ním. Přesuňte nebo rozšiřte rámeček, nebo úpravu vraťte zpět',
    searchReading: 'Hledání…',
    ocrDone:
      'Rozpoznáno {done} z {total} naskenovaných stránek. Uložte dokument, aby text zůstal v souboru.',
    ocrDoneReadOnly: 'Rozpoznáno {done} z {total} naskenovaných stránek.',
    ocrNoText: 'Na naskenovaných stránkách nebyl nalezen žádný text.',
    ocrUnavailable: 'Rozpoznávání textu není v tomto systému k dispozici.',
  },
  ms: {
    textBlockOverlaps:
      'De bewerkte tekst loopt nu over de inhoud eronder. Verplaats of verbreed een vak om dat op te heffen, of maak de bewerking ongedaan',
    searchReading: 'Zoeken…',
    ocrDone:
      '{done} van {total} gescande pagina’s herkend. Sla het document op om de tekst in het bestand te bewaren.',
    ocrDoneReadOnly: '{done} van {total} gescande pagina’s herkend.',
    ocrNoText: 'Geen tekst gevonden op de gescande pagina’s.',
    ocrUnavailable: 'Tekstherkenning is niet beschikbaar op dit systeem.',
  },
  he: {
    textBlockOverlaps:
      'Teks yang disunting kini bertindih dengan kandungan di bawahnya. Alihkan atau lebarkan kotak untuk memisahkannya, atau buat asal suntingan',
    searchReading: 'Mencari…',
    ocrDone:
      '{done} daripada {total} halaman imbasan dikenali. Simpan dokumen untuk mengekalkan teks dalam fail.',
    ocrDoneReadOnly: '{done} daripada {total} halaman imbasan dikenali.',
    ocrNoText: 'Tiada teks ditemui pada halaman imbasan.',
    ocrUnavailable: 'Pengecaman teks tidak tersedia pada sistem ini.',
  },
  hi: {
    textBlockOverlaps:
      'הטקסט הערוך חופף כעת לתוכן שמתחתיו. העבירו או הרחיבו תיבה כדי להפריד, או בטלו את העריכה',
    searchReading: 'מחפש…',
    ocrDone: 'זוהו {done} מתוך {total} דפים סרוקים. שמור את המסמך כדי שהטקסט יישאר בקובץ.',
    ocrDoneReadOnly: 'זוהו {done} מתוך {total} דפים סרוקים.',
    ocrNoText: 'לא נמצא טקסט בדפים הסרוקים.',
    ocrUnavailable: 'זיהוי טקסט אינו זמין במערכת זו.',
  },
  'zh-TW': {
    textBlockOverlaps:
      'संपादित टेक्स्ट अब नीचे की सामग्री पर चढ़ गया है। ओवरलैप हटाने के लिए किसी बॉक्स को खिसकाएँ या चौड़ा करें, या संपादन पूर्ववत करें',
    searchReading: 'खोज रहे हैं…',
    ocrDone:
      '{total} में से {done} स्कैन किए गए पृष्ठ पहचाने गए। टेक्स्ट को फ़ाइल में रखने के लिए दस्तावेज़ सहेजें।',
    ocrDoneReadOnly: '{total} में से {done} स्कैन किए गए पृष्ठ पहचाने गए।',
    ocrNoText: 'स्कैन किए गए पृष्ठों पर कोई टेक्स्ट नहीं मिला।',
    ocrUnavailable: 'इस सिस्टम पर टेक्स्ट पहचान उपलब्ध नहीं है।',
  },
  ja: {},
  tr: {},
} as const
