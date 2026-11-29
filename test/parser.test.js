const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../public/parser.js');

test('extracts Telugu name without including the following age label', () => {
  const record = P.extract('పేరు లక్ష్మి వయసు 25 బరువు 60 బీపీ 120 బై 80', 'te-IN');
  assert.equal(record.patient_name, 'లక్ష్మి');
  assert.equal(record.weight_kg, 60);
  assert.deepEqual([record.bp_systolic, record.bp_diastolic], [120, 80]);
});

test('extracts Hindi name without including the following age label', () => {
  const record = P.extract('नाम सीता उम्र 25 वजन 60 किलो बीपी 120 बाय 80', 'hi-IN');
  assert.equal(record.patient_name, 'सीता');
  assert.equal(record.weight_kg, 60);
  assert.deepEqual([record.bp_systolic, record.bp_diastolic], [120, 80]);
});

test('accepts a colon after the spoken name label and reads weight back', () => {
  const record = P.extract('పేరు: సీత బరువు 62 కిలోలు బీపీ 130 బై 85', 'te-IN');
  assert.equal(record.patient_name, 'సీత');
  assert.match(P.readback(record, 'te'), /బరువు 62 కిలోలు/);
});

test('extracts fields from across a complete Telugu conversation and retains it', () => {
  const transcript = 'నమస్కారం, నా పేరు లక్ష్మి. నాకు 25 సంవత్సరాలు. నేను 7 నెలల గర్భిణిని. బరువు 58 కిలోలు. బీపీ 120 బై 80. కొంచెం తలనొప్పి ఉంది. ఐరన్ మాత్రలు తీసుకుంటున్నాను.';
  const record = P.extract(transcript, 'te-IN');
  assert.equal(record.patient_name, 'లక్ష్మి');
  assert.equal(record.weight_kg, 58);
  assert.deepEqual([record.bp_systolic, record.bp_diastolic], [120, 80]);
  assert.equal(record.pregnancy_month, 7);
  assert.deepEqual(record.symptoms, ['headache']);
  assert.deepEqual(record.medicines_given, ['iron tablets']);
  assert.equal(record.raw_transcript, transcript);
});

test('extracts clinical fields from a Tenglish conversation', () => {
  const transcript = 'Naa peru Lakshmi, age 25, 7 months pregnant. BP 120 by 80. headache undi. iron tablets teesukuntunna.';
  const record = P.extract(transcript, 'te-IN');
  assert.equal(record.patient_name, 'Lakshmi');
  assert.equal(record.age, 25);
  assert.equal(record.pregnancy_month, 7);
  assert.deepEqual([record.bp_systolic, record.bp_diastolic], [120, 80]);
  assert.deepEqual(record.symptoms, ['headache']);
  assert.deepEqual(record.medicines_given, ['iron tablets']);
  assert.equal(record.raw_transcript, transcript);
});

test('extracts Hinglish symptoms and respects a spoken medicine denial', () => {
  const transcript = 'Mera naam Seema hai, 26 saal, 6 mahine pregnant. BP 120 by 80. Sar mein dard hai. Iron tablet nahi leti.';
  const record = P.extract(transcript, 'hi-IN');
  assert.equal(record.patient_name, 'Seema');
  assert.equal(record.age, 26);
  assert.equal(record.pregnancy_month, 6);
  assert.deepEqual([record.bp_systolic, record.bp_diastolic], [120, 80]);
  assert.deepEqual(record.symptoms, ['headache']);
  assert.deepEqual(record.medicines_given, []);
  assert.match(record.notes, /Not taken: iron tablets/);
});

test('does not flag denied bleeding, but flags reduced movement in Tenglish', () => {
  const denied = P.extract('6 months pregnant, bleeding nahi hai.', 'hi-IN');
  assert.deepEqual(denied.symptoms, []);
  assert.equal(denied.risk_flag, 'normal');

  const movement = P.extract('7 months pregnant, baby movement kam undi.', 'te-IN');
  assert.deepEqual(movement.symptoms, ['reduced baby movement']);
  assert.equal(movement.risk_flag, 'refer');
});

test('flags reduced baby movement in common Telugu and Roman Telugu wording', () => {
  for (const transcript of ['Baby movement taggindi.', 'కదలికలు తక్కువగా ఉన్నాయి.']) {
    const record = P.extract(transcript, 'te-IN');
    assert.ok(record.symptoms.includes('reduced baby movement'), transcript);
    assert.equal(record.risk_flag, 'refer', transcript);
  }
});

test('extracts pregnancy month from Telugu answer to "enni nelala garbhavati"', () => {
  const record = P.extract('ఎన్ని నెలల గర్భవతి? ఆరు నెలల గర్భిణి. BP 140 by 90.', 'te-IN');
  assert.equal(record.category, 'pregnancy');
  assert.equal(record.pregnancy_month, 6);
  assert.deepEqual([record.bp_systolic, record.bp_diastolic], [140, 90]);
  assert.equal(record.risk_flag, 'refer');

  const mixed = P.extract('Enni nelala garbhavati? Aaru nelalu. BP 120 by 80.', 'te-IN');
  assert.equal(mixed.pregnancy_month, 6);
  assert.deepEqual([mixed.bp_systolic, mixed.bp_diastolic], [120, 80]);
});

test('recognizes spoken BP letters and Telugu "by" between readings', () => {
  const record = P.extract('7 నెలల గర్భవతి. బి పి 120 బై 80.', 'te-IN');
  assert.equal(record.pregnancy_month, 7);
  assert.deepEqual([record.bp_systolic, record.bp_diastolic], [120, 80]);

  const dotted = P.extract('గర్భిణి B.P. 130 by 85.', 'te-IN');
  assert.deepEqual([dotted.bp_systolic, dotted.bp_diastolic], [130, 85]);
});
