/* 3D 인형뽑기 — 기본 기계 · ?demo용 미리 생성된 Gemini 결과 */
const T = (ko, en) => ({ ko, en });
export const CREDITS = 10;

export const DEFAULT_MACHINE = {
  name: "CLAW PARTY", tagline: T("오늘도 한 판!", "One more try!"),
  host: { name: "Clawdia", intro: T("어서 와요! 코인 열 개로 몇 마리나 데려갈 수 있을까요?", "Welcome! How many friends can you take home with ten coins?"),
    win: T("뽑았다! 오늘의 주인공이네요!", "Got it! You're today's star!"), miss: T("아깝다! 조금만 더 가운데로!", "So close! A bit more to the center!"),
    slip: T("앗, 미끄러졌어요… 집게가 오늘 좀 예민하네요.", "Oops, it slipped… the claw is moody today."), last: T("마지막 코인! 집중해요!", "Last coin! Focus!") },
  prizes: [
    { name: T("곰돌이 모카", "Mocha Bear"), kind: "bear", color: "brown", rarity: "common", difficulty: 0.3, line: T("포근함 100%", "100% cozy") },
    { name: T("고양이 치즈", "Cheese Cat"), kind: "cat", color: "lemon", rarity: "common", difficulty: 0.35, line: T("낮잠 전문가", "Nap expert") },
    { name: T("토끼 솜사탕", "Cotton Bunny"), kind: "bunny", color: "pink", rarity: "common", difficulty: 0.4, line: T("귀가 잘 걸려요", "Ears catch easily") },
    { name: T("오리 꽥", "Quack Duck"), kind: "duck", color: "lemon", rarity: "common", difficulty: 0.3, line: T("꽥!", "Quack!") },
    { name: T("말랑 슬라임", "Squishy Slime"), kind: "slime", color: "mint", rarity: "common", difficulty: 0.55, line: T("미끄러워요", "Slippery") },
    { name: T("펭귄 얼음", "Ice Penguin"), kind: "penguin", color: "navy", rarity: "rare", difficulty: 0.55, line: T("뒤뚱뒤뚱", "Waddle waddle") },
    { name: T("개구리 퐁", "Pong Frog"), kind: "frog", color: "mint", rarity: "common", difficulty: 0.35, line: T("점프 준비 완료", "Ready to jump") },
    { name: T("아기 공룡 콩", "Baby Dino Kong"), kind: "dino", color: "sky", rarity: "rare", difficulty: 0.6, line: T("작지만 용감해", "Small but brave") },
    { name: T("유령 부부", "Boo Ghost"), kind: "ghost", color: "white", rarity: "common", difficulty: 0.45, line: T("무섭지 않아요", "Not scary at all") },
    { name: T("황금 별", "Golden Star"), kind: "star", color: "lemon", rarity: "legendary", difficulty: 0.8, line: T("전설의 경품", "The legendary prize") },
  ],
};

// ?demo: "비 오는 날 동물원 야간 개장" 테마로 Gemini가 만든 기계 예시
export const DEMO_THEME = T("비 오는 날 동물원 야간 개장", "A rainy-night zoo late opening");
export const DEMO_MACHINE = {
  name: "RAINY ZOO", tagline: T("비 오는 밤, 동물원이 문을 열었어요", "On a rainy night, the zoo opens its gates"),
  host: { name: "Keeper Lumi", intro: T("우비 입은 친구들이 기다리고 있어요. 빗소리에 맞춰 집게를 내려 봐요!", "Friends in raincoats are waiting. Drop the claw to the sound of rain!"),
    win: T("우산 하나 더 챙겨요, 새 친구가 따라가요!", "Grab another umbrella, a new friend is coming with you!"), miss: T("빗물에 미끄러졌나 봐요. 다시 한 번!", "Must be the rain. Once more!"),
    slip: T("어머, 물웅덩이로 퐁당!", "Oh no, splash into the puddle!"), last: T("마지막 코인, 동물원 폐장 10초 전!", "Last coin, the zoo closes in ten seconds!") },
  prizes: [
    { name: T("우비 곰 비비", "Raincoat Bear Bibi"), kind: "bear", color: "lemon", rarity: "common", difficulty: 0.3, line: T("노란 우비가 자랑", "Proud of the yellow raincoat") },
    { name: T("젖은 고양이 몽", "Damp Cat Mong"), kind: "cat", color: "gray", rarity: "common", difficulty: 0.4, line: T("비 싫어, 품에 안아 줘", "Hates rain, wants a hug") },
    { name: T("웅덩이 오리 첨벙", "Puddle Duck Splash"), kind: "duck", color: "lemon", rarity: "common", difficulty: 0.25, line: T("웅덩이 점프 챔피언", "Puddle-jump champion") },
    { name: T("밤의 펭귄 노바", "Night Penguin Nova"), kind: "penguin", color: "navy", rarity: "rare", difficulty: 0.5, line: T("야간 순찰 담당", "On night patrol") },
    { name: T("청개구리 똑똑", "Tree Frog Drip"), kind: "frog", color: "mint", rarity: "common", difficulty: 0.35, line: T("비 오는 날이 제일 좋아", "Rainy days are the best") },
    { name: T("우산 토끼 보슬", "Umbrella Bunny Drizzle"), kind: "bunny", color: "lilac", rarity: "common", difficulty: 0.4, line: T("귀로 빗방울을 막아요", "Blocks raindrops with its ears") },
    { name: T("물방울 슬라임", "Raindrop Slime"), kind: "slime", color: "sky", rarity: "rare", difficulty: 0.65, line: T("말랑하고 미끄덩", "Squishy and slippery") },
    { name: T("아기 공룡 장화", "Rainboot Dino"), kind: "dino", color: "orange", rarity: "rare", difficulty: 0.55, line: T("장화 신고 쿵쿵", "Stomps in rain boots") },
    { name: T("안개 유령 포그", "Mist Ghost Fog"), kind: "ghost", color: "white", rarity: "common", difficulty: 0.45, line: T("안개 속 숨바꼭질", "Hide and seek in the mist") },
    { name: T("무지개 별", "Rainbow Star"), kind: "star", color: "pink", rarity: "legendary", difficulty: 0.8, line: T("비가 그치면 나타나요", "Appears when the rain stops") },
  ],
};

export const DEMO_RECAP = {
  ko: (v) => ({ grade: v.score >= 60 ? "A" : v.score >= 20 ? "B" : "C", title: v.score >= 60 ? "빗속의 집게 장인" : v.score > 0 ? "우산 든 수집가" : "빗소리 감상가",
    comment: `코인 ${v.attempts}개로 ${v.won}마리를 데려갔어요! 점수 ${v.score}점. 아깝게 놓친 게 ${v.near}번, 들어 올렸다가 미끄러진 게 ${v.slips}번이었어요. 비 오는 밤치고는 훌륭한 성적이에요.`,
    mvp: { name: v.best || "웅덩이 오리 첨벙", reason: "작고 둥글어서 집게 세 발이 고르게 감싸기 좋았어요." },
    tips: ["집게를 인형 정중앙에 맞추면 성공률이 훨씬 올라가요 — 옆 시점(C)으로 앞뒤를 꼭 확인하세요.", "슬라임·별처럼 미끄러운 경품은 배출구 가까이에 있을 때만 노리세요."] }),
  en: (v) => ({ grade: v.score >= 60 ? "A" : v.score >= 20 ? "B" : "C", title: v.score >= 60 ? "Claw Master of the Rain" : v.score > 0 ? "Collector with an Umbrella" : "Rain Listener",
    comment: `You took ${v.won} friends home with ${v.attempts} coins for ${v.score} points! ${v.near} near-misses and ${v.slips} slips. Great work for a rainy night.`,
    mvp: { name: v.best || "Puddle Duck Splash", reason: "Small and round, so all three prongs wrapped it evenly." },
    tips: ["Center the claw right over the prize — check depth with the side view (C).", "Go for slippery prizes like slimes and stars only when they sit near the chute."] }),
};

export const DEMO_BOARD = [
  { name: "MINA", score: 140, prizes: 5, machine: "RAINY ZOO", date: "2026-12-20" },
  { name: "JUN", score: 70, prizes: 4, machine: "CLAW PARTY", date: "2026-12-21" },
  { name: "SORA", score: 40, prizes: 3, machine: "RAINY ZOO", date: "2026-12-22" },
];
