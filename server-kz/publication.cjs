'use strict';
function publicRanking(row) {
  if (row.publication?.leaderboard !== true || !/^[\p{L}\p{N} _-]{3,40}$/u.test(row.publication.alias||'')) return null;
  return { key:row.key||row.uid, uid:row.uid, fullName:row.publication.alias, branch:'', avatarConfig:row.avatarConfig,
    learned:row.learned, errors:row.errors, timeSeconds:row.timeSeconds, examResults:row.examResults, owner:row.owner===true, verified:true };
}
function publicReview(row) {
  if (row.publication?.review !== true || row.moderation !== 'approved') return null;
  return {key:row.key,rating:row.rating,text:row.text,date:row.date,name:row.publication.alias||'Участник',branch:''};
}
module.exports={publicRanking,publicReview};
