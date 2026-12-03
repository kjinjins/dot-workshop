# dot-workshop · 도트 작업실

Claude가 일하는 동안 바탕화면에서 도트 클로드가 열심히(그리고 엉뚱하게) 일하는 위젯이에요.
Claude가 일한 만큼 코인이 쌓이고, 그 코인으로 뽑기·합성을 해서 위젯을 꾸밀 수 있어요.

- 배경 없는 작은 위젯: 한쪽에서 해 놓으면 다른 쪽이 되돌리는 끝없는 일
  - 상자 나르기(벨트가 상자를 되돌려 보냄) · 서류 제출(분쇄기가 갈아서 관으로 돌려보냄)
  - 도미노(세우며 가면 고양이가 뒤따라 쓰러뜨림) · 바위 밀기(꼭대기에서 굴러 내려와 깔림)
- 일이 없으면 메롱·손가락질·화면 두드리기·하품·졸기로 놀아요
- 5시간·주간 사용량을 동그란 링으로 보여 줘요 (누르면 초기화까지 남은 시간)
- Claude가 일하는 10초마다 코인 1개 → 우클릭 메뉴의 뽑기 / 합성 / 가방 / 상점
- 오늘의 상점: 날마다 4칸만 진열(일반~전설), 칸마다 하루 한 번, 자정에 바뀜
- 몸 색·벨트·상자·펫·장식 44종 (일반 · 희귀 · 영웅 · 전설)
- 합성: 같은 등급 3개 → 같은 등급 또는 한 등급 위 (운)

두 부분으로 되어 있어요.

| 부분 | 하는 일 |
| --- | --- |
| `plugin/` (Claude Code 모드) | Claude가 일하는지와 사용량을 `~/.claude/dot-workshop/sessions/`에 기록 |
| `widget/` (바탕화면 위젯) | 그 기록을 읽어 도트 클로드와 사용량을 그림, 코인·가게 |

## 설치

### 1. Claude Code에 모드 설치

Claude Code에서:

```
/plugin marketplace add kjinjins/dot-workshop
/plugin install dot-workshop@dot-workshop
```

위젯은 이 모드가 없어도 모든 Claude Code 대화(이미 열려 있던 대화, 데스크톱 앱의 Code 대화 포함)의 기록을 보고 일하는지 알아채요.
모드는 사용량 링(5시간·주간)에 필요해요. 설치 뒤 새로 여는 대화부터 사용량이 보여요.

### 2. 바탕화면 위젯 설치 (Windows)

1. [Node.js](https://nodejs.org)를 설치해요.
2. 이 저장소를 받아요: https://github.com/kjinjins/dot-workshop (초록색 Code 버튼 → Download ZIP, 압축 풀기).
3. `widget/install.cmd`를 한 번 실행해요.
4. `widget/start.cmd`를 실행하면 오른쪽 아래에 위젯이 떠요.

컴퓨터를 켤 때마다 뜨게 하려면: 위젯 우클릭 → **컴퓨터 켤 때 자동 실행**.

macOS·Linux는 `widget` 폴더에서 `npm install` 후 `npm start`.

## 사용법

- 끌어서 옮기기, 우클릭 → 메뉴 (뽑기 · 합성 · 가방 · 상점 · 항상 위에 두기 · 크기 · 끄기)
- 일하는 모습 바꾸기: 우클릭 → 가방 → 일하는 모습
- 링·클로드·아이템을 누르면 설명이 나와요

## 데이터

코인·가방은 `~/.claude/dot-workshop/save.json`에만 저장돼요. 인터넷으로 아무것도 보내지 않아요.

## 그림

도트 그림은 ChatGPT로 만든 원본을 칸 단위로 옮긴 거예요 (`widget/art-source.txt`, `widget/build-art.js`).
