'use strict';

const paidTiers = ['pro', 'ultra'];
const attemptSize = 10;

function questionKey(text) {
  return text.normalize('NFKC').trim().toLocaleLowerCase('ru').replace(/\s+/g, ' ');
}

function validatePaidBank(bank, publishedQuestions = []) {
  if (!bank || typeof bank !== 'object' || Array.isArray(bank) ||
      Object.keys(bank).some(tier => !paidTiers.includes(tier))) throw Error('Invalid paid bank');
  const ids = new Set();
  const prompts = new Set(publishedQuestions.map(question => questionKey(question.q)));
  for (const tier of paidTiers) {
    const questions = bank[tier];
    if (questions === undefined) continue;
    if (!Array.isArray(questions) || questions.length < attemptSize || questions.length > 5000) {
      throw Error(`Invalid ${tier} bank size`);
    }
    for (const question of questions) {
      if (!question || !/^paid_[a-z0-9_-]{1,64}$/.test(question.id) || ids.has(question.id) ||
          !validText(question.q, 5000) || !Array.isArray(question.options) ||
          question.options.length < 2 || question.options.length > 10 ||
          question.options.some(option => !validText(option, 2000)) ||
          new Set(question.options.map(option => option.trim())).size !== question.options.length ||
          !Number.isInteger(question.correct) || question.correct < 0 || question.correct >= question.options.length ||
          Object.keys(question).some(key => !['id', 'q', 'options', 'correct'].includes(key))) {
        throw Error(`Invalid question in ${tier} bank`);
      }
      const prompt = questionKey(question.q);
      if (prompts.has(prompt)) throw Error(`Repeated or already public question in ${tier} bank`);
      prompts.add(prompt);
      ids.add(question.id);
    }
  }
  return bank;
}

function validText(value, max) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}

module.exports = { paidTiers, attemptSize, validatePaidBank };
