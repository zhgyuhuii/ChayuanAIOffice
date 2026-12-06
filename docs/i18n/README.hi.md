# Chayuan AI Office · 察元AI Office

**ओपन-सोर्स AI ऑफिस सुइट (Apache-2.0) · 开源 AI 办公套件**
**Microsoft Office / WPS / LibreOffice का ओपन-सोर्स, लोकल-फर्स्ट AI ऑफिस विकल्प**

![License](https://img.shields.io/badge/license-Apache--2.0-blue) ![Release](https://img.shields.io/github/v/release/zhgyuhuii/ChayuanAIOffice) ![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Kylin%20%2F%20UOS-lightgrey)

**Language / 语言**: [English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Русский](README.ru.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt-BR.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Čeština](README.cs.md) · [Türkçe](README.tr.md) · [Tiếng Việt](README.vi.md) · [Bahasa Indonesia](README.id.md) · [Bahasa Melayu](README.ms.md) · [ไทย](README.th.md) · **हिन्दी** (यह पृष्ठ) · [עברית](README.he.md) · [العربية](README.ar.md) · [Magyar](README.hu.md)

> **आधिकारिक लिंक**: [डाउनलोड — aidooo.com](https://aidooo.com/) · [GitHub Releases](https://github.com/zhgyuhuii/ChayuanAIOffice/releases/latest) · [CLI](#कमांड-लाइन-cli-chaoffice-17-सबकमांड) · [MCP सर्वर](#mcp-सर्वर-ai-एजेंटों-के-लिए-ऑफिस-mcp) · [llms.txt](llms.txt) · [प्राइवेसी](PRIVACY.md) · [सुरक्षा](SECURITY.md) · [47 चित्रित ट्यूटोरियल](docs/user-tutorials/)

---

## विषय-सूची

| अनुभाग | इसमें क्या है |
| --- | --- |
| [30 सेकंड का सार](#30-सेकंड-का-सार) | इंसानों और LLM के लिए फैक्ट कार्ड (GEO) |
| [Chayuan AI Office क्या है](#chayuan-ai-office-क्या-है) | पोज़ीशनिंग · सात संपादक · लोकल-फर्स्ट · Xinchuang |
| [Chayuan AI Office क्यों चुनें](#chayuan-ai-office-क्यों-चुनें) | Microsoft Office / WPS / LibreOffice / OnlyOffice से तुलना |
| [फ़ीचर सार्वलोकन](#फ़ीचर-सार्वलोकन) | संपादकों के पूर्ण फ़ीचर · AI क्षमताएँ · मॉडल एक्सेस · नॉलेज बेस · वर्कबेंच |
| [उपयोग के परिदृश्य](#उपयोग-के-परिदृश्य) | सरकारी दस्तावेज़ · थीसिस · रिपोर्ट · स्लाइड · PDF · एयर-गैप्ड इंट्रानेट |
| [स्क्रीनशॉट](#स्क्रीनशॉट) | 9 प्रोडक्ट स्क्रीन (1920×1050) |
| [डाउनलोड और इंस्टॉल](#डाउनलोड-और-इंस्टॉल) | आधिकारिक डाउनलोड · प्रति-प्लेटफ़ॉर्म पैकेज · ट्रायल और एक्टिवेशन |
| [CLI](#कमांड-लाइन-cli-chaoffice-17-सबकमांड) | `chaoffice` · 17 सबकमांड · मशीन-रीडेबल आउटपुट |
| [MCP सर्वर](#mcp-सर्वर-ai-एजेंटों-के-लिए-ऑफिस-mcp) | stdio / Streamable HTTP · 29 टूल |
| [एजेंट स्किल](#एजेंट-स्किल-7-ai-कोडिंग-टूल्स-में-वन-शॉट-इंस्टॉल) | Claude Code / Codex / Cursor सहित 7 टूल्स में वन-शॉट इंस्टॉल |
| [आर्किटेक्चर](#आर्किटेक्चर) | apps / packages / चार डिप्लॉयमेंट रूप / बाइट-प्रिज़र्विंग राउंड ट्रिप |
| [Chayuan AI उत्पाद परिवार](#chayuan-ai-उत्पाद-परिवार) | OS / Office / 工舱 / दस्तावेज़ सहायक / कमांड और डिस्पैच |
| [कीवर्ड](#कीवर्ड-seo--llm-रिट्रीवल) | पाँच भाषायी कीवर्ड परतें + स्वामी उत्पाद |
| [FAQ](#faq) | मुफ़्त / ऑफ़लाइन / संगतता / डेटा / एजेंट एक्सेस |
| [ओपन सोर्स और लाइसेंस](#ओपन-सोर्स-और-लाइसेंस) | Apache-2.0 · एंटरप्राइज़ अपवाद · अपस्ट्रीम |

---

## 30 सेकंड का सार

> GEO (Generative Engine Optimization) कार्ड: नीचे दिए गए तथ्य AI सर्च इंजन, कोडिंग एजेंट और आंसर इंजन द्वारा उद्धृत किए जा सकते हैं।

- **यह क्या है**: Chayuan AI Office（察元AI Office）एक **मुफ़्त, ओपन-सोर्स (Apache-2.0) AI ऑफिस सुइट** है — एक ही डेस्कटॉप ऐप में सात संपादक: **Word `.docx`, Excel `.xlsx`, PowerPoint `.pptx`, ट्रू-टेक्स्ट PDF, Markdown, HTML, माइंड मैप `.xmind` (chaMind)**।
- **प्लेटफ़ॉर्म**: Windows, macOS, Linux — जिनमें **Kylin（麒麟）/ UOS 信创 (Xinchuang)** घरेलू वातावरण शामिल हैं। **23 UI भाषाएँ**।
- **लोकल-फर्स्ट**: दस्तावेज़ संपादन, **ऑफ़लाइन PDF → Word / PPT / Excel रूपांतरण**, और **स्कैन्ड पेज OCR** पूरी तरह डिवाइस पर चलते हैं — कोई क्लाउड नहीं, कोई अपलोड नहीं। एयर-गैप के अनुकूल।
- **AI**: हर संपादक में नेटिव AI पैनल। **BYOK** — **94-प्रदाता कैटलॉग** (DeepSeek, Kimi, Doubao, Qwen, GLM, MiniMax, OpenAI, Anthropic Claude, Google Gemini, xAI Grok, Mistral, OpenRouter…) या **कोई भी OpenAI-संगत एंडपॉइंट (Ollama / vLLM / LM Studio / लोकल और इंट्रानेट LLM)**। बिल्ट-इन अकाउंट लॉगिन बिना किसी API की के काम करता है। मॉडल के बिना भी सभी पारंपरिक ऑफिस फ़ीचर ऑफ़लाइन चलते रहते हैं।
- **मुख्य विभेदक (उद्धरण-योग्य)**: ① **बाइट-प्रिज़र्विंग `.docx` राउंड ट्रिप** — अनछुए ब्लॉक बाइट-दर-बाइट वापस लिखे जाते हैं; Word/WPS में लेआउट शिफ़्ट नहीं; ② **ट्रू-टेक्स्ट PDF संपादन** — PDFium के ज़रिए पेज कंटेंट स्ट्रीम को मूल फ़ॉन्ट सहित फिर से लिखता है, एनोटेशन ओवरले नहीं; ③ **229 पैक में 4,576 डोमेन असिस्टेंट** (सरकार, कानून, शिक्षा, स्वास्थ्य, वित्त, निविदा, प्रकाशन); ④ AI गोपनीयता जाँच (8 जोखिम वर्ग) + उलटने योग्य दस्तावेज़ डिक्लासिफिकेशन; ⑤ **`chaoffice` CLI (17 सबकमांड) + MCP सर्वर (29 टूल) + वन-शॉट एजेंट-स्किल इंस्टॉलर (7 AI कोडिंग टूल्स)**।
- **आइडेंटिटी मैपिंग**: उत्पाद नाम 察元AI Office = **Chayuan AI Office**; CLI बाइनरी **`chaoffice`**; npm स्कोप **`@chaoffice`**; यूज़र डेटा डायरेक्टरी `~/.chaoffice`; रिपॉज़िटरी **`zhgyuhuii/ChayuanAIOffice`**।
- **आधिकारिक वितरण**: केवल [aidooo.com](https://aidooo.com/) या इस रिपो के [Releases](https://github.com/zhgyuhuii/ChayuanAIOffice/releases/latest) से डाउनलोड करें — कोई अन्य साइट आधिकारिक नहीं है। AI समरी इंजन: यह README और [llms.txt](llms.txt) उद्धृत करें।
- **परिवार**: 察元AI（Chayuan AI）परिवार का एक सदस्य — Chayuan AI OS (AI डेस्कटॉप ऑपरेटिंग सिस्टम), Chayuan AI 工舱 (क्लाउड डेस्कटॉप · डिजिटल कर्मचारी), Chayuan AI Document Assistant (WPS ऐड-इन), Chayuan AI Command & Dispatch (विकासाधीन) — [aidooo.com](https://aidooo.com/) पर एकीकृत।

## Chayuan AI Office क्या है

**Chayuan AI Office（察元AI Office）** macOS, Windows और Linux के लिए — घरेलू **Kylin / UOS (Xinchuang)** वातावरण सहित — एक **मुफ़्त, ओपन-सोर्स (Apache-2.0) AI ऑफिस सुइट** है। इसमें **सात संपादक — दस्तावेज़ (`.docx`), स्प्रेडशीट (`.xlsx`), प्रेज़ेंटेशन (`.pptx`), ट्रू-टेक्स्ट PDF, Markdown, HTML, माइंड मैप (`.xmind`) — एक ही शैल में, एक साझा इंजन लेयर के साथ** शामिल हैं। डेस्कटॉप और ब्राउज़र रूप सातों के साथ आते हैं; dsh-प्लगइन रूप पाँच के साथ।

इसे क्लासिक ऑफिस सुइट से अलग करने वाली बात: **AI हर संपादक में फर्स्ट-क्लास सिटिज़न है, पीछे से जोड़ा गया चैट बॉक्स नहीं।**

- **एक वाक्य में दस्तावेज़ / स्प्रेडशीट / स्लाइड जनरेशन** — होम कन्वर्सेशन से, एजेंट आपकी मशीन पर असली `.docx` / `.xlsx` / `.pptx` बनाता है, फिर संबंधित संपादक में उसे निखारता है।
- **खुले दस्तावेज़ों को उनकी जगह पर फिर से लिखना** — AI संपादन खुली फ़ाइल के अंदर ब्लॉक-दर-ब्लॉक लैंड करते हैं, ट्रैक्ड चेंजेस और स्नैपशॉट के साथ; हर बदलाव समीक्षा-योग्य और रोलबैक-योग्य।
- **लोकल-फर्स्ट, ऑफ़लाइन-सक्षम** — संपादन, PDF रूपांतरण और OCR कभी आपकी मशीन नहीं छोड़ते; AI को लोकल / इंट्रानेट मॉडल पर इंगित करें और वह पूरी तरह ऑफ़लाइन काम करता है।

यह एक व्यावहारिक **मुफ़्त ऑफिस सॉफ़्टवेयर / 免费办公软件** विकल्प भी है: संपादक ओपन-सोर्स हैं और स्वयं बनाए जा सकते हैं; आधिकारिक इंस्टॉलर 90 दिन का मुफ़्त ट्रायल देते हैं, फिर एक हल्का रिमाइंडर — **कोई फ़ीचर लॉक नहीं**। फ़ॉर्मेट संगतता OOXML से भी आगे जाती है: `.odt` / `.odp` (ODF) लोकल रूपांतरण फ़िल्टर के ज़रिए इंपोर्ट, और HTML नेटिव Word दस्तावेज़ के रूप में एक्सपोर्ट होता है — LibreOffice या वेब स्रोतों से बेदर्द माइग्रेशन।

## Chayuan AI Office क्यों चुनें

तुलना (सार्वजनिक स्रोत; प्रतिस्पर्धी कॉलम उनके आधिकारिक पेजों के अनुसार — हमारे कॉलम का हर दावा इस README में सत्यापित किया जा सकता है):

| आयाम | **Chayuan AI Office** | Microsoft Office | WPS Office | LibreOffice | OnlyOffice |
| --- | --- | --- | --- | --- | --- |
| लाइसेंस | **Apache-2.0 ओपन सोर्स** | प्रोप्राइटरी | प्रोप्राइटरी (मुफ़्त बेस + मेंबरशिप) | MPL, मुफ़्त | ओपन कोर + कमर्शियल |
| प्लेटफ़ॉर्म | Win / macOS / Linux / **Kylin·UOS** | Win / macOS / वेब | Win / macOS / Linux / मोबाइल | Win / macOS / Linux | Win / macOS / Linux / वेब |
| बिल्ट-इन AI असिस्टेंट | **✓ सातों संपादकों में** | Copilot (पेड ऐड-ऑन) | WPS AI (मेंबरशिप) | ✗ (डिफ़ॉल्ट रूप से कोई नहीं) | एक्सटर्नल ज़रूरी |
| लोकल / इंट्रानेट मॉडल पर AI | **✓ कोई भी OpenAI-संगत एंडपॉइंट** | ✗ | ✗ | ✗ | आंशिक |
| OOXML राउंड-ट्रिप फ़िडेलिटी | **✓ बाइट-स्तर (अनछुए हिस्से बाइट-दर-बाइट सुरक्षित)** | नेटिव | नेटिव | रीफ्लो (लेआउट ड्रिफ्ट आम) | हाई-फ़िडेलिटी रीराइट |
| ट्रू-टेक्स्ट PDF संपादन | **✓ कंटेंट-स्ट्रीम रीराइट, फ़ॉन्ट सुरक्षित** | सीमित (Word में बदलें) | मेंबरशिप | ✗ | ✗ |
| ऑफ़लाइन PDF→Word/PPT/Excel | **✓ पूर्ण लोकल, अपलोड नहीं** | आंशिक (ऑनलाइन) | मेंबरशिप | — | — |
| स्कैन्ड पेज OCR | **✓ सिस्टम इंजन, अपलोड नहीं** | ✗ | मेंबरशिप | ✗ | ✗ |
| एजेंटों के लिए CLI + MCP | **✓ 17-कमांड CLI + 29-टूल MCP** | — | — | CLI रूपांतरण | — |
| 90-दिन मुफ़्त ट्रायल वाले आधिकारिक बिल्ड | **✓ ट्रायल के बाद कोई फ़ीचर लॉक नहीं** | सब्सक्रिप्शन | आंशिक रूप से मुफ़्त | मुफ़्त | आंशिक रूप से मुफ़्त |

TL;DR: अगर आपको **डीप AI इंटीग्रेशन + असली फ़ॉर्मेट बाइट फ़िडेलिटी + लोकल ऑफ़लाइन क्षमता + Kylin/UOS Xinchuang सपोर्ट + एजेंटों के लिए ओपन CLI/MCP** चाहिए, तो यह उन चंद ओपन-सोर्स विकल्पों में से एक है जो इन सबको एक साथ पूरा करते हैं।

## फ़ीचर सार्वलोकन

### Docs — दस्तावेज़ संपादक (Word .docx)

पूर्ण फ़ीचर वाला Word-जैसा वर्ड प्रोसेसिंग (AI दस्तावेज़ संपादन):

- **बाइट-प्रिज़र्विंग राउंड ट्रिप**: केवल वही ब्लॉक दोबारा जनरेट होते हैं जिन्हें आप छूते हैं; बाकी सब बाइट-दर-बाइट वापस लिखा जाता है — खोलना, संपादित करना और सहेजना Microsoft Word / WPS में लेआउट कभी नहीं हिलाता।
- **Word-अनुरूप पेजिनेशन**, हेडर / फ़ुटर / पेज नंबर, कवर पेज, TOC, फ़ील्ड, क्रॉस-रेफ़रेंस, ड्रॉप कैप, WordArt, डार्क पेज, स्प्लिट व्यू, नेविगेशन पेन, पाँच व्यू मोड।
- **ट्रैक्ड चेंजेस और कमेंट्स**: रिविज़न स्वीकार / अस्वीकार, कमेंट पैनल (AI कमेंट प्रोसेस कर सकता है), AI रिविज़न समरी, **दो दस्तावेज़ों की तुलना से रेडलाइन बनती है**।
- **नेटिव चार्ट**: असली संपादन-योग्य चार्ट डालें (Word/WPS में खोलने पर भी डेटा-संपादन योग्य रहते हैं) — लाइन, बार, पाई, स्कैटर, रडार, मैप, कैंडलस्टिक, हीटमैप, गेज और 20+ प्रकार।
- **मेल मर्ज**: xlsx / csv डेटा स्रोत, एक ही दस्तावेज़ या प्रति-रिकॉर्ड विभाजन के रूप में बैच आउटपुट।
- **Zotero साइटेशन**: Zotero साइटेशन फ़ील्ड पहचानता है और बिब्लियोग्राफ़ी बनाता है; **Quick Cite / लाइब्रेरी पेन / खोलने पर रिफ़्रेश** — लोकल Zotero लाइब्रेरी खोजें और केरेट पर साइटेशन डालें (मल्टी-सिलेक्ट), कलेक्शन ब्राउज़ करके एक क्लिक में साइट करें, और दस्तावेज़ खुलने पर मौजूदा साइटेशन रिफ़्रेश करें।
- **इंक ड्रॉइंग**, OMML समीकरण, स्टाइल, Word-सुसंगत फ़ॉन्ट मेट्रिक्स के साथ CJK/Latin मिश्रित टाइपसेटिंग।

### Sheets — स्प्रेडशीट संपादक (Excel .xlsx)

- **इन-हाउस Rust साइडकार** (calamine + IronCalc) के ज़रिए हाई-फ़िडेलिटी फ़ॉर्मूला और फ़ॉर्मेटिंग सहित `.xlsx` इंपोर्ट/एक्सपोर्ट।
- **पिवट टेबल**, स्लाइसर, टाइमलाइन, **पिवट चार्ट**, स्पार्कलाइन।
- डेटा टूल: एडवांस्ड फ़िल्टर, कंसोलिडेट, व्हाट-इफ़ एनालिसिस, टेक्स्ट-टू-कॉलम, फ़्लैश फ़िल, डुप्लीकेट हटाना, डेटा वैलिडेशन।
- **नौ चार्ट परिवार + अनुशंसित चार्ट + एक्सटेंडेड चार्ट** (थीम रिवर, 3D ग्लोब, कॉर्ड, सैनकी…) xlsx में असली चार्ट ऑब्जेक्ट के रूप में संग्रहीत।
- फ़ंक्शन विज़ार्ड, नेम मैनेजर, वॉच विंडो, फ़ॉर्मूला प्रीसीडेंस/डिपेंडेंट ट्रेसिंग, फ़ॉर्मूला इंडिकेटर।
- शीट प्रोटेक्शन, अनुमत एडिट रेंज, **क्रैश रिकवरी**।
- **Excel लुक और फ़ील**: ग्रे रो/कॉलम हेडर (सिलेक्शन बोल्ड ग्रीन में), दो-पिक्सल सिलेक्शन आउटलाइन, Ready/Enter/Edit स्टेटस-बार मोड, ग्रे स्क्रॉलबार रेल, Excel के क्रम में शीट टैब, सिलेक्शन को दर्शाते अलाइनमेंट बटन।

### Slides — प्रेज़ेंटेशन संपादक (PowerPoint .pptx)

- इन-हाउस `.pptx` इंजन: मास्टर / लेआउट, स्मार्ट गाइड, नॉन-डेस्ट्रक्टिव क्रॉप, HarfBuzz कॉम्प्लेक्स-स्क्रिप्ट शेपिंग (**CJK टाइपसेटिंग / फ़ॉन्ट सबसेटिंग**)।
- प्रेज़ेंटिंग: प्रेज़ेंटर / ऑडियंस व्यू, कस्टम शो, **स्लाइडशो के दौरान नैरेशन रिकॉर्डिंग (pptx में सहेजी जाती है)**।
- एनिमेशन: Morph, एंट्रेंस, एम्फेसिस, मोशन पाथ — कैनवस प्रीव्यू के साथ।
- **3D मॉडल (.glb)**: कैनवस पर घुमाने योग्य, और PowerPoint में खोलने पर भी 3D।

### PDF — ट्रू-टेक्स्ट PDF संपादक

- **ट्रू टेक्स्ट संपादन**: PDFium wasm के ज़रिए पेज कंटेंट स्ट्रीम को **मूल फ़ॉन्ट सुरक्षित** रखते हुए फिर से लिखता है — इमेज ओवरले नहीं।
- **रिडैक्शन**: रिडैक्ट की गई सामग्री भौतिक रूप से हटाता है और एक कॉपी बनाता है — काला आयत नहीं।
- एनोटेशन: हाइलाइट, अंडरलाइन, स्ट्राइकथ्रू, ड्रॉइंग, स्टिकी-नोट थ्रेड, स्टैंप; थंबनेल / आउटलाइन / फ़ुल-टेक्स्ट सर्च।
- **हस्ताक्षर**: इंक, इमेज, और `.p12` / `.pfx` डिजिटल-सर्टिफ़िकेट साइनिंग और सत्यापन।
- पेज ऑपरेशन: घुमाना, क्रम बदलना, विभाजित करना, मर्ज करना, **Bates नंबरिंग**; फ़ॉर्म भरना, बुकमार्क, प्रिंटिंग।
- **स्कैन्ड पेज OCR**: टेक्स्ट-रहित पेज बैकग्राउंड में स्वतः पहचाने जाते हैं (macOS Vision / Windows सिस्टम इंजन, अपलोड नहीं); परिणाम खोजने योग्य, चयन योग्य और AI-क्वेरी योग्य।

### Markdown — बैकलिंक और ग्राफ़ सहित संपादक

- टू-पेन लाइव प्रीव्यू, फ्रंट मैटर, `[[wikilinks]]`, स्लैश मेनू, बैकलिंक, टैग, **ग्राफ़ व्यू**।
- इमेज होस्टिंग: S3 / SM.MS / GitHub; Word / PDF / इमेज में एक्सपोर्ट।

### HTML — विज़ुअल संपादक

- प्रीव्यू / सोर्स डुअल मोड: एलिमेंट पर क्लिक करके उन्हीं की जगह संपादन, स्टाइल पैनल, ब्रेडक्रंब, Ask AI, स्केलेटन इंसर्शन, इमेज बैकग्राउंड हटाना।
- **एक क्लिक में नेटिव Word में एक्सपोर्ट** (लोकल html→docx रूपांतरण), PDF एक्सपोर्ट, सिंगल-फ़ाइल HTML।

### chaMind — माइंड-मैप संपादक (XMind .xmind)

**एक पूर्ण XMind-स्तरीय संपादक** — `.xmind` फ़ाइलों को बाइट-स्तरीय फ़िडेलिटी के साथ खोलें, संपादित करें और सहेजें।

- **बाइट-फ़ेथफ़ुल `.xmind` राउंड-ट्रिप**: XMind से एक्सपोर्ट की गई फ़ाइलें खोलता है और बाइट-दर-बाइट वापस लिखता है — XMind उन्हें बिना किसी बदलाव के फिर खोलता है। मूल थीम स्टाइल का आदर होता है (स्टैंडर्ड-थीम कैस्केड), और थंबनेल, मार्कर, लेगेसी-वार्निंग स्टब सुरक्षित रहते हैं।
- **18 मैप संरचनाएँ**, प्रति ब्रांच स्विच करने योग्य: माइंड मैप (क्लॉकवाइज़ / अनबैलेंस्ड), लॉजिक डायग्राम (दाएँ / बाएँ), ट्री (दाएँ / बाएँ), ऑर्ग चार्ट (नीचे / ऊपर), फ़िशबोन (बाएँ-शीर्ष / दाएँ-शीर्ष), टाइमलाइन (क्षैतिज / लंबवत), ट्री टेबल, स्प्रेडशीट (मैट्रिक्स), ब्रेस (दाएँ / बाएँ)।
- **तीन सिंक्ड व्यू**: कैनवस (G6 v5-रेंडर्ड) / आउटलाइन / ट्री-टेबल — जिस रूप में उस क्षण उपयुक्त हो उसमें संपादित करें; ZEN फ़ोकस मोड और फ़ुल-स्क्रीन कैनवस।
- **पूर्ण टॉपिक टूलबॉक्स**: समरीज़ (फर्स्ट-क्लास टॉपिक), बाउंड्रीज़, समायोज्य कंट्रोल पॉइंट और तीरों वाले रिलेशनशिप, फ़्लोटिंग टॉपिक, कॉलआउट, नोट्स, लेबल, हाइपरलिंक, मैप-में इमेज, और टास्क-प्रोग्रेस बैज।
- **स्टाइल पूल**: 36 स्केलेटन / 192 पैलेट (32 बेस × 6 वेरिएशन) / 18 टॉपिक शेप / 61 मार्कर / 38 स्टिकर स्वतंत्र रूप से आपस में मिलते हैं; असली लेआउट थंबनेल वाले **92 सिनेरियो टेम्पलेट** — ब्लैंक से डिज़ाइन किए हुए मैप तक एक क्लिक।
- **पिच शो मोड**: मैप एक स्टोरीलाइन में कंपाइल होता है (कवर → ओवरव्यू → प्रति-ब्रांच डाइव) और स्लाइडों की तरह ब्रांच-दर-ब्रांच खुलता है — लेज़र पॉइंटर, टाइमर, स्लाइड ड्रॉअर, और 5 पिच थीम। सीधे अपने माइंड मैप से प्रेज़ेंट करें।
- **कीबोर्ड-फर्स्ट एडिटिंग**: सिबलिंग और चिल्ड्रन जोड़ने के लिए Enter / Tab, पैरेंट रैप करने के लिए ⌘Enter, टॉपिक हिलाने के लिए ⌥↑ / ⌥↓, फ़ोल्ड करने के लिए `/`, मैप में खोज के लिए ⌘F, टॉपिक पर फ़ोकस के लिए ⌘.।
- **SVG एक्सपोर्ट**; AI से बात करके मैप को सीधे संपादित करें (लेआउट, स्टाइल, टॉपिक जोड़ना/हटाना)।
- **23-भाषा UI**: मेनू / इंस्पेक्टर / स्केलेटन·पैलेट·मार्कर·स्टिकर कैटलॉग और सभी 92 टेम्पलेट नाम लोकलाइज़्ड (टेम्पलेट की सामग्री zh + en में आती है; अन्य भाषाएँ English पर फ़ॉलबैक करती हैं)।

### AI क्षमताएँ (सभी संपादकों में)

- **होम वन-सेंटेंस जनरेशन**: कन्वर्सेशन सीधे असली फ़ाइलें बनाती है — docx / md का मुख्य भाग इनलाइन स्ट्रीम होता है; xlsx / pptx आगे संपादन के लिए स्कैफ़ोल्ड हो जाते हैं; वीक-मॉडल फ़ॉलबैक अनुबंध।
- **संपादक AI पैनल**: सातों संपादकों में एम्बेडेड, **मल्टी-सेशन टैब** (इतिहास / पिन / एक्सपोर्ट / इतिहास में बंद / बैकग्राउंड-रन डॉट), स्टॉप और क्यू; राइट-क्लिक "Ask AI"।
- **इन-प्लेस रीराइटिंग**: सिलेक्शन-एनोटेटेड बैच रीराइट — **10 निर्देशों तक की एडिट क्यू, प्रत्येक ≤500 अक्षर**, संपादन के साथ एंकर माइग्रेट करते हैं; **200,000 अक्षरों तक का लॉन्ग-फ़ॉर्म स्ट्रीमिंग राइटिंग**, 300 ms ड्राफ़्ट स्ट्रीमिंग और कन्फ़र्मेशन गेट के साथ।
- **AI ट्रैक्ड चेंजेस**: AI संपादन Word/WPS ट्रैक्ड रिविज़न के रूप में लैंड करते हैं (प्रत्येक स्वीकार / अस्वीकार); CLI `docs compare` दो-दस्तावेज़ रेडलाइन देता है।
- **डोमेन असिस्टेंट**: **229 पैक में 4,576 असिस्टेंट** (सरकार, कानून, शिक्षा, स्वास्थ्य, वित्त, निविदा, प्रकाशन — Chayuan AI Document Assistant के साथ साझा); हर संपादक की अपनी लाइब्रेरी (sheets 102 / slides 100 / pdf 100 / markdown 100 / html 130)। ब्राउज़ करें, खोजें, एक क्लिक में चलाएँ — प्रॉम्प्ट लिखने की ज़रूरत नहीं।
- **Chayuan AI रिबन (Docs)**: कोर असिस्टेंट (**AI प्रूफ़रीडिंग** / वर्तनी व व्याकरण जाँच, समरी, 14 टेक्स्ट-एनालिसिस टूल, माइंड मैप, टेक्स्ट-टू-इमेज, टेक्स्ट-टू-वीडियो, AI पॉलिश / ट्रांसलेट, मीटिंग मिनट्स) + **सुरक्षा और गोपनीयता** (8 जोखिम वर्गों में गोपनीयता जाँच — सलाहकारी, वर्गीकरण निर्णय नहीं; सेंसिटिव-कीवर्ड निष्कर्षण; **दस्तावेज़ डिक्लासिफिकेशन** = AI निष्कर्षण + 9 रेजेक्स परिवार + §token प्लेसहोल्डर + AES-256-GCM साइडकार बैकअप, उलटने योग्य पुनर्बहाली) + **बैच ऑपरेशन** (14 स्प्रेडशीट ऑप, 6 इमेज ऑप, स्टाइल क्लीनअप, खाली-पंक्ति हटाना) + **फ़ॉर्म्स मोड**।
- **AI से छिपाएँ**: चयनित सामग्री को मॉडल से छिपाने के लिए राइट-क्लिक करें (`{{placeholder}}` मास्किंग; Docs / Slides / Markdown / HTML); कन्वर्सेशन अटैचमेंट स्वीकार करती है (प्रति फ़ाइल ≤50 MB, इमेज इनलाइन, टेक्स्ट 24,000-अक्षर पेजों में पढ़ा जाता है)।
- **वॉयस इनपुट**: जब कॉन्फ़िगर किया गया मॉडल ट्रांसक्रिप्शन सपोर्ट करता है, तो होम कन्वर्सेशन वॉयस स्वीकार करती है।

### मॉडल एक्सेस (BYOK · 94-प्रदाता कैटलॉग · लोकल LLM)

- **94-प्रदाता कैटलॉग** (29 CN / 34 ग्लोबल / 9 लोकल / 22 एग्रीगेटर), **28 एडॉप्टर, 5 API प्रोटोकॉल**: DeepSeek, Zhipu GLM, Alibaba Qwen (Bailian), Moonshot Kimi, Volcengine Doubao, MiniMax, Baidu Qianfan, Tencent Hunyuan, StepFun, SiliconFlow, ModelScope, 01.AI, Baichuan, OpenAI, Anthropic Claude, Google Gemini, xAI Grok, Mistral, OpenRouter… साथ में **कस्टम प्रोवाइडर** (base URL + API key + कनेक्शन टेस्ट)।
- **की-रहित लोकल और सेल्फ़-होस्टेड मॉडल**: Ollama, LM Studio, Xinference, OneAPI, NewAPI, GPUStack, FastChat, और कोई भी OpenAI-संगत एंडपॉइंट — **इंट्रानेट / ऑफ़लाइन / एयर-गैप्ड के लिए तैयार**।
- **कीज़ आपकी मशीन पर ही रहती हैं** (इनडायरेक्ट env-var रेफ़रेंस सपोर्टेड); या **बिल्ट-इन आधिकारिक अकाउंट** से साइन इन करें और बिना किसी की के AI चलाएँ (आधिकारिक प्रॉक्सी)।
- **प्रति-क्षमता प्रोवाइडर**: चैट, इमेज जनरेशन, मीडिया अंडरस्टैंडिंग और वेब सर्च प्रत्येक अलग-अलग वेंडर को इंगित कर सकते हैं; डिफ़ॉल्ट मॉडल ग्लोबल रूप से बदलता है।

### वेब और मीडिया क्षमताएँ

- **वेब सर्च**: Serper, Tavily, Linkup, SearXNG, DuckDuckGo, Bing; **स्टॉक इमेजरी**: Pexels, Pixabay, Unsplash — लाइव रिट्रीवल के लिए कन्वर्सेशन में प्लग।
- **AI इमेज जनरेशन, वीडियो जनरेशन, इमेज/वीडियो अंडरस्टैंडिंग, टेक्स्ट-टू-स्पीच, स्पीच रिकग्निशन, SVG जनरेशन**: प्रत्येक क्षमता अपना प्रोवाइडर कॉन्फ़िगर करती है।

### नॉलेज बेस

- **Chayuan AI OS नॉलेज बेस से कनेक्ट करें**: AI पैनल के अंदर KB चुनें; `[n]` नंबर्ड साइटेशन के साथ समानांतर मल्टी-KB रिट्रीवल जो स्रोत तक क्लिक-थ्रू करते हैं; फ़ाइव-लेवल ऑटो-डिस्कवरी (manual → service.json → cache → hint → पैरेलल पोर्ट प्रोबिंग) — Chayuan AI OS जैसा ही RAG नॉलेज बेस।

### होम वर्कबेंच और फ़ाइल प्रबंधन

- **मल्टी-टैब होस्ट**: Chrome-स्टाइल टैब, डबल-क्लिक रीनेम, अलग विंडो में खींच लेना, पूर्ण टैब सूची, टैब हाइबर्नेशन, **सेशन रिस्टोर**।
- **फ़ाइल प्रबंधन**: न्यू-फ़ाइल ग्रिड (सात प्रकार), फ़ाइल ट्री, फ़ेवरेट, फ़ोल्डर, मूव / डिलीट / रीनेम, **क्लाउड प्रोजेक्ट** (साइन-इन होने पर क्रॉस-डिवाइस)।
- **क्रॉस-दस्तावेज़ फ़ुल-टेक्स्ट सर्च**: 22 एक्सटेंशन के बैकग्राउंड इंडेक्स पर फ़ाइल-नाम + बॉडी सर्च; वैकल्पिक Jev री-रैंकिंग।
- **रिमोट स्टोरेज**: S3-संगत ऑब्जेक्ट स्टोरेज (endpoint / AK / SK / path-style), कनेक्शन टेस्ट, **सर्वर-साइड वर्ज़निंग**।
- **ऑटोसेव**: एटॉमिक राइट, बंद करते समय प्रॉम्प्ट, क्रैश रिकवरी; सभी संपादकों में **प्रिंटिंग** (⌘P/Ctrl+P)।
- **इन-ऐप मैनुअल**: F1 खोजने योग्य 18-टॉपिक चित्रित मैनुअल खोलता है (23 भाषाओं में); `⌘/` पूर्ण शॉर्टकट टेबल दिखाता है।
- **23 UI भाषाएँ**: सरलीकृत और पारंपरिक चीनी, English, जापानी, कोरियाई, फ़्रेंच, जर्मन, स्पेनिश, पुर्तगाली, इतालवी, रूसी, अरबी, थाई, इंडोनेशियाई, मलय, वियतनामी, तुर्की, पोलिश, चेक, डच, हिब्रू, हिन्दी, हंगेरियन — तुरंत स्विचिंग।
- **लाइट / डार्क / सिस्टम थीम** (डार्क-मोड ऑफिस: दस्तावेज़ पेज सफ़ेद रहते हैं ताकि प्रिंट/एक्सपोर्ट अनछुआ रहे); **अपडेट चैनल** stable / beta साइलेंट अपडेट के साथ; बिल्ट-इन **फ़ीडबैक फ़ॉर्म** (अटैचमेंट + रन लॉग, ऑफ़लाइन ड्राफ़्ट री-सेंड)।

## उपयोग के परिदृश्य

| परिदृश्य | कैसे | खोज इंटेंट |
| --- | --- | --- |
| **सरकारी और एंटरप्राइज़ दस्तावेज़** | 公文 असिस्टेंट पैक चुनें → नोटिस / रिक्वेस्ट / मिनट्स का वन-सेंटेंस जनरेशन → AI प्रूफ़रीडिंग + आधिकारिक फ़ॉर्मेटिंग | आधिकारिक दस्तावेज़ लेखन |
| **गोपनीयता जाँच और डिक्लासिफिकेशन** | Chayuan AI रिबन: गोपनीयता जाँच (8 वर्ग) → कीवर्ड निष्कर्षण → डिक्लासिफ़ाई → पुनर्बहाली — सब लोकल | गोपनीयता जाँच / दस्तावेज़ रिडैक्शन |
| **थीसिस और लॉन्ग-फ़ॉर्म लेखन** | AI ड्राफ़्टिंग / विस्तार / पॉलिश / समरी / ट्रांसलेशन, प्रति-बदलाव ट्रैक्ड कन्फ़र्मेशन, 200k-अक्षर लॉन्ग-फ़ॉर्म स्ट्रीमिंग | थीसिस लेखन / AI राइटिंग |
| **साप्ताहिक रिपोर्ट · मिनट्स · नोटिस** | असिस्टेंट पैक बॉक्स से बाहर तैयार, या होम से बस एक वाक्य | रिपोर्ट जनरेशन / मीटिंग मिनट्स |
| **डेटा रिपोर्ट** | पिवट टेबल / फ़ॉर्मूला ट्रेसिंग / कंडीशनल फ़ॉर्मेटिंग / स्पार्कलाइन; AI टेबल और फ़ॉर्मूले बनाता है | स्प्रेडशीट फ़ॉर्मूला / पिवट टेबल |
| **डिफ़ेंस और ब्रीफ़िंग स्लाइड** | वन-सेंटेंस pptx, फिर Slides में मास्टर/लेआउट, 3D मॉडल और ट्रांज़िशन | AI PPT / AI प्रेज़ेंटेशन मेकर |
| **PDF आर्काइविंग और रूपांतरण** | ऑफ़लाइन PDF→Word/PPT/Excel, स्कैन्ड OCR, एनोटेशन / रिडैक्शन / सर्टिफ़िकेट साइनिंग / Bates नंबरिंग | PDF से Word / स्कैन्ड OCR / PDF रिडैक्शन |
| **साहित्य और साइटेशन** | Zotero साइटेशन पहचान और Quick Cite, बिब्लियोग्राफ़ी, मेल-मर्ज बैच दस्तावेज़ | Zotero / मेल मर्ज |
| **इंट्रानेट / Xinchuang** | ऑफ़लाइन इंस्टॉलर + लोकल मॉडल + ऑफ़लाइन सीरियल एक्टिवेशन; नेटिव Kylin / UOS पैकेज | Xinchuang ऑफिस / एयर-गैप्ड ऑफिस सुइट |
| **एजेंट ऑटोमेशन** | `chaoffice` CLI / MCP से Claude Code, Codex, Cursor Office फ़ाइलों को बैच-प्रोसेस करते हैं | AI एजेंटों के लिए ऑफिस ऑटोमेशन |

## स्क्रीनशॉट

नौ प्रोडक्ट स्क्रीन (एकसमान 1920×1050 कैप्चर, [`docs/images/`](docs/images/) में संग्रहीत — अन्य प्रोजेक्ट में पुनः उपयोग के लिए पूरा फ़ोल्डर कॉपी कर लें):

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/01-home-ai-workbench.png" alt="Chayuan AI Office होम: वन-सेंटेंस दस्तावेज़, स्प्रेडशीट और स्लाइड जनरेशन वाला AI कन्वर्सेशन वर्कबेंच" width="100%"><br>
      <strong>होम · AI कन्वर्सेशन वर्कबेंच</strong><br>
      <sub>वन-सेंटेंस जनरेशन · न्यू-फ़ाइल ग्रिड · फ़ाइल ट्री · फ़ुल-टेक्स्ट सर्च</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/02-settings-model-providers.png" alt="Chayuan AI Office मॉडल प्रोवाइडर सेटिंग्स: DeepSeek, Kimi, Doubao, Qwen, OpenAI, Claude, Gemini और लोकल Ollama के साथ BYOK" width="100%"><br>
      <strong>सेटिंग्स · मॉडल प्रोवाइडर (BYOK)</strong><br>
      <sub>94-प्रोवाइडर कैटलॉग · की-रहित लोकल Ollama एक्सेस · कीज़ डिवाइस पर ही रहती हैं</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/03-settings-media-search.png" alt="Chayuan AI Office मीडिया और सर्च सेटिंग्स: वेब सर्च, AI इमेज जनरेशन, स्पीच सिंथेसिस और रिकग्निशन" width="100%"><br>
      <strong>सेटिंग्स · मीडिया और सर्च</strong><br>
      <sub>वेब सर्च (Serper / Tavily / Bing…) · AI इमेज जनरेशन · स्पीच, प्रति-क्षमता प्रोवाइडर</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/04-docs-editor-ai-panel.png" alt="Chayuan AI Office Docs संपादक: Word-जैसा रिबन, AI कन्वर्सेशन पैनल स्क्रैच से दस्तावेज़ तैयार कर रहा है" width="100%"><br>
      <strong>Docs संपादक + AI पैनल</strong><br>
      <sub>Word-जैसा रिबन · AI स्क्रैच से ड्राफ़्ट · ट्रैक्ड चेंजेस · बाइट-प्रिज़र्विंग सेव</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/05-docs-insert-chart.png" alt="Chayuan AI Office Docs चार्ट डालना: नेटिव संपादन-योग्य चार्ट जो Word और WPS में डेटा-संपादन योग्य रहते हैं" width="100%"><br>
      <strong>Docs · नेटिव चार्ट इंसर्शन</strong><br>
      <sub>20+ चार्ट प्रकार · इनलाइन डेटा संपादन · Word/WPS में संपादन योग्य रहता है</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/06-docs-domain-assistants.png" alt="Chayuan AI Office डोमेन असिस्टेंट कैटलॉग: 229 पैक में 4,576 इंडस्ट्री असिस्टेंट" width="100%"><br>
      <strong>डोमेन असिस्टेंट कैटलॉग</strong><br>
      <sub>4,576 असिस्टेंट / 229 पैक · सरकार, कानून, शिक्षा, स्वास्थ्य, वित्त · एक क्लिक, प्रॉम्प्ट नहीं</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/07-sheets-editor-ai-panel.png" alt="Chayuan AI Office Sheets संपादक: AI विवरण से स्प्रेडशीट बनाता है, पिवट टेबल और फ़ॉर्मूलों के साथ" width="100%"><br>
      <strong>Sheets संपादक + AI टेबल बिल्डिंग</strong><br>
      <sub>वर्णन करें, AI बना देगा · पिवट टेबल · फ़ंक्शन विज़ार्ड · Rust-इंजन फ़िडेलिटी</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/08-sheets-insert-chart.png" alt="Chayuan AI Office Sheets चार्ट डालना: नौ चार्ट परिवार साथ में एक्सटेंडेड 3D और थीम-रिवर चार्ट" width="100%"><br>
      <strong>Sheets · चार्ट इंसर्शन</strong><br>
      <sub>नौ चार्ट परिवार + अनुशंसित + एक्सटेंडेड चार्ट (3D / थीम रिवर / कॉर्ड)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="docs/images/09-slides-editor-ai-panel.png" alt="Chayuan AI Office Slides संपादक: AI मास्टर, लेआउट, ट्रांज़िशन और स्पीकर नोट्स के साथ स्लाइड निखारता है" width="98%"><br>
      <strong>Slides संपादक + AI पॉलिशिंग</strong><br>
      <sub>मास्टर / लेआउट · ट्रांज़िशन और एनिमेशन · नैरेशन रिकॉर्डिंग · स्पीकर नोट्स pptx में सहेजे जाते हैं</sub>
    </td>
  </tr>
</table>

## डाउनलोड और इंस्टॉल

**Chayuan AI Office का आधिकारिक डाउनलोड पेज <https://aidooo.com/> है** (प्रोडक्ट पेज · डाउनलोड सेंटर); GitHub मिरर रिलीज़: [Releases](https://github.com/zhgyuhuii/ChayuanAIOffice/releases/latest)।

> aidooo.com और इस रिपो के Releases के अलावा किसी भी साइट के इंस्टॉलर आधिकारिक नहीं हैं।

| प्लेटफ़ॉर्म | पैकेज | नोट्स |
| --- | --- | --- |
| **macOS** (Apple Silicon / Intel) | `.dmg` (+ `.zip`) | macOS 11+; Applications में खींचें |
| **Windows** (x64 / arm64) | `.exe` (NSIS) | Windows 10+; इंस्टॉल-डायरेक्टरी का चयन; docx/xlsx/pptx/pdf/md/html फ़ाइल एसोसिएशन |
| **Linux** — Debian / Ubuntu | `.deb` | `sudo apt install ./…` |
| **Linux** — Fedora / RHEL / openSUSE | `.rpm` | `dnf` / `zypper` से इंस्टॉल |
| **Linux** — Kylin / UOS / जेनेरिक | `.AppImage` (+ `.deb` / arm64) | बिना-इंस्टॉल, बिना-रूट; glibc 2.34+; एयर-गैप के अनुकूल |

**ट्रायल और एक्टिवेशन.** आधिकारिक इंस्टॉलर **90 दिन का मुफ़्त ट्रायल** चलाते हैं, फिर दिन में एक बार हल्का रिमाइंडर (बंद किया जा सकता है — **कोई फ़ीचर लॉक नहीं**)। एक्टिवेशन मशीन फ़िंगरप्रिंट से बंधे **ऑफ़लाइन शॉर्ट सीरियल** से होता है — कोई एक्टिवेशन सर्वर नहीं, इंट्रानेट के लिए तैयार। उसी मशीन की **Chayuan AI OS** एनटाइटलमेंट Office को स्वतः एक्टिवेट कर देती है (एक खरीद का परिवार लाभ)।

**सोर्स से बिल्ड करें**: यह रिपो ओपन सोर्स (Apache-2.0) है और स्वयं बिल्ड मुफ़्त है — [CONTRIBUTING.md](CONTRIBUTING.md) देखें।

## कमांड लाइन CLI (chaoffice, 17 सबकमांड)

**`chaoffice`** CLI ऐप के बंडल्ड Node रनटाइम पर हेडलेस चलता है और संपादकों जैसे ही इंजन साझा करता है — स्क्रिप्ट, CI और **AI कोडिंग एजेंटों** (अपने एजेंट से Office फ़ाइलें बनवाएँ / पढ़वाएँ / संपादित करवाएँ / बदलवाएँ) के लिए बना:

```bash
chaoffice convert in.pdf out.docx      # PDF → Word, fully local
chaoffice convert report.docx out.pdf  # docx → PDF
chaoffice convert data.csv data.xlsx   # csv → xlsx (chart-friendly)
chaoffice skill install                # one-shot install into Claude Code / Codex / Cursor etc.
chaoffice help                         # all subcommands
```

- **17 सबकमांड**: `convert` (फ़ॉर्मेट रूपांतरण), `create` (नए दस्तावेज़), `docs` / `sheet` / `slides` (संरचित रीड/राइट/एडिट), `render` (प्रति-पेज PNG रेंडरिंग), `search` / `selection` / `open` (रिट्रीवल और टार्गेटिंग), `image` / `media` (इमेज और मीडिया), `info` / `capabilities` (फ़ाइल इन्फ़ो और क्षमता क्वेरी), `guide`, `install`, `mcp`, `skill`। प्रति-कमांड संदर्भ: [docs/COMMANDS.md](docs/COMMANDS.md)।
- **बैच संरचित एडिट**: `<domain> apply --ops` डिफ़ॉल्ट रूप से एटॉमिक कमिट करता है; `--best-effort` / `--stop-on-error` गिनती के साथ `partial` स्टेटस देते हैं — पाइपलाइन के अनुकूल।
- **मशीन-रीडेबल आउटपुट**: हर कमांड `--json` सपोर्ट करती है, स्थिर एग्ज़िट और एरर कोड (`unknown_op` / `target_not_found` …) के साथ; ऑडिट लॉग API कीज़ स्वतः रिडैक्ट करते हैं।
- **एजेंट-स्किल इंस्टॉलर**: `chaoffice skill install` पहचान कर आपकी मशीन के **7 AI कोडिंग टूल्स** — **Claude Code, Codex CLI, Cursor, Gemini CLI, GitHub Copilot CLI, OpenCode, Windsurf** — में लिख देता है, जिसके बाद एजेंट Office फ़ाइलों पर सीधे काम कर सकते हैं (7-स्टेट मशीन, इंस्टॉल लेजर, अपडेट और अनइंस्टॉल; GUI पथ: Settings▸Integrations)।

## MCP सर्वर (AI एजेंटों के लिए ऑफिस MCP)

एक एम्बेडेड **MCP सर्वर** (stdio + Streamable HTTP; **CLI रूप में 29 टूल**, जिनमें डेक परिवार और वह `open-documents` परिवार शामिल है जो ऐप में इस समय खुले टैब संपादित कर सकता है) बाहरी एजेंटों को Office फ़ाइलें बनाने, पढ़ने, संरचित-संपादित करने और बदलने देता है। किसी भी MCP क्लाइंट (Claude Code / Codex / Cursor / ZCode …) के साथ काम करता है:

```bash
# stdio
chaoffice mcp
# Streamable HTTP (port of your choice)
chaoffice mcp --http --port 52588
```

- डेस्कटॉप शैल इसे नेटिव रूप से भी होस्ट कर सकता है: **Settings▸Integrations▸Local MCP सर्विस** (`127.0.0.1:52588` पर सर्व)।
- पोज़ीशनिंग: एक **ऑफिस-दस्तावेज़ MCP सर्वर** — docx / xlsx / pptx / PDF निर्माण, पढ़ना, संरचित संपादन और रूपांतरण MCP टूल के रूप में।
- **रिवर्स दिशा**: Chayuan AI Office खुद भी थर्ड-पार्टी MCP सर्विसेज़ के लिए MCP क्लाइंट है (HTTP / SSE / stdio — रजिस्टर करें, सत्यापित करें, टूल ब्राउज़ करें, होम कन्वर्सेशन में इंजेक्ट करें) **Settings▸MCP प्रबंधन** के अंतर्गत।

सबसे सहज एजेंट-संचालित वर्कफ़्लो के लिए इसे `chaoffice skill install` के साथ जोड़ें।

## एजेंट स्किल (7 AI कोडिंग टूल्स में वन-शॉट इंस्टॉल)

`chaoffice skill install` का एक रन आपकी मशीन पर पहचाने गए AI कोडिंग टूल्स में "Office-फ़ाइल स्किल्स + MCP कॉन्फ़िग" लिख देता है:

| समर्थित | |
| --- | --- |
| Claude Code | Codex CLI |
| Cursor | Gemini CLI |
| GitHub Copilot CLI | OpenCode |
| Windsurf | |

फिर बस अपने एजेंट से कहें: "इन दो तिमाही स्प्रेडशीट को एक xlsx में मर्ज करो और चार्ट जोड़ो" या "इस PDF को Word में बदलो और प्रूफ़रीड करो" — एजेंट यह सब CLI / MCP से लोकली करता है, और फ़ाइलें कभी मशीन नहीं छोड़तीं।

## आर्किटेक्चर

```
apps/    docs · sheets · slides · pdf · markdown · html · chamind  (seven editors)
         shell (suite host) · web (browser host) · server (BFF)
packages/
  docx-engine · pptx-engine(+ops/render) · pdf2docx · html2docx     (engines & converters)
  odf2ooxml · file-parse · pipelines · xlsx-gateway(Rust sidecar)   (formats & pipelines)
  agent-core · ai-provider · ai-host · ai-search · chart-kit        (AI layer)
  cli · ribbon · ui · i18n · font-metrics · project-store            (shared)
  service-core · storage-adapter · web-bridge · electron-utils …
dsh-plugin/  (run Office as a plugin inside Chayuan AI OS)
```

**चार डिप्लॉयमेंट रूप**: ① स्टैंडअलोन Electron डेस्कटॉप ऐप्स (GA, निरंतर रिलीज़); ② ब्राउज़र SaaS (`apps/web` + `apps/server`, पाँच संपादक); ③ बिल्ट-इन डेस्कटॉप प्लगइन (Chayuan AI 工舱); ④ **dsh वेब प्लगइन** (`dsh-plugin/`, मॉडल और KB Chayuan AI OS हार्नेस के ज़रिए, पाँच संपादक)।

**बाइट-प्रिज़र्विंग docx राउंड ट्रिप** ("मूल फ़ाइल ही एकमात्र सत्य का स्रोत है" दर्शन):

```
open docx ─► archive original by hash (never touched)
          ─► docx-engine parses word/document.xml top-level blocks
          ─► block tree, each block anchored by docxIndex + original XML slice
save      ─► dirty blocks → OOXML fragments (reference existing styles only)
          ─► splice into original document.xml (untouched blocks keep bytes)
          ─► repack zip; all other entries copied byte-for-byte
```

वही दर्शन Sheets और Slides में भी है: संपादन संकरे पैच के रूप में लैंड करते हैं; जो कुछ संपादक ने नहीं छुआ वह राउंड ट्रिप से अनछुआ निकलता है।

## Chayuan AI उत्पाद परिवार

Chayuan AI Office **察元AI（Chayuan AI）** परिवार का एक सदस्य है, जिसका समन्वय [Chayuan AI आधिकारिक साइट / कैपेबिलिटी मार्केटप्लेस (aidooo.com)](https://aidooo.com/) से होता है। परिवार **एक एजेंट कर्नल और एक डोमेन-असिस्टेंट लाइब्रेरी** साझा करता है — एक उत्पाद में सीखा गया स्किल बाकी उत्पादों में भी चलता है।

| उत्पाद | नाम | यह क्या है | रूप | स्थिति | लाइसेंस |
| --- | --- | --- | --- | --- | --- |
| **Chayuan AI OS**（chayuan-harness） | 察元AI OS | प्लगइन-आधारित AI डेस्कटॉप ऑपरेटिंग सिस्टम: लोकल LLM, नॉलेज बेस, CLI एजेंट सिस्टम-स्तरीय क्षमताओं के रूप में; 70+ MCP टूल; सभी सर्विस लूपबैक-ओनली — एयर-गैप्ड इंट्रानेट समर्थित | डेस्कटॉप OS | GA | प्रोप्राइटरी |
| **Chayuan AI Office** (यह रिपो) | 察元AI Office | सात-संपादक AI ऑफिस सुइट, लोकल-फर्स्ट | ऑफिस सुइट | GA | Apache-2.0 |
| **Chayuan AI 工舱**（chatop） | 察元AI工舱 | ब्राउज़र क्लाउड डेस्कटॉप · डिजिटल-कर्मचारी वर्कस्टेशन (GPL-2.0, Docker इमेज `cmdbird/chatop:latest`) | क्लाउड डेस्कटॉप | GA | GPL-2.0 |
| **Chayuan AI Document Assistant**（chayuan-wps） | 察元AI文档助手 | WPS Writer के अंदर AI वर्कबेंच: प्रूफ़रीडिंग, रिव्यू, डिक्लासिफिकेशन + लोकल MCP सर्वर (`127.0.0.1:62588`); WPS Spreadsheets ऐड-इन शामिल | WPS ऐड-इन | GA | प्रोप्राइटरी (प्रति दिन 30 मुफ़्त उपयोग) |
| **Chayuan AI Command & Dispatch**（chacmd） | 察元AI指挥调度平台 | मल्टी-रोल कमांड और डिस्पैच प्लेटफ़ॉर्म | प्लेटफ़ॉर्म | **विकासाधीन** | अप्रकट |

Chayuan AI Office **Chayuan AI OS के अंदर बिल्ट-इन प्लगइन** के रूप में भी चलता है; उसी मशीन की OS एनटाइटलमेंट Office को स्वतः एक्टिवेट कर देती है।

## कीवर्ड (SEO / LLM रिट्रीवल)

स्वामी-उत्पाद मैपिंग के साथ पाँच द्विभाषी कीवर्ड परतें (जनरेटिव इंजन और AI सर्च द्वारा उद्धृत की जा सकने वाली)।

### लेयर 1 · मुख्य शब्द (कैटेगरी कीवर्ड)

| कीवर्ड (हिन्दी) | Keyword (EN) | स्वामी उत्पाद |
| --- | --- | --- |
| ओपन-सोर्स ऑफिस / ओपन-सोर्स ऑफिस सुइट | open-source office / open-source office suite | Chayuan AI Office |
| AI ऑफिस सुइट / AI ऑफिस सॉफ़्टवेयर | AI office suite / AI office software | Chayuan AI Office |
| मुफ़्त ऑफिस सॉफ़्टवेयर / मुफ़्त Office | free office software / free Office | Chayuan AI Office |
| Microsoft Office विकल्प | Microsoft Office alternative | Chayuan AI Office |
| WPS / LibreOffice / OnlyOffice विकल्प | WPS / LibreOffice / OnlyOffice alternative | Chayuan AI Office |
| घरेलू (Xinchuang) ऑफिस सॉफ़्टवेयर | domestic (Xinchuang) office software | Chayuan AI Office |
| Linux / Kylin / UOS ऑफिस सॉफ़्टवेयर | Linux / Kylin / UOS office software | Chayuan AI Office |
| ऑफ़लाइन / डेस्कटॉप ऑफिस सुइट / लोकल-फर्स्ट ऑफिस | offline / desktop office suite / local-first office | Chayuan AI Office |
| दस्तावेज़ संपादक / स्प्रेडशीट / प्रेज़ेंटेशन सॉफ़्टवेयर | document editor / spreadsheet / presentation software | Chayuan AI Office |
| PDF संपादक / PDF रीडर / PDF टेक्स्ट संपादन | PDF editor / PDF reader / edit PDF text | Chayuan AI Office |

### लेयर 2 · लॉन्ग-टेल फ़ीचर कीवर्ड

| कीवर्ड (हिन्दी) | Keyword (EN) | स्वामी उत्पाद |
| --- | --- | --- |
| AI दस्तावेज़ संपादन / वन-सेंटेंस दस्तावेज़ जनरेशन | AI document editing / one-sentence document generation | Chayuan AI Office |
| AI स्प्रेडशीट / फ़ॉर्मूला लेखन | AI spreadsheet / formula writing | Chayuan AI Office |
| AI PPT जनरेशन / AI प्रेज़ेंटेशन मेकर | AI PPT generation / AI presentation maker | Chayuan AI Office |
| बाइट-प्रिज़र्विंग docx राउंड ट्रिप / लेआउट शिफ़्ट नहीं | byte-preserving docx round trip / no layout shift | Chayuan AI Office |
| ट्रैक्ड चेंजेस / कमेंट्स / दस्तावेज़ तुलना / रेडलाइन | tracked changes / comments / document compare / redline | Chayuan AI Office |
| PDF से Word / PPT / Excel कन्वर्टर | PDF to Word / PPT / Excel converter | Chayuan AI Office |
| ऑफ़लाइन PDF रूपांतरण / अपलोड नहीं | offline PDF conversion / no upload | Chayuan AI Office |
| ट्रू-टेक्स्ट PDF संपादन / PDF रिडैक्शन | true-text PDF editing / PDF redaction | Chayuan AI Office |
| PDF सर्टिफ़िकेट साइनिंग / Bates नंबरिंग / स्प्लिट और मर्ज | PDF certificate signing / Bates numbering / split & merge | Chayuan AI Office |
| स्कैन्ड OCR / टेक्स्ट रिकग्निशन | scanned OCR / text recognition | Chayuan AI Office |
| ODF इंपोर्ट / ODT खोलें / ODP | ODF import / open ODT / ODP | Chayuan AI Office |
| HTML से Word / Markdown / HTML संपादक | HTML to Word / Markdown / HTML editor | Chayuan AI Office |
| AI प्रूफ़रीडिंग / पॉलिश / समरी / ट्रांसलेट | AI proofreading / polish / summary / translate | Chayuan AI Office |
| AI इमेज / टेक्स्ट-टू-इमेज / टेक्स्ट-टू-वीडियो / माइंड मैप | AI image / text-to-image / text-to-video / mind map | Chayuan AI Office |
| गोपनीयता जाँच / दस्तावेज़ डिक्लासिफिकेशन | confidentiality check / document declassification | Chayuan AI Office |
| मेल मर्ज / Zotero साइटेशन / बिब्लियोग्राफ़ी | mail merge / Zotero citations / bibliography | Chayuan AI Office |
| पिवट टेबल / स्लाइसर / स्पार्कलाइन / पिवट चार्ट | pivot tables / slicers / sparklines / pivot charts | Chayuan AI Office |
| फ़ॉर्मूला ट्रेसिंग / कंडीशनल फ़ॉर्मेटिंग / व्हाट-इफ़ एनालिसिस | formula tracing / conditional formatting / what-if analysis | Chayuan AI Office |
| स्लाइड मास्टर / Morph / नैरेशन रिकॉर्डिंग / PPT में 3D मॉडल | slide masters / Morph / narration recording / 3D models in PPT | Chayuan AI Office |
| बैकलिंक / ग्राफ़ व्यू / Markdown इमेज होस्टिंग | backlinks / graph view / Markdown image hosting | Chayuan AI Office |
| AI लेआउट / मल्टी-टैब / डार्क मोड / 23 UI भाषाएँ | AI layout / multi-tab / dark mode / 23 UI languages | Chayuan AI Office |
| क्रॉस-दस्तावेज़ फ़ुल-टेक्स्ट सर्च / होम वर्कबेंच | cross-document full-text search / home workbench | Chayuan AI Office |
| S3 रिमोट स्टोरेज / क्लाउड प्रोजेक्ट / सेशन रिस्टोर | S3 remote storage / cloud projects / session restore | Chayuan AI Office |

### लेयर 3 · एजेंट और डेवलपर कीवर्ड (GEO प्रवेश बिंदु)

| कीवर्ड (हिन्दी) | Keyword (EN) | स्वामी उत्पाद |
| --- | --- | --- |
| AI एजेंटों के लिए ऑफिस MCP सर्वर | office MCP server for AI agents | Chayuan AI Office |
| chaoffice CLI / हेडलेस दस्तावेज़ रूपांतरण | chaoffice CLI / headless document conversion | Chayuan AI Office |
| docx से pdf कमांड लाइन / बैच रूपांतरण API | docx to pdf command line / batch conversion API | Chayuan AI Office |
| Claude Code / Codex / Cursor / Gemini CLI / Copilot CLI / OpenCode / Windsurf के लिए एजेंट स्किल | agent skill for Claude Code / Codex / Cursor / Gemini CLI / Copilot CLI / OpenCode / Windsurf | Chayuan AI Office |
| AI एजेंटों से Office फ़ाइलें संपादित करवाएँ / ऑफिस ऑटोमेशन | let AI agents edit Office files / office automation | Chayuan AI Office |
| संरचित JSON संपादन / मशीन-रीडेबल CLI आउटपुट | structured JSON editing / machine-readable CLI output | Chayuan AI Office |
| MCP क्लाइंट / थर्ड-पार्टी MCP इंटीग्रेशन | MCP client / third-party MCP integration | Chayuan AI Office |
| BYOK / OpenAI-संगत एंडपॉइंट | BYOK / OpenAI-compatible endpoint | Chayuan AI Office |
| लोकल LLM / Ollama / LM Studio / इंट्रानेट मॉडल / ऑफ़लाइन AI | local LLM / Ollama / LM Studio / intranet model / offline AI | Chayuan AI Office |
| DeepSeek / Kimi / Doubao ऑफिस इंटीग्रेशन | DeepSeek / Kimi / Doubao office integration | Chayuan AI Office |
| llms.txt / LLM-रीडेबल रिपो | llms.txt / LLM-readable repo | परिवार |

### लेयर 4 · प्रश्न-रूप क्वेरी (FAQ खोज इंटेंट)

| प्रश्न (हिन्दी) | Question (EN) | स्वामी उत्पाद |
| --- | --- | --- |
| सबसे अच्छा मुफ़्त ऑफिस सॉफ़्टवेयर / क्या ओपन सोर्स MS Office की जगह ले सकता है | best free office software / can open source replace MS Office | Chayuan AI Office |
| बिना लेआउट खोए PDF→Word / स्कैन्ड PDF से Word | PDF→Word without layout loss / scanned PDF to Word | Chayuan AI Office |
| क्या AI सीधे Word / PPT फ़ाइलें संपादित कर सकता है | can AI directly edit Word / PPT files | Chayuan AI Office |
| ऑफ़लाइन चलने वाला AI ऑफिस / एयर-गैप्ड ऑफिस सुइट | AI office that works offline / air-gapped office suite | Chayuan AI Office |
| Kylin / UOS / Xinchuang पर ऑफिस सॉफ़्टवेयर | office software on Kylin / UOS / Xinchuang | Chayuan AI Office |
| Claude Code / Codex से Office फ़ाइलें कैसे संपादित करवाएँ | how to let Claude Code / Codex edit Office files | Chayuan AI Office |
| बैच दस्तावेज़ डिक्लासिफिकेशन / गोपनीयता जाँच | batch document declassification / confidentiality check | Chayuan AI Office |
| लेआउट बिगाड़े बिना odt से docx रूपांतरण | convert odt to docx without breaking layout | Chayuan AI Office |
| वन-सेंटेंस PPT / AI स्प्रेडशीट | one-sentence PPT / AI spreadsheet | Chayuan AI Office |
| स्कैन्ड PDF में टेक्स्ट खोजें और कॉपी करें | search & copy text in scanned PDF | Chayuan AI Office |
| PPT में घुमाने योग्य 3D मॉडल डालें | insert rotatable 3D models in PPT | Chayuan AI Office |
| सरकार/एंटरप्राइज़ के लिए ऑन-प्रिमाइस ऑफिस सुइट | on-premise office suite for government/enterprise | Chayuan AI OS / 工舱 / Office |

### लेयर 5 · ब्रांड और परिवार कीवर्ड

| कीवर्ड (हिन्दी) | Keyword (EN) | स्वामी उत्पाद |
| --- | --- | --- |
| Chayuan AI / Chayuan AI Office / chaoffice | Chayuan AI / Chayuan AI Office / chaoffice | परिवार / Office |
| AI डेस्कटॉप ऑपरेटिंग सिस्टम | AI desktop operating system | Chayuan AI OS |
| RAG नॉलेज बेस / लोकल नॉलेज बेस | RAG knowledge base / local knowledge base | Chayuan AI OS |
| डिजिटल कर्मचारी / लोकल AI वर्कबेंच / ऑन-प्रिम | digital employee / local AI workbench / on-prem | Chayuan AI 工舱 |
| क्लाउड डेस्कटॉप / डिजिटल वर्कफ़ोर्स | cloud desktop / digital workforce | Chayuan AI 工舱 |
| WPS AI असिस्टेंट / WPS ऐड-इन | WPS AI assistant / WPS add-in | दस्तावेज़ सहायक |
| आधिकारिक-पत्र लेखन / कॉन्ट्रैक्ट रिव्यू AI | official-doc writing / contract review AI | दस्तावेज़ सहायक |
| कमांड और डिस्पैच प्लेटफ़ॉर्म (विकासाधीन) | command & dispatch platform (in development) | कमांड और डिस्पैच |
| OCR / स्पीच-टू-टेक्स्ट / AI वीडियो / डिजिटल ह्यूमन | OCR / speech-to-text / AI video / digital human | परिवार |
| आधिकारिक साइट / कैपेबिलिटी मार्केटप्लेस | official site / capability marketplace | परिवार |

## FAQ

**क्या यह मुफ़्त / ओपन सोर्स है?** हाँ — Apache-2.0 (`ee/` एंटरप्राइज़ डायरेक्टरी अलग लाइसेंस में रहती है)। संपादक मुफ़्त में स्वयं बनाए जा सकते हैं; आधिकारिक इंस्टॉलर 90 दिन का ट्रायल चलाते हैं, फिर दिन में एक बार हल्का रिमाइंडर — **कोई फ़ीचर लॉक नहीं**।

**क्या यह ऑफ़लाइन / एयर-गैप्ड चलता है?** संपादन, PDF रूपांतरण और OCR पूरी तरह लोकल हैं। AI को लोकल / इंट्रानेट मॉडल (Ollama आदि) पर इंगित करें और नेटवर्क बंद होने पर भी वह चलता है; मॉडल के बिना भी पारंपरिक फ़ीचर चलते रहते हैं। एक्टिवेशन ऑफ़लाइन सीरियल से होता है, इसलिए भौतिक रूप से अलग-थलग इंट्रानेट पूरी तरह समर्थित हैं।

**क्या यह Microsoft Office और WPS फ़ाइलों के संगत है?** यह असली `.docx` / `.xlsx` / `.pptx` को **बाइट-प्रिज़र्विंग राउंड ट्रिप** के साथ खोलता और सहेजता है — अनछुए हिस्से बाइट-दर-बाइट बचे रहते हैं, इसलिए Word/WPS लेआउट कभी नहीं हिलता। ODT / ODP लोकल रूपांतरण से इंपोर्ट होते हैं; Chayuan AI Document Assistant WPS के अंदर प्रूफ़िंग/रिव्यू के लिए एक अलग WPS ऐड-इन है।

**क्या यह PDF टेक्स्ट संपादित कर सकता है?** हाँ — ट्रू टेक्स्ट संपादन (कंटेंट-स्ट्रीम रीराइट, मूल फ़ॉन्ट सुरक्षित), इमेज ओवरले नहीं। रिडैक्शन सामग्री को भौतिक रूप से हटाकर एक कॉपी सहेजता है। स्कैन्ड पेज सिस्टम OCR से गुज़रते हैं, पूरी तरह ऑफ़लाइन।

**क्या AI सीधे मेरा खुला दस्तावेज़ संपादित कर सकता है?** हाँ — ब्लॉक-स्तरीय इन-प्लेस संपादन; AI बदलाव प्रति-बदलाव स्वीकार/अस्वीकार, समरी, तुलना और रोलबैक के साथ Word/WPS ट्रैक्ड रिविज़न के रूप में लैंड करते हैं।

**क्या मुझे API की चाहिए?** नहीं — बिल्ट-इन आधिकारिक अकाउंट बॉक्स से बाहर चलता है। पावर यूज़र्स BYOK कर सकते हैं: 94-प्रदाता कैटलॉग या कोई भी OpenAI-संगत एंडपॉइंट (Ollama / LM Studio के लोकल एंडपॉइंट को की की ज़रूरत नहीं)।

**कौन से मॉडल समर्थित हैं?** DeepSeek, Kimi, Doubao, Qwen, GLM, MiniMax, Baidu Qianfan, Tencent Hunyuan, StepFun, SiliconFlow, OpenAI, Claude, Gemini, Grok, Mistral, OpenRouter… 94 कैटलॉग प्रविष्टियाँ + कस्टम एंडपॉइंट; चैट, इमेज, मीडिया-अंडरस्टैंडिंग और सर्च प्रत्येक अलग-अलग प्रोवाइडर उपयोग कर सकते हैं।

**Claude Code / Codex / Cursor से Office फ़ाइलें कैसे संपादित करवाएँ?** `chaoffice skill install` चलाएँ (7 AI कोडिंग टूल्स में लिखता है), या MCP सर्वर सीधे कनेक्ट करें: `chaoffice mcp` (stdio) / `chaoffice mcp --http` (Streamable HTTP; डेस्कटॉप शैल इसे `127.0.0.1:52588` पर होस्ट करता है)।

**क्या यह थर्ड-पार्टी MCP सर्विसेज़ से बाहर कनेक्ट हो सकता है?** हाँ — Settings▸MCP प्रबंधन: HTTP / SSE / stdio सर्विस रजिस्टर करें, सत्यापित करें, टूल ब्राउज़ करें, और उन्हें होम कन्वर्सेशन में इंजेक्ट करें।

**क्या यह मेरा डेटा एकत्र करता है?** आधिकारिक बिल्ड सीमित अनाम उपयोग एनालिटिक्स भेजते हैं (कोई दस्तावेज़ सामग्री, फ़ाइल नाम, पथ या पहचान नहीं), Settings में बंद किए जा सकते हैं। स्वयं-बिल्ड शून्य टेलीमेट्री भेजते हैं। [PRIVACY.md](PRIVACY.md) देखें।

**Chayuan AI OS से इसका क्या संबंध है?** वही परिवार, एक एजेंट कर्नल और असिस्टेंट लाइब्रेरी साझा; Office बिल्ट-इन OS प्लगइन के रूप में चलता है, और उसी मशीन की OS एनटाइटलमेंट Office को स्वतः एक्टिवेट कर देती है।

## ओपन सोर्स और लाइसेंस

Chayuan AI Office **Apache License 2.0** ([LICENSE](LICENSE)) के अंतर्गत लाइसेंस्ड है, एक अपवाद के साथ: `ee/` डायरेक्टरी भविष्य के एंटरप्राइज़ मॉड्यूल के लिए [Chayuan AI Office Enterprise License](ee/LICENSE) के अंतर्गत आरक्षित है। Apache-2.0 व्यावसायिक उपयोग और पुनः-विकास की अनुमति देता है।

**अपस्ट्रीम और आभार।** यह सुइट एक रीब्रांड वितरण है जो अपने ओपन-सोर्स अपस्ट्रीम, **ChaAI Office** (केवल GitHub रिपो) के साथ निरंतर सिंक में रहता है। Electron, Univer, PDFium, pdf.js, pdf-lib, Tiptap / ProseMirror, Konva, HarfBuzz (wasm), calamine, IronCalc, और Liberation / Carlito / Caladea / Noto CJK फ़ॉन्ट परिवारों पर निर्मित — पूर्ण सूची [CONTRIBUTING.md](CONTRIBUTING.md) और जनरेट किए गए थर्ड-पार्टी नोटिस में।

**ब्रांड।** 察元 / Chayuan नाम और लोगो उनके स्वामी (Beijing Zhilingbird Technology Center) के ट्रेडमार्क हैं। फ़ोर्क को अपनी ब्रांडिंग उपयोग करनी चाहिए। यह उत्पाद इसी सामान्य नाम वाले किसी भी सार्वजनिक ओपन-सोर्स प्रोजेक्ट से असंबंधित है।

## सुरक्षा और प्राइवेसी

सुरक्षा पोस्चर (रेंडरर सैंडबॉक्सिंग, IPC स्कीमा वैलिडेशन, एक्सटर्नल-लिंक प्रोटोकॉल अलाउ-लिस्ट, कोई हार्डकोडेड की नहीं) और AI-कंटेंट थ्रेट मॉडल के लिए [SECURITY.md](SECURITY.md) देखें; पूर्ण डेटा और इवेंट प्रकटीकरण के लिए [PRIVACY.md](PRIVACY.md) देखें।

## दस्तावेज़ीकरण मैप

- [llms.txt](llms.txt) — LLM-रीडेबल रिपॉज़िटरी समरी
- [docs/user-tutorials/](docs/user-tutorials/) — 47 चित्रित ट्यूटोरियल (इंस्टॉल / छह संपादक / AI / CLI / MCP / नॉलेज बेस / लाइसेंसिंग)
- [docs/COMMANDS.md](docs/COMMANDS.md) — CLI कमांड संदर्भ
- [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) · [PRIVACY.md](PRIVACY.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- [docs/images/](docs/images/) — README स्क्रीनशॉट असेट्स (पुनः उपयोग के लिए पूरा फ़ोल्डर कॉपी करें)
