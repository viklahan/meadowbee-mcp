import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Droplets,
  Film,
  Gift,
  HeartHandshake,
  IceCream,
  Lock,
  Music2,
  Palette,
  Sparkles,
  Star,
  Sticker,
  Trees,
} from 'lucide-react';
import type { GiftCategory, ParentRewardIcon } from '../types';
import { useFamily } from '../context/FamilyContext';
import { BADGE_DEFINITIONS, getMeadowRank, MEADOW_RANKS } from '../data/badgesAndRanks';
import { DIGITAL_GIFTS } from '../data/stagesAndGifts';
import { STICKER_PACK_COUNTS } from '../data/stickerPack';
import { asmrAudio } from '../utils/asmrAudio';
import { BadgeMedallion, CelebrationPetals } from './MeadowArtwork';
import { GiftIconSvg, ZinniaGardenShowcase } from './GiftArtwork';
import { StickerPackGiveaway } from './StickerPackGiveaway';
import { HelpTip, Tooltip } from './Tooltip';

export type VaultSection = 'treasure' | 'family' | 'badges' | 'stickers';

function renderParentRewardIcon(kind: ParentRewardIcon) {
  switch (kind) {
    case 'movie':
      return <Film className="w-5 h-5" />;
    case 'book':
      return <BookOpen className="w-5 h-5" />;
    case 'park':
      return <Trees className="w-5 h-5" />;
    case 'treat':
      return <IceCream className="w-5 h-5" />;
    case 'craft':
      return <Palette className="w-5 h-5" />;
    case 'slime':
      return <Droplets className="w-5 h-5" />;
    case 'kpop':
      return <Music2 className="w-5 h-5" />;
    default:
      return <Star className="w-5 h-5" />;
  }
}

export const BadgesView: React.FC<{ initialSection?: VaultSection }> = ({
  initialSection = 'treasure',
}) => {
  const {
    activeChild,
    availablePoints,
    progressMap,
    sessions,
    customRewards,
    rewardClaims,
    buyDigitalGift,
    toggleEquipGift,
    requestParentReward,
  } = useFamily();

  const [section, setSection] = useState<VaultSection>(initialSection);
  const [giftCategory, setGiftCategory] = useState<'all' | 'owned' | GiftCategory>('all');
  const [badgeFilter, setBadgeFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [celebrateBurst, setCelebrateBurst] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const triggerCelebration = (msg: string) => {
    setCelebrateBurst(true);
    setToastMsg(msg);
    window.setTimeout(() => setCelebrateBurst(false), 1400);
    window.setTimeout(() => setToastMsg(null), 3200);
  };

  const currentRank = getMeadowRank(activeChild.points);
  const unlockedBadgeSet = new Set(activeChild.unlockedBadgeIds);
  const ownedGiftSet = new Set(activeChild.ownedGiftIds);

  const enrichedBadges = BADGE_DEFINITIONS.map((badge) => {
    const currentVal = badge.getCurrentValue({
      child: activeChild,
      progressMap,
      sessions,
    });
    const unlocked = unlockedBadgeSet.has(badge.id) || currentVal >= badge.targetValue;
    const pct = Math.min(100, Math.round((currentVal / badge.targetValue) * 100));
    return { badge, currentVal, unlocked, pct };
  });

  const unlockedBadgeCount = enrichedBadges.filter((b) => b.unlocked).length;
  const visibleBadges = enrichedBadges.filter((b) => {
    if (badgeFilter === 'unlocked') return b.unlocked;
    if (badgeFilter === 'locked') return !b.unlocked;
    return true;
  });

  const visibleGifts = DIGITAL_GIFTS.filter((g) => {
    if (giftCategory === 'owned') return ownedGiftSet.has(g.id);
    if (giftCategory === 'all') return true;
    return g.category === giftCategory;
  });

  const childClaims = rewardClaims.filter((c) => c.childId === activeChild.id);
  const activeParentRewards = customRewards.filter((r) => r.active);

  const handleBuyGift = async (giftId: string, giftName: string) => {
    const ok = await buyDigitalGift(giftId);
    if (ok) {
      triggerCelebration(`Unlocked "${giftName}"! Stored safely in your Treasure Chest.`);
    }
  };

  const handleRequestFamilyReward = async (rewardId: string, title: string) => {
    const ok = await requestParentReward(rewardId);
    if (ok) {
      triggerCelebration(`Requested "${title}"! Ask a parent to approve it in the Parent Hub.`);
    }
  };

  return (
    <div className="space-y-7">
      <CelebrationPetals active={celebrateBurst} />

      {/* Top Rewards Vault Banner with Spendable vs Lifetime Points */}
      <section className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8] mb-1">
              MeadowBee · Part of Beuk Studio · {activeChild.name}’s Rewards Vault · {activeChild.ownedGiftIds.length} Gifts Stored · {unlockedBadgeCount} of {BADGE_DEFINITIONS.length} Badges
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
              Treasure Chest, Family Gifts &amp; Badges
            </h1>
            <p className="text-sm text-[#516354] dark:text-[#A9BBA8] mt-1 max-w-2xl">
              Spend your Spelling Points on Slime Lab jars, K-Pop Studio collectibles, Zinnia’s costumes, meadow garden items, or real-world family prizes—your Meadow Rank and Lifetime Points always stay safe!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Tooltip content="Points ready to spend on Zinnia gifts or parent real-world rewards">
              <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C]">
                <Gift className="w-5 h-5 text-[#E09114]" />
                <div>
                  <div className="text-[11px] font-medium text-[#8A5A0A] dark:text-[#FDE68A]">Spendable Points</div>
                  <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums leading-tight">
                    {availablePoints.toLocaleString()} pts
                  </div>
                </div>
              </div>
            </Tooltip>

            <Tooltip content="Your lifetime score determines your Meadow Rank and never drops when you shop">
              <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C]">
                <Star className="w-5 h-5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                <div>
                  <div className="text-[11px] font-medium text-[#2A7D4F] dark:text-[#4ADE80]">Lifetime · {currentRank.name}</div>
                  <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums leading-tight">
                    {activeChild.points.toLocaleString()} pts
                  </div>
                </div>
              </div>
            </Tooltip>
          </div>
        </div>

        {/* Vault Section Segmented Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EDF3E7] dark:border-[#24362A]">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] rounded-xl">
            {(
              [
                { id: 'treasure', label: `Treasure Chest (${activeChild.ownedGiftIds.length}/${DIGITAL_GIFTS.length})`, icon: <Sparkles className="w-3.5 h-3.5" /> },
                { id: 'family', label: `Family Rewards (${activeParentRewards.length})`, icon: <HeartHandshake className="w-3.5 h-3.5" /> },
                { id: 'badges', label: `Badges & Ranks (${unlockedBadgeCount}/${BADGE_DEFINITIONS.length})`, icon: <Award className="w-3.5 h-3.5" /> },
                { id: 'stickers', label: `Sticker Giveaway (${STICKER_PACK_COUNTS.total})`, icon: <Sticker className="w-3.5 h-3.5" /> },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  asmrAudio.playWoodTap(2);
                  setSection(tab.id);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  section === tab.id
                    ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                    : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {toastMsg && (
            <div className="text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80] bg-[#E8F5EC] dark:bg-[#152E21] border border-[#A7D7B8] dark:border-[#2E6246] px-3.5 py-2 rounded-xl">
              {toastMsg}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 1: DIGITAL TREASURE CHEST & LOCKER */}
      {section === 'treasure' && (
        <div className="space-y-6">
          <ZinniaGardenShowcase
            childName={activeChild.name}
            equippedCostumeId={activeChild.equippedCostumeId}
            equippedGardenIds={activeChild.equippedGardenIds}
          />

          {/* Category Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Collectible Gifts &amp; Locker
              </h2>
              <HelpTip
                align="left"
                text="Buy Slime Lab jars, K-Pop collectibles, Zinnia costumes, or Garden items using Spendable Points. Spending never lowers your Meadow Rank!"
              />
            </div>
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] rounded-xl">
              {(
                [
                  { id: 'all', label: 'All Gifts' },
                  { id: 'slime', label: 'Slime Lab' },
                  { id: 'kpop', label: 'K-Pop Studio' },
                  { id: 'costume', label: 'Zinnia Costumes' },
                  { id: 'garden', label: 'Meadow Garden' },
                  { id: 'sticker', label: 'Stickers' },
                  { id: 'owned', label: `My Locker (${activeChild.ownedGiftIds.length})` },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    asmrAudio.playWoodTap(1);
                    setGiftCategory(cat.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    giftCategory === cat.id
                      ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                      : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {visibleGifts.length === 0 ? (
            <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-10 text-center text-sm text-[#516354] dark:text-[#A9BBA8]">
              Your Treasure Chest locker is waiting for its first gift! Earn Spelling Points or clear a Boss Stage on the Meadow Map to collect treasures.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleGifts.map((gift) => {
                const isOwned = ownedGiftSet.has(gift.id);
                const isWearable = gift.category === 'costume' || Boolean(gift.wearable);
                const isShelfItem =
                  !isWearable &&
                  (gift.category === 'garden' || gift.category === 'slime' || gift.category === 'kpop');
                const isEquipped = isWearable
                  ? activeChild.equippedCostumeId === gift.id
                  : isShelfItem
                  ? activeChild.equippedGardenIds.includes(gift.id)
                  : false;
                const canAfford = availablePoints >= gift.costPoints;

                return (
                  <div
                    key={gift.id}
                    className={`bg-white dark:bg-[#18251C] rounded-2xl p-5 border flex flex-col justify-between gap-4 transition-colors ${
                      isEquipped
                        ? 'border-2 border-[#2A7D4F]'
                        : isOwned
                        ? 'border-[#E5C97B] dark:border-[#7A5D24]'
                        : 'border-[#DCE5D5] dark:border-[#2D4234]'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div
                        className="w-16 h-16 rounded-2xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: gift.softBg }}
                      >
                        <GiftIconSvg giftId={gift.id} className="w-12 h-12" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-medium text-[#516354] dark:text-[#A9BBA8]">
                          {gift.category === 'costume'
                            ? 'Zinnia Costume'
                            : gift.category === 'garden'
                            ? 'Meadow Garden'
                            : gift.category === 'slime'
                            ? 'Slime Lab Collectible'
                            : gift.category === 'kpop'
                            ? gift.wearable
                              ? 'K-Pop Studio · Wearable'
                              : 'K-Pop Studio Collectible'
                            : 'Sticker Book'}
                          {gift.unlockStageId ? ' · Free on Boss Clear' : ''}
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0] leading-snug">
                          {gift.name}
                        </h3>
                        <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1 leading-relaxed">
                          {gift.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#EDF3E7] dark:border-[#24362A]">
                      <span className="font-mono text-xs font-bold text-[#C27A0A] dark:text-[#F5B82E] tabular-nums">
                        {isOwned ? 'Stored in Locker' : `${gift.costPoints} pts`}
                      </span>

                      {isOwned ? (
                        gift.category === 'sticker' ? (
                          <button
                            type="button"
                            onClick={() => asmrAudio.playSuccessChime(3)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] text-[#8A5A0A] dark:text-[#FDE68A] text-xs font-semibold hover:bg-[#FCEBBF] dark:hover:bg-[#46371B] cursor-pointer whitespace-nowrap"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Tap Chime</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void toggleEquipGift(gift.id)}
                            className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              isEquipped
                                ? 'bg-[#E8F5EC] dark:bg-[#152E21] text-[#2A7D4F] dark:text-[#4ADE80] border border-[#A7D7B8] dark:border-[#2E6246] hover:bg-[#D8EEDF] dark:hover:bg-[#214834]'
                                : 'bg-[#2A7D4F] text-white hover:bg-[#226640]'
                            }`}
                          >
                            {isEquipped
                              ? isWearable
                                ? 'Wearing (Take Off)'
                                : 'On Shelf (Remove)'
                              : isWearable
                              ? 'Wear on Zinnia'
                              : 'Display on Shelf'}
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => void handleBuyGift(gift.id, gift.name)}
                          className="px-4 py-2 min-h-[40px] rounded-xl bg-[#E09114] text-white text-xs font-semibold hover:bg-[#C27A0A] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {canAfford ? 'Unlock Gift' : `Need ${gift.costPoints - availablePoints} more`}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: PARENT REAL-WORLD REWARDS STORE & CLAIM LOCKER */}
      {section === 'family' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Family Real-World Rewards Store
                </h2>
                <HelpTip
                  align="left"
                  text="When a child taps Request Reward, points are reserved on a ticket until a parent approves delivery or refunds the points inside Parent Hub."
                />
              </div>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-0.5">
                Redeem Spelling Points for special family moments. Parents can customize rewards and approve requests inside the Parent Hub.
              </p>
            </div>
          </div>

          {activeParentRewards.length === 0 ? (
            <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-10 text-center text-sm text-[#516354] dark:text-[#A9BBA8]">
              No family rewards are listed yet. Parents can add custom real-world rewards in the Parent Hub!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeParentRewards.map((reward) => {
                const canAfford = availablePoints >= reward.costPoints;
                return (
                  <div
                    key={reward.id}
                    className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-[#FEF5DF] dark:bg-[#2E2514] text-[#C27A0A] dark:text-[#F5B82E] flex items-center justify-center shrink-0">
                        {renderParentRewardIcon(reward.iconKind)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0] leading-snug">
                          {reward.title}
                        </h3>
                        {reward.description && (
                          <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1 leading-relaxed">
                            {reward.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#EDF3E7] dark:border-[#24362A]">
                      <span className="font-mono text-sm font-bold text-[#C27A0A] dark:text-[#F5B82E] tabular-nums">
                        {reward.costPoints.toLocaleString()} pts
                      </span>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => void handleRequestFamilyReward(reward.id, reward.title)}
                        className="px-4 py-2 min-h-[40px] rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {canAfford ? 'Request Reward' : `Need ${reward.costPoints - availablePoints} more`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Child's Claimed & Pending Family Rewards Locker */}
          <section className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
              {activeChild.name}’s Family Reward Tickets &amp; History
            </h3>
            {childClaims.length === 0 ? (
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8] bg-[#FBFDF7] dark:bg-[#131E16] border border-[#EDF3E7] dark:border-[#24362A] rounded-xl p-5 text-center">
                No family rewards requested yet. When {activeChild.name} redeems a reward above, the ticket will appear right here!
              </p>
            ) : (
              <div className="divide-y divide-[#EDF3E7] dark:divide-[#24362A]">
                {childClaims.map((claim) => (
                  <div
                    key={claim.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <div className="font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">{claim.rewardTitle}</div>
                      <div className="text-xs text-[#516354] dark:text-[#A9BBA8] font-mono tabular-nums">
                        {claim.costPoints} pts · {new Date(claim.createdAtMs).toLocaleDateString()}
                      </div>
                    </div>
                    <div
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        claim.status === 'approved'
                          ? 'text-[#2A7D4F] dark:text-[#4ADE80]'
                          : claim.status === 'pending'
                          ? 'text-[#C27A0A] dark:text-[#F5B82E]'
                          : 'text-[#7B8B7D] dark:text-[#8CA38D]'
                      }`}
                    >
                      {claim.status === 'approved' ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                      <span>
                        {claim.status === 'approved'
                          ? 'Approved & Delivered'
                          : claim.status === 'pending'
                          ? 'Waiting for Parent'
                          : 'Refunded'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION 3: BADGES & MEADOW RANKS */}
      {section === 'badges' && (
        <div className="space-y-6">
          {/* Meadow Rank Journey */}
          <section className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl p-6">
            <h2 className="font-display text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-4">
              Meadow Rank Ladder
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              {MEADOW_RANKS.map((rank) => {
                const reached = activeChild.points >= rank.minPoints;
                const isCurrent = rank.name === currentRank.name;
                return (
                  <div
                    key={rank.name}
                    className={`p-4 rounded-2xl border transition-colors ${
                      isCurrent
                        ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114]'
                        : reached
                        ? 'bg-[#E8F5EC]/60 dark:bg-[#152E21]/75 border-[#C6E5D0] dark:border-[#28543C]'
                        : 'bg-[#FBFDF7] dark:bg-[#131E16] border-[#DCE5D5] dark:border-[#2D4234]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-xs font-semibold text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                        {rank.minPoints}+ pts
                      </span>
                      {reached ? (
                        <CheckCircle2 className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-[#8A998C] dark:text-[#8CA38D]" />
                      )}
                    </div>
                    <div className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">{rank.name}</div>
                    <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1 leading-snug">{rank.tagline}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Collectible Medallions Filter + Grid */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-[#E09114]" />
              <h2 className="font-display text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Collectible Medallions
              </h2>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] rounded-xl">
              {(
                [
                  { id: 'all', label: `All (${BADGE_DEFINITIONS.length})` },
                  { id: 'unlocked', label: `Earned (${unlockedBadgeCount})` },
                  { id: 'locked', label: `To Unlock (${BADGE_DEFINITIONS.length - unlockedBadgeCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    asmrAudio.playWoodTap(2);
                    setBadgeFilter(tab.id);
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    badgeFilter === tab.id
                      ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                      : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {visibleBadges.length === 0 ? (
            <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-10 text-center">
              <p className="text-sm text-[#516354] dark:text-[#A9BBA8]">
                Spell a few words in the Voice Spelling Bee or advance on the Meadow Map to unlock your first badge!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleBadges.map(({ badge, currentVal, unlocked, pct }) => (
                <div
                  key={badge.id}
                  onClick={() => asmrAudio.playHoneyPlop()}
                  className={`p-5 rounded-2xl border bg-white dark:bg-[#18251C] flex items-start gap-4 transition-colors cursor-pointer ${
                    unlocked ? 'border-[#E5C97B] dark:border-[#7A5D24]' : 'border-[#DCE5D5] dark:border-[#2D4234]'
                  }`}
                >
                  <BadgeMedallion badge={badge} unlocked={unlocked} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                        {badge.title}
                      </h3>
                      {unlocked && <CheckCircle2 className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80] shrink-0" />}
                    </div>
                    <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1 leading-relaxed">
                      {badge.description}
                    </p>

                    <div className="mt-3">
                      <div className="flex items-center justify-between text-xs font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums mb-1">
                        <span>{unlocked ? 'Unlocked' : 'Progress'}</span>
                        <span>
                          {Math.min(currentVal, badge.targetValue)} / {badge.targetValue}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[#EDF3E7] dark:bg-[#24362A] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            unlocked ? 'bg-[#E09114]' : 'bg-[#2A7D4F]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 4: FREE CHARACTER & MEADOW STICKER PACK GIVEAWAY */}
      {section === 'stickers' && (
        <StickerPackGiveaway defaultRecipientName={activeChild.name} variant="embedded" />
      )}
    </div>
  );
};
