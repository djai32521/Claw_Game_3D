# 🧸 3D 인형뽑기 (Claw Game 3D)

> **Google AI Studio · Gemini API**와 **Three.js**로 만든 무료 3D 크레인 게임
> 테마 한 줄이면 **Gemini가 인형 기계 하나를 통째로 채웁니다** — 네온 간판, 진행자 캐릭터와 대사, 경품 10종(모양·색·희귀도·난이도). 코인 10개를 다 쓰면 **AI 진행자가 칭호·총평·MVP 인형·다음 판 팁**을 주고, 기록은 **로컬 리더보드**에 남습니다.

**🔗 바로 플레이:** https://djai32521.github.io/Claw_Game_3D/
**🧪 API 키 없이 데모(미리 생성된 AI 기계·분석):** https://djai32521.github.io/Claw_Game_3D/?demo

![3D 인형뽑기 화면](docs/machine_ko.png)

## 주요 기능

| 기능 | 설명 |
|---|---|
| 🕹️ 3D 크레인 | Three.js 캐비닛·유리·네온 간판, 레일 위 집게(이동 → 하강 → 잡기 → 상승 → 배출구 → 놓기) |
| 🧸 인형 물리 | 구 충돌 기반 인형 더미: 중력·바닥·벽·서로 밀기, 놓친 인형은 튕겨 나가고 배출구로 떨어지면 GET! |
| 🎯 실력 + 운 | 집게 중심과 인형 중심의 거리(정렬도)와 인형 난이도로 잡기 확률 결정, 옮기는 도중 미끄러질 수도 |
| 👁️ 2시점 | 앞 시점 ↔ 옆 시점(C) 전환으로 앞뒤 깊이 맞추기, 바닥의 빨간 레이저 점 |
| ✨ AI 인형 기계 | 테마 → Gemini 구조화 출력(JSON)으로 간판·진행자·경품 10종 생성. 난이도는 실제 성공률에 반영 |
| 🏅 AI 플레이 분석 | 코인 10개 소진 후 기록(뽑은 인형·아깝게 놓친 횟수·미끄러짐)으로 등급·칭호·MVP·팁 |
| 🏆 로컬 리더보드 | 이 브라우저 localStorage에 상위 10개 기록 저장 |
| 🔊 사운드 | WebAudio로 합성한 코인·하강·집게·GET 효과음, 음소거 버튼 |
| 📱 모바일 | 십자 패드 + 큰 원형 버튼(코인/내리기) + 시점 버튼 |
| 🌐 한국어 / English | 기본 한국어, 상단 버튼으로 전환 (`?lang=en`) |

## 사용 방법

1. 키 없이 바로 플레이할 수 있습니다. **코인 넣기**(Space/Enter) → 방향키로 집게 이동 → 다시 Space로 **집게 내리기**.
2. 15초가 지나면 집게가 자동으로 내려갑니다. **C**로 옆 시점에서 앞뒤 위치를 확인하세요.
3. AI 기능을 쓰려면 [Google AI Studio](https://aistudio.google.com/apikey)에서 **Get API key** → 무료 키를 발급하고, 오른쪽 위 **API 키**에 저장합니다. 모델은 기본값 **`gemini-4-neon`**(빠름), `gemini-4-carbon`(최고 성능), `gemini-helium`(가벼움), 직접 입력 중에서 고를 수 있습니다.
4. **AI 인형 기계**에 테마를 적고 **기계 만들기** → 새 경품으로 기계가 채워집니다.
5. 코인을 다 쓰면 **AI 플레이 분석**과 함께 이름을 적어 리더보드에 저장할 수 있습니다.

## 핵심 코드 — 잡기 확률

```js
const align = clamp(1 - dist / (prize.r * 1.05), 0, 1);          // 집게 중심 정렬도
const chance = clamp(0.15 + align * 0.95 - difficulty * 0.35, 0.03, 0.97);
if (rnd() < chance) hold(prize);                                  // 잡았다!
prize.slipRisk = clamp((1 - align) * 0.7 + difficulty * 0.35, 0.02, 0.8); // 옮기는 도중 미끄러질 위험
```

`difficulty`는 Gemini가 경품마다 정한 값(0.2~0.85)입니다. 미끄러운 슬라임·전설 별은 높게, 동글동글한 오리는 낮게 나옵니다.

## 로컬 실행

```bash
git clone https://github.com/djai32521/Claw_Game_3D.git
cd Claw_Game_3D
npx serve .        # 또는 python -m http.server 8080
```

## 파일 구조

```
index.html   화면 구조 + SEO 메타태그 + JSON-LD + importmap(three@0.170.0)
game.js      Three.js 엔진: 캐비닛, 인형 모델 10종, 구 물리, 집게 상태 머신, 잡기·미끄러짐, 2시점 카메라, 효과음
data.js      기본 기계 · 데모용 AI 기계/분석 · 데모 리더보드
app.js       UI, 세션(코인 10개), 리더보드, Gemini 호출(기계 생성 · 플레이 분석)
i18n.js      한국어/영어 문구
styles.css   스타일 (반응형, 모바일 패드)
```

## 시리즈: AI Studio 게임 31선

13. 터보 레이스
14. **3D 인형뽑기** ← 지금 보는 게임
15. 지오시커

## 라이선스

MIT

---

### English

**Claw Game 3D** — a Three.js crane game built with Google AI Studio (Gemini API). Type a theme and Gemini stocks a whole machine as structured JSON: neon sign, a host character with lines, and ten prizes with kind, color, rarity and difficulty (difficulty really changes the grab rate). Spend your ten coins and the Gemini host grades your run with a title, MVP prize and tips; scores go to a local leaderboard. Default model `gemini-4-neon`. Playable without an API key (`?demo` adds a pre-generated machine and review). Korean by default, English via the top-right toggle.
