// Shared by browser (offline) and server. Turns spoken Telugu/Hindi/English visit notes into a health record.
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.AshaParser = m;
})(this, function () {
  const SYM = [ // key, regex, telugu, hindi, danger
    ['swelling', /swell(?:ing)?|స్వెల్లింగ్|स्वेलिंग|oedema|edema|vaapu|vapu|soojan|వాపు|సూజన|सूजन|sujan/i, 'వాపు', 'सूजन'],
    ['headache', /head ?ache|హెడేక్|హెడ్ ఏక్|हेडेक|हेड एक|thala ?noppi|tala ?noppi|sar(?: ?dard| me(?:in)? dard)|sir(?: ?dard| me(?:in)? dard)|తలనొప్పి|सिरदर्द/i, 'తలనొప్పి', 'सिरदर्द'],
    ['bleeding', /bleed(?:ing)?|raktam|rakthasravam|khoon (?:aa|bah)|khun (?:aa|bah)|రక్తస్రావం|బ్లీడింగ్|ब्लीडिंग|खून (?:आ|बह)/i, 'రక్తస్రావం', 'ब्लीडिंग', true],
    ['blurred vision', /blur|kallu masaka|dhundla|dhundhla|మసక|धुंधला|dhundh/i, 'కళ్ళు మసక', 'धुंधला दिखना', true],
    ['nausea', /nausea|నాసియా|नॉशिया|vikaram|matli|వికారం|मतली/i, 'వికారం', 'मतली'],
    ['fever', /fever|ఫీవర్|फीवर|jvaram|bukhaar|జ్వరం|बुखार|bukhar|jwaram/i, 'జ్వరం', 'बुखार'],
    ['vomiting', /vomit(?:ing)?|వామిటింగ్|वोमिटिंग|वॉमिटिंग|vanthulu|vaanthulu|ulti|వాంతి|उल्टी/i, 'వాంతులు', 'उल्टी'],
    ['diarrhoea', /diarr?h?oea|virechanalu|dast|diarrhea|loose motion|విరేచన|दस्त/i, 'విరేచనాలు', 'दस्त'],
    ['abdominal pain', /(?:stomach|abdominal|belly) pain|kadupu(?: lo)? noppi|pet(?: me(?:in)?)? dard|కడుపు నొప్పి|पेट (?:में )?दर्द/i, 'కడుపు నొప్పి', 'पेट दर्द'],
    ['dizziness', /dizz(?:y|iness)?|డిజ్జీ|डिज़ी|chakkar|thala tirugu|తల తిర|चक्कर/i, 'తల తిరగడం', 'चक्कर'],
    ['weakness', /weak(?:ness)?|tired|వీక్‌నెస్|వీక్ గా|वीकनेस|neerasam|neeraasam|nirasam|kamjori|నీరసం|कमजोरी|kamzori/i, 'నీరసం', 'कमजोरी'],
    ['cough', /cough|daggu|khansi|khaansi|దగ్గు|खांसी|खाँसी/i, 'దగ్గు', 'खांसी'],
    ['breathing difficulty', /breath(?:ing)?|బ్రీతింగ్|ब्रीदिंग|oopiri|saans|ఊపిరి|सांस|साँस/i, 'ఊపిరి ఆడకపోవడం', 'सांस की तकलीफ', true],
    ['convulsions', /convuls(?:ion|ions)?|murcha|daura|seizure|\bfits\b|మూర్ఛ|दौरे|दौरा/i, 'మూర్ఛ', 'दौरे', true],
  ];
  const MOVE = /(?:no|less|reduced|not)\b.{0,15}\bmov|not moving|not kicking|baby movement (?:less|kam|taggindi|taggayi|takkuva)|(?:baby )?kadalika (?:ledu|ledhu|taggindi|taggayi|takkuva)|pillala kadalika (?:ledu|ledhu|taggindi|taggayi|takkuva)|hal ?chal (?:nahi|nahin|kam)|(?:బేబీ |పిల్లల )?కదలిక(?:లు)? (?:లేదు|తగ్గ(?:ింది|ాయి)?|తక్కువ)|हलचल (?:नहीं|कम)/i;
  const MEDS = [['iron tablets', /iron|ayran|aayran|\bifa\b|ఐరన్|आयरन/i], ['calcium', /calcium|calsium|kaalshiyam|కాల్షియం|క్యాల్షియం|कैल्शियम/i], ['TT injection', /\btt\b|tetanus|టీటీ|टीटी/i],
    ['ORS', /\bors\b|ఓఆర్ఎస్|ओआरएस/i], ['paracetamol', /paracetamol|పారాసెటమాల్|पैरासिटामोल/i], ['folic acid', /folic|ఫోలిక్|फोलिक/i]];
  const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, okati: 1, rendu: 2, moodu: 3, naalugu: 4, aidu: 5, aaru: 6, edu: 7, enimidi: 8, tommidi: 9, padi: 10, ఒకటి: 1, రెండు: 2, మూడు: 3, నాలుగు: 4, ఐదు: 5, ఆరు: 6, ఏడు: 7, ఎనిమిది: 8, తొమ్మిది: 9, పది: 10, वన్: 1, सेवन: 7, फोर: 4, फाइव: 5, सिक्स: 6, एट: 8, नाइन: 9, टेन: 10, वन: 1, टू: 2, थ्री: 3, టూ: 2, త్రీ: 3, ఫోర్: 4, ఫైవ్: 5, సిక్స్: 6, సెవెన్: 7, ఎయిట్: 8, నైన్: 9, టెన్: 10,
    एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5, छह: 6, छः: 6, सात: 7, आठ: 8, नौ: 9, दस: 10 };
  const NW = Object.keys(NUM).join('|');
  const PREG = /pregnan|garbham|garbh|గర్భ|गर्भ|expecting|ప్రెగ్నెన్సీ|प्रेगनेंट|प्रेगनेंसी|\banc\b|ప్రెగ్నె|प्रेग्नेंट/i, CHILD = /child|baby|bachcha|bachha|bacha|pilla|pillodu|బేబీ|బేబి|చైల్డ్|infant|newborn|kid|\bson\b|daughter|పాప|బాబు|శిశు|పిల్ల|बच्च|शिशु|नवजात/i;
  const NEG_B = /(?:\b(?:no|not|without|denies|nil|nahi|nahin|ledu|ledhu|kaadu|kaadhu)|नहीं|नही|లేదు|లేవు|కాదు)\s*$/i;
  const NEG_A = /^\s*[,.]?\s*(?:(?:tablets?|goli(?:s)?|matra|मात्रा|गोली|गोलियां|గోలీలు|మాత్రలు)\s+)?(?:లేదు|లేవు|లేకుండా|కాదు|नहीं|नही|nahi|nahin|ledu|ledhu|kaadu|kaadhu|no|not)(?:\s+(?:leta|leti|le|raha|rahi|taking|తీసుకోవడం|తీసుకోవడం లేదు))?/i;
  const num = s => (/^\d+$/.test(s) ? +s : NUM[s.toLowerCase()] || null);

  function clean(t) {
    return String(t || '').replace(/[౦-౯]/g, c => c.charCodeAt(0) - 0xC66).replace(/[०-९]/g, c => c.charCodeAt(0) - 0x966).replace(/\s+/g, ' ').trim();
  }
  function negated(t, i, len) { return NEG_B.test(t.slice(Math.max(0, i - 12), i)) || NEG_A.test(t.slice(i + len, i + len + 14)); }

  function getName(t) {
    const cap = n => n.replace(/\b[a-z]/g, c => c.toUpperCase());
    const stop = /^(?:ఏంటి|ఏంటమ్మా|ఏంటండి|ఏమిటి|ఏమిటమ్మా|ఓకే|సరే|అవును|మీరు|మీకు|మీ|మరి|అండి|అమ్మా|ok|okay|what|is|your|the|my|name|sir|madam|please|to|change|correct|hai|hain|mera|meri|naa|peru|undi|age|aged|weight|wt|bp|blood|pressure|ఏజ్|వయసు|వయస్సు|వెయిట్|బరువు|బీపీ|బిపి|వీటి|क्या|है|आपका|हाँ|ठीक|नाम|बताइए|उम्र|आयु|वजन|वेट|बीपी|ब्लड|प्रेशर|पేరు)$/i;
    let m = t.match(/(?:name\s+is|name|patient|peru|naam|పేరు|नाम)(?:\s*[:,;-]\s*|\s+)(.{1,60})/i);
    if (m) { const out = []; for (const x of m[1].split(/[\s,;:.?]+/).filter(Boolean)) { if (stop.test(x) || /^(?:నాకు|నేను|మా|ఆమెకు|ఆయనకు)$/i.test(x) || /\d/.test(x)) { if (out.length) break; continue; } out.push(x); if (out.length === 2) break; } if (out.length) return cap(out.join(' ')); }
    const L = '[\\p{L}\\p{M}]+';
    m = t.match(new RegExp(`^(${L}(?:\\s${L}){0,2})\\s*[,.]`, 'u')) || t.match(new RegExp(`^(${L})\\s+(?=\\d|is\\b|aged|pregnan|baby|child|infant|son\\b|daughter)`, 'iu'));
    if (!m) return null;
    const n = m[1].trim();
    if (PREG.test(n) || CHILD.test(n) || stop.test(n) || /^(?:bp|age|weight)/i.test(n)) return null;
    return cap(n);
  }

  function extract(text, language) {
    const t = clean(text), r = { patient_name: getName(t), age: null, age_months: null, category: 'other', pregnancy_month: null,
      bp_systolic: null, bp_diastolic: null, weight_kg: null, symptoms: [], medicines_given: [], notes: null,
      risk_flag: 'normal', risk_reason: null, follow_up_question: null, follow_up_field: null, raw_transcript: t, language: language || 'en-IN' };
    r.category = PREG.test(t) ? 'pregnancy' : CHILD.test(t) ? 'child' : 'other';
    let m = t.match(/(?:age|aged|एज|umar|umr|vayasu|ఏజ్|వయసు|వయస్సు|उम्र|आयु)\D{0,3}(\d{1,2})|(\d{1,2})\s*(?:years?|इयर्स|इयर|yrs?|saal|ఇయర్స్|ఇయర్|సంవత్సరాల|ఏళ్ల|ఏళ్ళ|साल|वर्ष)/i);
    if (m) r.age = +(m[1] || m[2]);
    const mo = new RegExp(`(\\d{1,2}|${NW})\\s*(?:th |nd |rd |st )?(?:months?|मंथ्स|मंथ|masam|maasam|mahine|mahina|nelalu|nelala|nela|నెలలు|నెలల|నెల|మంత్స్|మంత్|महीने|माह)|(?:month|నెల)\\s*(\\d{1,2})`, 'iu');
    m = t.match(mo);
    if (m) { const v = num(m[1] || m[2]); if (r.category === 'pregnancy' && v >= 1 && v <= 10) r.pregnancy_month = v; else if (r.category === 'child' && v) r.age_months = v; }
    m = t.match(/(\d{2,3})\s*(?:\/|by|over|bye|बाय|బై)\s*(\d{2,3})/i) || t.match(/(?:\bb\.?\s*p\.?\b|blood pressure|బి\s*\.?\s*పి|బీపీ|బిపి|बीपी|ब्लड प्रेशर)\D{0,12}(\d{2,3})\D{1,8}(\d{2,3})/i);
    if (m && +m[1] >= 60 && +m[1] <= 260 && +m[2] >= 30 && +m[2] <= 160 && +m[1] > +m[2]) { r.bp_systolic = +m[1]; r.bp_diastolic = +m[2]; }
    m = t.match(/(?:weight|वेट|wt|baruvu|vajan|wajan|వెయిట్|బరువు|वजन)\D{0,6}(\d{2,3}(?:\.\d)?)/i) || t.match(/(\d{1,3}(?:\.\d)?)\s*(?:kgs?|kilos?|కిలో|కేజీ|किलो|केजी)/i);
    if (m && +m[1] >= 1 && +m[1] <= 200) r.weight_kg = +m[1];
    const notes = [];
    for (const [k, re, , , danger] of SYM) { const x = re.exec(t); if (x && !negated(t, x.index, x[0].length)) r.symptoms.push(k); else if (x && danger) notes.push(`No ${k}`); }
    if (MOVE.test(t)) r.symptoms.push('reduced baby movement');
    for (const [k, re] of MEDS) { const x = re.exec(t); if (!x) continue; if (negated(t, x.index, x[0].length)) notes.push(`Not taken: ${k}`); else r.medicines_given.push(k); }
    const nv = t.match(new RegExp(`(\\d{1,2}|${NW})\\s*(?:weeks?|वीक्स|वीक|vaaralu|hafte|hafta|వీక్స్|వారాల|వారం|हफ्ते|हफ्ता)`, 'iu'));
    if (nv && /తర్వాత|after|later|बाद|చెకప్|checkup/i.test(t)) notes.push(`Next checkup in ${num(nv[1])} weeks`);
    r.notes = notes.length ? notes.join('; ') : null;
    return assess(r, t);
  }

  function assess(r, t) {
    const why = [], s = r.bp_systolic, d = r.bp_diastolic;
    if (s && (s >= 140 || d >= 90)) why.push(`High BP ${s}/${d}`);
    const danger = SYM.filter(x => x[4]).map(x => x[0]).concat('reduced baby movement');
    for (const k of r.symptoms || []) if (danger.includes(k)) why.push(k[0].toUpperCase() + k.slice(1));
    if ((r.symptoms || []).includes('headache') && /severe|bad|intense|తీవ్ర|ఎక్కువ|तेज|बहुत/i.test(t || '')) why.push('Severe headache');
    if ((r.symptoms || []).includes('fever') && /high|10[2-6]|తీవ్ర|तेज/i.test(t || '')) why.push('High fever');
    if (why.length) { r.risk_flag = 'refer'; r.risk_reason = why.join(', ') + ' - refer to health centre'; }
    else { r.risk_flag = 'normal'; r.risk_reason = null; }
    r.follow_up_question = r.follow_up_field = null;
    const ask = (f, q) => { if (!r.follow_up_field) { r.follow_up_field = f; r.follow_up_question = q; } };
    if (!r.patient_name) ask('name', "What is the patient's name?");
    if (r.category === 'other') ask('category', 'Is this a pregnant woman or a child?');
    if (r.category === 'pregnancy' && !r.pregnancy_month) ask('month', 'Which month of pregnancy?');
    if (!r.bp_systolic && r.category === 'pregnancy') ask('bp', 'What is the BP? Say like 120 by 80.');
    return r;
  }

  function readback(r, lang, noTail) {
    const L = (lang || 'en').slice(0, 2), idx = L === 'te' ? 2 : L === 'hi' ? 3 : 0;
    const syms = (r.symptoms || []).map(k => { const e = SYM.find(x => x[0] === k); return idx && e ? e[idx] : k; }).join(', ');
    const bp = r.bp_systolic ? { en: `BP ${r.bp_systolic} by ${r.bp_diastolic}. `, te: `బీపీ ${r.bp_systolic} బై ${r.bp_diastolic}. `, hi: `बीपी ${r.bp_systolic} बाय ${r.bp_diastolic}. ` }[L] || '' : '';
    const weight = r.weight_kg ? { en: `Weight ${r.weight_kg} kilograms. `, te: `బరువు ${r.weight_kg} కిలోలు. `, hi: `वजन ${r.weight_kg} किलो. ` }[L] || '' : '';
    const mon = r.pregnancy_month ? { en: `${r.pregnancy_month} months pregnant. `, te: `${r.pregnancy_month} నెలల గర్భిణి. `, hi: `${r.pregnancy_month} महीने की गर्भवती. ` }[L] || '' : '';
    const T = { en: [`Patient ${r.patient_name || 'unknown'}. `, 'Symptoms: ', 'Refer to the health centre. ', 'Say yes to save, or no to edit.'],
      te: [`రోగి పేరు ${r.patient_name || 'తెలియదు'}. `, 'లక్షణాలు: ', 'ఆరోగ్య కేంద్రానికి రిఫర్ చేయండి. ', 'సేవ్ చేయడానికి అవును, మార్చడానికి కాదు అనండి.'],
      hi: [`मरीज़ का नाम ${r.patient_name || 'अज्ञात'}. `, 'लक्षण: ', 'स्वास्थ्य केंद्र रेफर करें. ', 'सेव के लिए हाँ, बदलने के लिए नहीं कहें.'] }[L] || [];
    return T[0] + mon + weight + bp + (syms ? T[1] + syms + '. ' : '') + (r.risk_flag === 'refer' ? T[2] : '') + (noTail ? '' : T[3]);
  }

  const YES = /\b(?:yes|yeah|ok|okay|correct|right|confirm|save)\b|అవును|సరే|సరి|हाँ|हां|सही|ठीक/i, NO = /\b(?:no|wrong|change|edit|not)\b|కాదు|లేదు|వద్దు|नहीं|नही|गलत/i;

  const E_YES = /\b(?:yes|yeah|yep|ok|okay|done|over|finished|complete|ayipoyindi|ayindi|avunu|avnu|haan|haa|ji|theek|khatam)\b|అవును|అయిపోయింది|అయింది|సరే|హా|అంతే|हाँ|हां|हो गया|खत्म|पूरी|ठीक|बस/i;
  const NOW = /\b(?:no|nope|not yet|nahi|nahin|ledu|ledhu|kaadu|inka|inkaa|continue|wait|ruko|aur|ayipoledu)\b|కాదు|లేదు|ఇంకా|ఆగండి|అయిపోలేదు|అవ్వలేదు|కాలేదు|नहीं|नही|और|रुको|जारी/i;
  const NONE = /^(?:no|nope|nothing|nahi|nahin|ledu|ledhu|kaadu|ok|okay|fine|correct|sari|that'?s all|all good|all ok)\b|^(?:లేదు|లేవు|కాదు|అంతే|సరే|సరిగ్గా|नहीं|नही|बस|कुछ नहीं|ठीक है|सही)/i;
  // ctx 'end': is the conversation over? -> yes|no|null. ctx 'edit': any edits? -> none|edit|null
  function yesNo(t, ctx) {
    t = clean(t); if (!t) return null;
    if (ctx === 'edit') return NONE.test(t) && t.split(' ').length <= 5 ? 'none' : 'edit';
    return NOW.test(t) ? 'no' : E_YES.test(t) ? 'yes' : null;
  }
  // Apply a spoken correction on top of a record: overrides fields, adds symptoms/medicines, logs it in notes
  function applyEdit(r, text, quiet) {
    const e = extract(text, r.language);
    for (const k of ['patient_name', 'age', 'age_months', 'pregnancy_month', 'weight_kg']) if (e[k] != null) r[k] = e[k];
    if (e.bp_systolic) { r.bp_systolic = e.bp_systolic; r.bp_diastolic = e.bp_diastolic; }
    if (e.category !== 'other') r.category = e.category;
    for (const k of ['symptoms', 'medicines_given']) for (const x of e[k]) if (!(r[k] || []).includes(x)) (r[k] = r[k] || []).push(x);
    if (!quiet) { r.notes = [r.notes, 'Edit: ' + clean(text)].filter(Boolean).join('; '); r.raw_transcript = (r.raw_transcript || '') + ' [edit] ' + clean(text); }
    return assess(r, r.raw_transcript);
  }
  const answerKind = t => (NO.test(t) ? 'no' : YES.test(t) ? 'yes' : null);
  return { extract, assess, readback, answerKind, yesNo, applyEdit, clean };
});
