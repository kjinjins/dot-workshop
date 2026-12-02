// 아이템 목록 (가게 창·위젯·저장 공용). 그림은 art.js / sprites.js.
// rarity: 1 일반, 2 희귀, 3 영웅, 4 전설. base: 처음부터 가진 것.
;(function (root) {
  const RARITY = [
    null,
    { name: '일반', color: '#9AA3AD' },
    { name: '희귀', color: '#4FA3FF' },
    { name: '영웅', color: '#B57BFF' },
    { name: '전설', color: '#FFC23D' },
  ]

  const KINDS = {
    mode: '일하는 모습',
    color: '몸 색',
    belt: '벨트',
    box: '상자',
    pet: '펫',
    decor: '장식',
  }

  // 몸 색: O 몸, o 그림자, D 테두리
  const COLORS = {
    orange: { O: '#E8704A', o: '#C85840', D: '#88382A' },
    mint: { O: '#6FD3B0', o: '#4FAF8E', D: '#2E6B57' },
    sky: { O: '#78B8F0', o: '#5594D0', D: '#2E5A88' },
    pink: { O: '#F59BC0', o: '#D97AA0', D: '#8A3F5E' },
    purple: { O: '#A57CE8', o: '#8458C8', D: '#4A2E7A' },
    choco: { O: '#9A6A4A', o: '#7A4E34', D: '#3E2618' },
    ghost: { O: '#EEF2F7', o: '#C9D2DE', D: '#7A8698' },
    night: { O: '#3D4A8C', o: '#2C3670', D: '#151B40' },
    gold: { O: '#F6C845', o: '#D9A42A', D: '#8A5E10' },
    rainbow: { O: '#E8704A', o: '#C85840', D: '#88382A' }, // 색이 계속 바뀜
  }

  // 벨트: 띠, 테두리, 무늬, 다리
  const BELTS = {
    basic: { band: '#4A5058', edge: '#2F343A', dash: '#8A919A', leg: '#3A3F45' },
    wood: { band: '#8A6040', edge: '#5A3A22', dash: '#C09060', leg: '#5A3A22' },
    neon: { band: '#1E2A44', edge: '#0E1424', dash: '#3FF0FF', leg: '#1E2A44' },
    candy: { band: '#F4F4F4', edge: '#C0303A', dash: '#E5534B', leg: '#C0303A' },
    gold: { band: '#D9A42A', edge: '#8A5E10', dash: '#FFF0A0', leg: '#8A5E10' },
  }

  const LIST = [
    // 일하는 모습 (전부 기본 제공)
    { id: 'mode.carry', kind: 'mode', name: '상자 나르기', rarity: 1, base: true },
    { id: 'mode.papers', kind: 'mode', name: '서류 제출', rarity: 1, base: true },
    { id: 'mode.domino', kind: 'mode', name: '도미노', rarity: 1, base: true },
    { id: 'mode.boulder', kind: 'mode', name: '바위 밀기', rarity: 1, base: true },
    // 몸 색
    { id: 'color.orange', kind: 'color', name: '기본 주황', rarity: 1, base: true },
    { id: 'color.mint', kind: 'color', name: '민트', rarity: 1 },
    { id: 'color.sky', kind: 'color', name: '하늘', rarity: 1 },
    { id: 'color.pink', kind: 'color', name: '분홍', rarity: 1 },
    { id: 'color.purple', kind: 'color', name: '보라', rarity: 2 },
    { id: 'color.choco', kind: 'color', name: '초코', rarity: 2 },
    { id: 'color.ghost', kind: 'color', name: '유령', rarity: 3 },
    { id: 'color.night', kind: 'color', name: '밤하늘', rarity: 3 },
    { id: 'color.gold', kind: 'color', name: '황금', rarity: 4 },
    { id: 'color.rainbow', kind: 'color', name: '무지개', rarity: 4 },
    // 벨트
    { id: 'belt.basic', kind: 'belt', name: '기본 벨트', rarity: 1, base: true },
    { id: 'belt.wood', kind: 'belt', name: '나무 벨트', rarity: 1 },
    { id: 'belt.neon', kind: 'belt', name: '네온 벨트', rarity: 2 },
    { id: 'belt.candy', kind: 'belt', name: '사탕 벨트', rarity: 3 },
    { id: 'belt.gold', kind: 'belt', name: '황금 벨트', rarity: 4 },
    // 상자 (art.boxes 순서)
    { id: 'box.basic', kind: 'box', name: '택배 상자', rarity: 1, base: true },
    { id: 'box.gift', kind: 'box', name: '선물 상자', rarity: 1, art: 0 },
    { id: 'box.crate', kind: 'box', name: '나무 궤짝', rarity: 1, art: 1 },
    { id: 'box.blue', kind: 'box', name: '파란 상자', rarity: 1, art: 2 },
    { id: 'box.melon', kind: 'box', name: '수박 블록', rarity: 2, art: 3 },
    { id: 'box.ice', kind: 'box', name: '얼음 블록', rarity: 2, art: 4 },
    { id: 'box.cookie', kind: 'box', name: '쿠키 통', rarity: 3, art: 5 },
    { id: 'box.chest', kind: 'box', name: '보물 상자', rarity: 3, art: 6 },
    { id: 'box.gold', kind: 'box', name: '황금 상자', rarity: 4, art: 7 },
    // 펫 (art.pets 순서)
    { id: 'pet.chick', kind: 'pet', name: '병아리', rarity: 1, art: 0 },
    { id: 'pet.cat', kind: 'pet', name: '회색 고양이', rarity: 1, art: 1 },
    { id: 'pet.slime', kind: 'pet', name: '슬라임', rarity: 1, art: 2 },
    { id: 'pet.ghost', kind: 'pet', name: '꼬마 유령', rarity: 2, art: 3 },
    { id: 'pet.robot', kind: 'pet', name: '로봇', rarity: 2, art: 4 },
    { id: 'pet.cactus', kind: 'pet', name: '선인장', rarity: 2, art: 5 },
    { id: 'pet.dragon', kind: 'pet', name: '아기 용', rarity: 3, art: 6 },
    { id: 'pet.star', kind: 'pet', name: '별 요정', rarity: 4, art: 7 },
    // 장식 (art.decor 순서)
    { id: 'decor.plant', kind: 'decor', name: '화분', rarity: 1, art: 0 },
    { id: 'decor.mug', kind: 'decor', name: '커피 머그', rarity: 1, art: 1 },
    { id: 'decor.flag', kind: 'decor', name: '깃발', rarity: 1, art: 2 },
    { id: 'decor.radio', kind: 'decor', name: '라디오', rarity: 2, art: 3 },
    { id: 'decor.clock', kind: 'decor', name: '자명종', rarity: 2, art: 4 },
    { id: 'decor.duck', kind: 'decor', name: '고무 오리', rarity: 2, art: 5 },
    { id: 'decor.trophy', kind: 'decor', name: '트로피', rarity: 3, art: 6 },
    { id: 'decor.crystal', kind: 'decor', name: '수정 구슬', rarity: 4, art: 7 },
  ]

  const BY_ID = Object.fromEntries(LIST.map(i => [i.id, i]))

  const ECON = {
    secondsPerCoin: 10, // 클로드가 10초 일하면 1코인
    pull1: 60,
    pull10: 540,
    rates: [0, 60, 28, 10, 2], // 등급별 확률(%)
    pityLegend: 80, // 이만큼 뽑는 동안 전설이 없으면 다음은 전설
    // 오늘의 상점: 날마다 4칸만 진열, 칸마다 하루 한 번
    shopSlots: 4,
    shopRates: [0, 45, 35, 15, 5], // 진열될 등급 확률(%)
    shopPrice: { 1: 150, 2: 450, 3: 1500, 4: 4000 },
    synthNeed: 3,
    synthUp: { 1: 35, 2: 25, 3: 15 }, // 합성 때 한 등급 위가 나올 확률(%), 나머지는 같은 등급
  }

  const DEFAULT_EQUIP = {
    mode: 'mode.carry', color: 'color.orange', belt: 'belt.basic', box: 'box.basic', pet: null, decor: null,
  }

  const api = { RARITY, KINDS, COLORS, BELTS, LIST, BY_ID, ECON, DEFAULT_EQUIP }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.ITEMS = api
})(this)
