import type { LayoutVersion } from './board-layout'

export const openingDuration = 1950
export const rankWindowMs = 24 * 60 * 60 * 1000
export const maxRankedDuration = 3600 * 1000
export const maxRankedPicks = 2048
export const rankedRoundId = /^[0-9a-f]{32}$/

export type RankTicket = { id: string; boardKey: string; seed: number; layoutVersion: LayoutVersion; expiresAt: number }
export type RankedPick = [index: number, elapsed: number]
export type RankSubmission = { elapsed: number; picks: RankedPick[] }
export type RankStatus = 'pending' | 'accepted' | 'review' | 'expired' | 'rejected'
export type Standing = { rank: number; name: string; elapsed: number }
export type PersonalStanding = { boardKey: string; count: number; elapsed: number; rank: number | null; percentile: number | null }
export type BoardStanding = PersonalStanding & { bestRoundId: string; listed: boolean; nickname: string }
export type Ranking = { count: number; leaders: Standing[]; personal: BoardStanding | null }
export type RankingSummary = { personal: PersonalStanding[]; topTenUnlocked: boolean }
