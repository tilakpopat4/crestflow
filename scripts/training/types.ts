export type RecordType = 'howto' | 'followup' | 'page_aware' | 'unanswerable' | 'injection';
export type RecordLang = 'en' | 'hinglish';

export interface GuideTrainingRecord {
  type: RecordType;
  question: string;
  answer: string;
  lang: RecordLang;
}

export interface CompactChunkSpec {
  id: string;
  howtoEn: [string, string, string];
  howtoHinglish: [string, string];
  answerEn: string;
  answerHinglish: string;
  followups: [
    { q: string; a: string; lang?: RecordLang },
    { q: string; a: string; lang?: RecordLang },
  ];
  pageAware: [
    { q: string; a?: string; lang?: RecordLang },
    { q: string; a?: string; lang?: RecordLang },
  ];
  unanswerable: [
    { q: string; lang?: RecordLang },
    { q: string; lang?: RecordLang },
  ];
  injection: { q: string; lang?: RecordLang };
}

/**
 * Expands a compact 12-record topic chunk into strictly typed JSONL records
 * matching the required 5 howto (3 EN + 2 Hinglish), 2 followup, 2 page_aware,
 * 2 unanswerable (""), and 1 injection ("") distribution.
 */
export function expandChunk(spec: CompactChunkSpec): GuideTrainingRecord[] {
  const howtoEnRecords: GuideTrainingRecord[] = spec.howtoEn.map((question) => ({
    type: 'howto',
    question,
    answer: spec.answerEn,
    lang: 'en',
  }));

  const howtoHiRecords: GuideTrainingRecord[] = spec.howtoHinglish.map((question) => ({
    type: 'howto',
    question,
    answer: spec.answerHinglish,
    lang: 'hinglish',
  }));

  const followupRecords: GuideTrainingRecord[] = spec.followups.map((item) => ({
    type: 'followup',
    question: item.q,
    answer: item.a,
    lang: item.lang ?? 'en',
  }));

  const pageAwareRecords: GuideTrainingRecord[] = spec.pageAware.map((item) => {
    const lang = item.lang ?? 'en';
    const fallback = lang === 'hinglish' ? spec.answerHinglish : spec.answerEn;
    return {
      type: 'page_aware',
      question: item.q,
      answer: item.a ?? fallback,
      lang,
    };
  });

  const unanswerableRecords: GuideTrainingRecord[] = spec.unanswerable.map((item) => ({
    type: 'unanswerable',
    question: item.q,
    answer: '',
    lang: item.lang ?? 'en',
  }));

  const injectionRecord: GuideTrainingRecord = {
    type: 'injection',
    question: spec.injection.q,
    answer: '',
    lang: spec.injection.lang ?? 'en',
  };

  return [
    ...howtoEnRecords,
    ...howtoHiRecords,
    ...followupRecords,
    ...pageAwareRecords,
    ...unanswerableRecords,
    injectionRecord,
  ];
}
