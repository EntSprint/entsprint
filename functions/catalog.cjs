const categories = {
  animal: { monkey: 0, fox: 0, wolf: 100, leopard: 150, owl: 200 },
  outfit: { hoodie_blue: 0, tshirt_white: 0, sweatshirt_black: 90, jacket_sport: 140, mantle_gold: 250 },
  pants: { jeans_blue: 0, shorts_charcoal: 40, cargo_olive: 85 },
  shoes: { sneakers_white: 0, canvas_blue: 45, boots_umber: 90 },
  accessory: { none: 0, glasses: 60, cap: 80, headphones: 120, sunglasses: 150, crown: 300 },
  bg: { navy: 0, electric: 0, aurora: 0, sunset: 0, observatory: 75 }
};
const prices = Object.assign({}, ...Object.values(categories));
const defaults = { animal: 'monkey', outfit: 'hoodie_blue', pants: 'jeans_blue', shoes: 'sneakers_white', accessory: 'none', bg: 'navy' };
const quests = {
  dailyLearn: { target: 10, reward: 20, daily: true },
  dailyStreak: { target: 5, reward: 25, daily: true },
  dailyExam: { target: 1, reward: 30, daily: true },
  learned25: { target: 25, reward: 50 }, lesson2: { target: 1, reward: 100 },
  exam80: { target: 80, reward: 120 }, learned100: { target: 100, reward: 250 }
};
module.exports = { categories, prices, defaults, quests };
