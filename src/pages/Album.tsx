import { useState, useEffect, useCallback } from "react"
import { useAppStore } from "@/store"
import { api } from "@/api"
import type { AlbumData, RarityFilter, CardRarity } from "../../shared/types"
import { RARITY_COLORS, RARITY_BG, RARITY_LABELS, RARITY_REWARDS } from "../../shared/types"
import { BookOpen, Trophy, Lock, Gift, Coins } from "lucide-react"

const FILTERS: { value: RarityFilter; label: string }[] = [
  { value: "ALL", label: "全部" },
  { value: "N", label: "N 普通" },
  { value: "R", label: "R 稀有" },
  { value: "SR", label: "SR 史诗" },
  { value: "SSR", label: "SSR 传说" },
]

export default function Album() {
  const { user, refreshBalance } = useAppStore()
  const [album, setAlbum] = useState<AlbumData | null>(null)
  const [filter, setFilter] = useState<RarityFilter>("ALL")
  const [claiming, setClaiming] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const fetchAlbum = useCallback(async () => {
    if (!user) return
    try {
      const data = await api.getAlbum(user.id)
      setAlbum(data)
    } catch {}
  }, [user])

  useEffect(() => {
    fetchAlbum()
  }, [fetchAlbum])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2500)
    return () => clearTimeout(t)
  }, [toast])

  const handleClaim = async (rarity: CardRarity) => {
    if (!user || claiming) return
    setClaiming(rarity)
    try {
      const result = await api.claimRarityReward(user.id, rarity)
      if (result.success) {
        setToast(`领取成功！获得 ${(result.amount / 100).toFixed(0)} G`)
        await Promise.all([fetchAlbum(), refreshBalance()])
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "领取失败"
      setToast(msg)
    } finally {
      setClaiming(null)
    }
  }

  const filteredCards = album
    ? filter === "ALL"
      ? album.cards
      : album.cards.filter((c) => c.rarity === filter)
    : []

  if (!album) {
    return (
      <div className="flex items-center justify-center h-96 text-dimmed text-xs">
        加载中...
      </div>
    )
  }

  return (
    <div className="p-4 lg:p-6 space-y-6">
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-secondary border border-gold text-gold px-4 py-2 rounded-lg text-sm shadow-lg">
          {toast}
        </div>
      )}

      <div className="flex items-center gap-2">
        <BookOpen size={20} className="text-gold" />
        <h1 className="font-display text-gold text-lg tracking-wider">COLLECTION ALBUM</h1>
      </div>

      <div className="bg-secondary rounded-xl border border-border p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm text-white mb-1">总收集进度</h2>
            <p className="text-xs text-dimmed">收集唯一卡牌解锁稀有度奖励</p>
          </div>
          <div className="text-right">
            <p className="font-display text-gold text-2xl">
              {album.totalOwned}
              <span className="text-dimmed text-sm"> / {album.totalCards}</span>
            </p>
            <p className="text-xs text-gold">
              {(album.overallRate * 100).toFixed(1)}%
            </p>
          </div>
        </div>
        <div className="w-full h-3 bg-card rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-gold to-amber-400 transition-all duration-500"
            style={{ width: `${album.overallRate * 100}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {album.rarityProgress.map((rp) => (
          <div
            key={rp.rarity}
            className="bg-secondary rounded-xl border p-4 transition-all"
            style={{ borderColor: RARITY_COLORS[rp.rarity] }}
          >
            <div className="flex items-center justify-between mb-3">
              <span
                className="text-sm font-bold"
                style={{ color: RARITY_COLORS[rp.rarity] }}
              >
                {rp.rarity} {RARITY_LABELS[rp.rarity]}
              </span>
              {rp.completed && !rp.rewardClaimed && (
                <Trophy size={14} style={{ color: RARITY_COLORS[rp.rarity] }} />
              )}
              {rp.rewardClaimed && (
                <Gift size={14} className="text-dimmed" />
              )}
            </div>
            <p className="font-display text-white text-lg mb-1">
              {rp.owned}
              <span className="text-dimmed text-xs"> / {rp.total}</span>
            </p>
            <div className="w-full h-1.5 bg-card rounded-full overflow-hidden mb-3">
              <div
                className="h-full transition-all duration-500"
                style={{
                  width: `${rp.rate * 100}%`,
                  backgroundColor: RARITY_COLORS[rp.rarity],
                }}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-dimmed">
                奖励 {(RARITY_REWARDS[rp.rarity] / 100).toFixed(0)}G
              </span>
              {rp.rewardClaimed ? (
                <span className="text-[10px] text-dimmed">已领取</span>
              ) : rp.completed ? (
                <button
                  onClick={() => handleClaim(rp.rarity)}
                  disabled={claiming === rp.rarity}
                  className="flex items-center gap-1 text-[10px] px-2 py-1 rounded font-bold text-primary transition-all hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: RARITY_COLORS[rp.rarity] }}
                >
                  <Coins size={10} />
                  {claiming === rp.rarity ? "领取中" : "领取"}
                </button>
              ) : (
                <span className="flex items-center gap-1 text-[10px] text-dimmed">
                  <Lock size={10} />
                  未集齐
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="bg-secondary rounded-xl border border-border p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm text-white">卡牌图鉴</h2>
          <div className="flex gap-1.5 flex-wrap">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                onClick={() => setFilter(f.value)}
                className={`text-[10px] px-2.5 py-1 rounded-md transition-all ${
                  filter === f.value
                    ? "bg-gold text-primary font-bold"
                    : "bg-card text-muted hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredCards.length === 0 ? (
          <p className="text-dimmed text-xs py-8 text-center">该分类下暂无卡牌</p>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {filteredCards.map((card) => (
              <div
                key={card.id}
                className="relative rounded-lg border p-3 text-center transition-all"
                style={{
                  borderColor: card.owned ? RARITY_COLORS[card.rarity] : "rgba(255,255,255,0.08)",
                  backgroundColor: card.owned
                    ? RARITY_BG[card.rarity]
                    : "rgba(255,255,255,0.03)",
                }}
              >
                {!card.owned && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-primary/60 backdrop-blur-[1px]">
                    <Lock size={20} className="text-dimmed" />
                  </div>
                )}
                <div
                  className="w-10 h-10 mx-auto mb-2 rounded-md flex items-center justify-center"
                  style={{
                    backgroundColor: card.owned ? RARITY_BG[card.rarity] : "transparent",
                  }}
                >
                  <span
                    className="font-display font-bold"
                    style={{
                      color: card.owned ? RARITY_COLORS[card.rarity] : "rgba(255,255,255,0.2)",
                      fontSize: card.rarity === "SSR" ? 14 : card.rarity === "SR" ? 13 : 12,
                    }}
                  >
                    {card.rarity}
                  </span>
                </div>
                <p
                  className={`text-xs truncate mb-0.5 ${
                    card.owned ? "text-white" : "text-dimmed"
                  }`}
                >
                  {card.owned ? card.name : "???"}
                </p>
                {card.owned && card.copies > 1 && (
                  <span
                    className="text-[10px] font-bold"
                    style={{ color: RARITY_COLORS[card.rarity] }}
                  >
                    ×{card.copies}
                  </span>
                )}
                {card.owned && (
                  <p className="text-[10px] text-dimmed mt-0.5">
                    {(card.basePrice / 100).toFixed(0)}G
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
