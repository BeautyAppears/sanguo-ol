import { describe, expect, it } from 'vitest';
import {
  ALL_STAGES,
  applyBattleVictory,
  applyStoryChoice,
  claimSideQuestReward,
  completePrologueAndAdopt,
  createNewGameState,
  exposeScamMerchant,
  getQuestProgress,
  isRegionUnlocked,
  isStageUnlocked,
  refineUnitQuality,
  REGIONS,
  SIDE_QUESTS,
  switchCurrentRegion,
} from '../src/index.js';

describe('阶段 B & C：三国大地图切换、城池解锁与多城池支线任务', () => {
  it('黑风山默认解锁，击败守关 BOSS 后依次解锁小沛城、虎牢关与许昌城并可自由切换', () => {
    let state = completePrologueAndAdopt(createNewGameState('游历少侠', 'warrior'));

    expect(isRegionUnlocked(state, 'heifeng')).toBe(true);
    expect(isRegionUnlocked(state, 'xiaopei')).toBe(false);
    expect(switchCurrentRegion(state, 'xiaopei').ok).toBe(false);

    // 通关黑风山终关 BOSS -> 解锁小沛城与小沛第一关
    state.clearedStageIds.push('ch1_stage1', 'ch1_stage2', 'ch1_stage3', 'ch1_stage4_boss');
    expect(isRegionUnlocked(state, 'xiaopei')).toBe(true);
    expect(isStageUnlocked(state, 'xp_stage1')).toBe(true);
    expect(isRegionUnlocked(state, 'hulao')).toBe(false);

    const moveRes = switchCurrentRegion(state, 'xiaopei');
    expect(moveRes.ok).toBe(true);
    expect(moveRes.state.currentRegionId).toBe('xiaopei');

    // 通关小沛 BOSS -> 解锁虎牢关；通关虎牢关 BOSS -> 解锁许昌城
    state = moveRes.state;
    state.clearedStageIds.push('xp_stage1', 'xp_stage2', 'xp_stage3_boss');
    expect(isRegionUnlocked(state, 'hulao')).toBe(true);
    expect(isStageUnlocked(state, 'hl_stage1')).toBe(true);

    state.clearedStageIds.push('hl_stage1', 'hl_stage2', 'hl_stage3_boss');
    expect(isRegionUnlocked(state, 'xuchang')).toBe(true);
    expect(isStageUnlocked(state, 'xc_stage1')).toBe(true);

    // 验证第五～九章（官渡 → 赤壁 → 荆襄 → 五丈原 → 九天玄女宫）全部九章完整解锁闭环
    expect(REGIONS).toHaveLength(9);
    expect(ALL_STAGES).toHaveLength(28);
    state.clearedStageIds.push('xc_stage1', 'xc_stage2', 'xc_stage3_boss');
    expect(isRegionUnlocked(state, 'guandu')).toBe(true);
    expect(switchCurrentRegion(state, 'guandu').ok).toBe(true);

    state.clearedStageIds.push('gd_stage1', 'gd_stage2', 'gd_stage3_boss');
    expect(isRegionUnlocked(state, 'chibi')).toBe(true);

    state.clearedStageIds.push('cb_stage1', 'cb_stage2', 'cb_stage3_boss');
    expect(isRegionUnlocked(state, 'jingxiang')).toBe(true);

    state.clearedStageIds.push('jx_stage1', 'jx_stage2', 'jx_stage3_boss');
    expect(isRegionUnlocked(state, 'wuzhang')).toBe(true);

    state.clearedStageIds.push('wz_stage1', 'wz_stage2', 'wz_stage3_boss');
    expect(isRegionUnlocked(state, 'jiutian')).toBe(true);
    expect(isStageUnlocked(state, 'jt_stage1')).toBe(true);

    // 终章九天玄女大结局分支验证
    const endingChoice = applyStoryChoice(state, 'jiutian_ending', 'mortal_journey');
    expect(endingChoice.ok).toBe(true);
    expect(endingChoice.state.titles).toContain('九天侠圣');
  });

  it('支线任务自动追踪剿匪、招降、洗髓与揭穿黑心摊主进度，达成后可领奖且不可重复领取', () => {
    let state = completePrologueAndAdopt(createNewGameState('悬赏猎人', 'strategist'));
    const heroUid = state.roster[0].uid;

    // 1. 连续 2 次通关「官道破贼」并顺带招降 2 人 -> 达成剿匪与招降支线
    for (let i = 0; i < 2; i += 1) {
      state = applyBattleVictory(
        state,
        'ch1_stage1',
        {
          gold: 85,
          exp: 75,
          items: [],
          capturedUnits: [{ templateId: 'mountain_thug', level: 1, name: '山林草寇' }],
        },
        state.inventory,
        [{ uid: heroUid, hp: 100, mp: 50 }],
      ).state;
    }

    const roadQuest = SIDE_QUESTS.find((q) => q.id === 'quest_hf_clear_road')!;
    const capQuest = SIDE_QUESTS.find((q) => q.id === 'quest_hf_capture')!;
    expect(getQuestProgress(state, roadQuest).ready).toBe(true);
    expect(getQuestProgress(state, capQuest).ready).toBe(true);

    const goldBefore = state.gold;
    const claim1 = claimSideQuestReward(state, roadQuest.id);
    expect(claim1.ok).toBe(true);
    state = claim1.state;
    expect(state.gold).toBe(goldBefore + roadQuest.rewardGold);
    expect(state.inventory.helmet_cloth_cap).toBe(1);

    // 禁止重复领取
    expect(claimSideQuestReward(state, roadQuest.id).ok).toBe(false);

    // 2. 洗髓升品成功 1 次 -> 自动达成「初试洗髓」支线并获得称号【洗髓初成】
    state.inventory.xi_sui_dan = 5;
    const refineRes = refineUnitQuality(state, heroUid, () => 0.01);
    expect(refineRes.upgraded).toBe(true);
    state = refineRes.state;
    const refineQuest = SIDE_QUESTS.find((q) => q.id === 'quest_hf_refine')!;
    expect(getQuestProgress(state, refineQuest).ready).toBe(true);
    const claimRefine = claimSideQuestReward(state, refineQuest.id);
    expect(claimRefine.ok).toBe(true);
    expect(claimRefine.state.titles).toContain('洗髓初成');
    state = claimRefine.state;

    // 3. 揭穿黑心摊主 -> 自动达成「识破标题党」支线
    const scam = state.marketListings.find((l) => l.isScamEasterEgg)!;
    state = exposeScamMerchant(state, scam.id).state;
    const scamQuest = SIDE_QUESTS.find((q) => q.id === 'quest_hf_scam')!;
    expect(getQuestProgress(state, scamQuest).ready).toBe(true);
  });
});
