import { v4 as uuid } from "uuid"
import { query, run, transaction } from "../db.js"
import type {
  Card,
  CardRarity,
  AlbumData,
  AlbumCard,
  RarityProgress,
  ClaimRewardResult,
} from "../../shared/types.js"
import { RARITY_REWARDS } from "../../shared/types.js"

const ALL_RARITIES: CardRarity[] = ["N", "R", "SR", "SSR"]

export function getAlbum(userId: string): AlbumData | { error: string } {
  const users = query<{ id: string }>("SELECT id FROM users WHERE id = ?", [userId])
  if (users.length === 0) return { error: "用户不存在" }

  const allCards = query<Card>("SELECT * FROM cards ORDER BY rarity ASC, basePrice DESC")

  const userCards = query<{
    cardId: string
    copies: number
    firstAcquiredAt: number
  }>(
    `SELECT cardId, COUNT(*) as copies, MIN(acquiredAt) as firstAcquiredAt
     FROM user_cards
     WHERE userId = ?
     GROUP BY cardId`,
    [userId]
  )

  const userCardMap = new Map(userCards.map((uc) => [uc.cardId, uc]))

  const claimedRewards = query<{ rarity: string }>(
    "SELECT rarity FROM claimed_rewards WHERE userId = ?",
    [userId]
  )
  const claimedSet = new Set(claimedRewards.map((r) => r.rarity as CardRarity))

  const albumCards: AlbumCard[] = allCards.map((card) => {
    const owned = userCardMap.get(card.id)
    return {
      ...card,
      owned: !!owned,
      copies: owned?.copies ?? 0,
      firstAcquiredAt: owned?.firstAcquiredAt ?? null,
    }
  })

  const rarityProgress: RarityProgress[] = ALL_RARITIES.map((rarity) => {
    const cardsOfRarity = albumCards.filter((c) => c.rarity === rarity)
    const total = cardsOfRarity.length
    const owned = cardsOfRarity.filter((c) => c.owned).length
    const rate = total > 0 ? owned / total : 0
    const completed = total > 0 && owned === total
    return {
      rarity,
      total,
      owned,
      rate,
      completed,
      rewardAmount: RARITY_REWARDS[rarity],
      rewardClaimed: claimedSet.has(rarity),
    }
  })

  const totalCards = albumCards.length
  const totalOwned = albumCards.filter((c) => c.owned).length
  const overallRate = totalCards > 0 ? totalOwned / totalCards : 0

  return {
    totalCards,
    totalOwned,
    overallRate,
    rarityProgress,
    cards: albumCards,
  }
}

export function claimRarityReward(
  userId: string,
  rarity: CardRarity
): ClaimRewardResult | { error: string } {
  return transaction(() => {
    const users = query<{ balance: number; id: string }>(
      "SELECT * FROM users WHERE id = ?",
      [userId]
    )
    if (users.length === 0) return { error: "用户不存在" }

    const allCards = query<Card>("SELECT * FROM cards WHERE rarity = ?", [rarity])
    if (allCards.length === 0) return { error: "该稀有度无卡牌" }

    const ownedCardIds = query<{ cardId: string }>(
      "SELECT DISTINCT cardId FROM user_cards WHERE userId = ?",
      [userId]
    )
    const ownedSet = new Set(ownedCardIds.map((c) => c.cardId))
    const allOwned = allCards.every((card) => ownedSet.has(card.id))
    if (!allOwned) return { error: "尚未集齐该稀有度所有卡牌" }

    const claimed = query<{ id: string }>(
      "SELECT id FROM claimed_rewards WHERE userId = ? AND rarity = ?",
      [userId, rarity]
    )
    if (claimed.length > 0) return { error: "该奖励已领取" }

    const rewardAmount = RARITY_REWARDS[rarity]
    run("UPDATE users SET balance = balance + ? WHERE id = ?", [rewardAmount, userId])

    const rewardId = uuid()
    run(
      "INSERT INTO claimed_rewards (id, userId, rarity, claimedAt) VALUES (?, ?, ?, ?)",
      [rewardId, userId, rarity, Date.now()]
    )

    const updatedUsers = query<{ balance: number }>(
      "SELECT balance FROM users WHERE id = ?",
      [userId]
    )

    return {
      success: true,
      rarity,
      amount: rewardAmount,
      newBalance: updatedUsers[0]?.balance ?? 0,
    }
  })
}
