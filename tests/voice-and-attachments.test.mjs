import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyAttachmentKind,
  formatAttachmentSize,
  isImageFileName,
  maxAttachments,
} from '../src/lib/uploads/formats.ts';
import {
  cleanTextForSpeech,
  orbStateForCallPhase,
  pickCuteFemaleVoice,
  splitIntoCaptionSentences,
} from '../src/lib/voiceAssistant.ts';

test('attachment limits allow up to 15 files and classify PDFs, photos, docs, sheets, and code cleanly', () => {
  assert.equal(maxAttachments, 15);
  assert.equal(isImageFileName('screenshot.png'), true);
  assert.equal(isImageFileName('photo.HEIC'), true);
  assert.equal(isImageFileName('report.pdf'), false);

  assert.equal(classifyAttachmentKind('quarterly-report.pdf'), 'pdf');
  assert.equal(classifyAttachmentKind('ui-capture.png.visual.txt'), 'image');
  assert.equal(classifyAttachmentKind('contract.docx'), 'doc');
  assert.equal(classifyAttachmentKind('budget.xlsx'), 'sheet');
  assert.equal(classifyAttachmentKind('slides.pptx'), 'slide');
  assert.equal(classifyAttachmentKind('server.ts'), 'code');
  assert.equal(classifyAttachmentKind('notes.md'), 'text');
  assert.equal(formatAttachmentSize(1536), '1.5 KB');
  assert.equal(formatAttachmentSize(2 * 1024 * 1024), '2.0 MB');
});

test('pickCuteFemaleVoice prioritizes natural female voices and avoids male voices across OS voice lists', () => {
  const mixedVoices = [
    { name: 'Microsoft David Desktop - English (United States)', lang: 'en-US' },
    { name: 'Daniel', lang: 'en-GB' },
    { name: 'Microsoft Aria Online (Natural) - English (United States)', lang: 'en-US' },
    { name: 'Google UK English Male', lang: 'en-GB' },
    { name: 'Samantha', lang: 'en-US' },
  ];

  const aria = pickCuteFemaleVoice(mixedVoices, 'aria', 'en');
  assert.ok(aria);
  assert.match(aria.name, /Aria/i);

  const macVoices = [
    { name: 'Alex', lang: 'en-US' },
    { name: 'Fred', lang: 'en-US' },
    { name: 'Samantha (Enhanced)', lang: 'en-US' },
  ];
  const chosenMac = pickCuteFemaleVoice(macVoices, 'aria', 'en');
  assert.ok(chosenMac);
  assert.match(chosenMac.name, /Samantha/i);
});

test('English calls select an English voice even if another locale has a preferred name', () => {
  const otherLocale = { name: 'Aria (Natural)', lang: 'es-ES' };
  const english = { name: 'System voice', lang: 'en_GB' };
  assert.equal(pickCuteFemaleVoice([otherLocale, english]), english);
  assert.equal(pickCuteFemaleVoice([otherLocale]), null);
});

test('cleanTextForSpeech and splitIntoCaptionSentences produce clean synced captions without markdown noise', () => {
  const md = `## Overview\n**Qknows** answers with live sources [1][2]. Check [docs](https://qknow.everestqai.com) or run:\n\`\`\`js\nconsole.log('hi');\n\`\`\`\n- Fast grounded search\n- Live captions synced smoothly!`;
  const clean = cleanTextForSpeech(md);
  assert.equal(clean.includes('**'), false);
  assert.equal(clean.includes('[1]'), false);
  assert.equal(clean.includes('https://'), false);
  assert.match(clean, /Qknows answers with live sources/);

  const chunks = splitIntoCaptionSentences(md);
  assert.ok(chunks.length >= 2);
  assert.ok(chunks.every((c) => c.length > 0 && c.length <= 200));
});

test('orbStateForCallPhase maps all voice call phases to ThinkingOrb animation states', () => {
  assert.equal(orbStateForCallPhase('idle'), 'working');
  assert.equal(orbStateForCallPhase('listening'), 'listening');
  assert.equal(orbStateForCallPhase('searching'), 'searching');
  assert.equal(orbStateForCallPhase('composing'), 'composing');
  assert.equal(orbStateForCallPhase('speaking'), 'shaping');
  assert.equal(orbStateForCallPhase('error'), 'solving');
});
