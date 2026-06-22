import { Router, type Request, type Response } from "express"
import * as albumService from "../services/album.js"
import type { CardRarity } from "../../shared/types.js"

const router = Router()

router.get("/", (req: Request, res: Response) => {
  const { userId } = req.query
  if (!userId) {
    res.status(400).json({ error: "缺少用户ID" })
    return
  }
  const result = albumService.getAlbum(userId as string)
  if ("error" in result) {
    res.status(400).json(result)
    return
  }
  res.json(result)
})

router.post("/claim", (req: Request, res: Response) => {
  const { userId, rarity } = req.body
  if (!userId || !rarity) {
    res.status(400).json({ error: "参数不完整" })
    return
  }
  const validRarities: CardRarity[] = ["N", "R", "SR", "SSR"]
  if (!validRarities.includes(rarity as CardRarity)) {
    res.status(400).json({ error: "无效的稀有度" })
    return
  }
  const result = albumService.claimRarityReward(userId as string, rarity as CardRarity)
  if ("error" in result) {
    res.status(400).json(result)
    return
  }
  res.json(result)
})

export default router
