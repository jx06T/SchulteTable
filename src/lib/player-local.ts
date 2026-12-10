import { download } from './images'
import type { Locale } from './locale'
import { readPresets, storagePrefix, storedPreset } from './presets'
import { readRounds, roundPrefix, storedRound } from './round'

const nicknameKey = 'schulte:nickname:v1'
const nicknames: Record<Locale, readonly string[]> = {
  'zh-Hant': [
    '晨星','微光','白露','月舟','青禾','棲雲','小島','雨燕','星砂','北風','琥珀','松鼠',
    '山羌','岩燕','石虎','飛魚','海獺','白鷺','藍鵲','山雀','雨蛙','水鹿','小隼','赤狐',
    '南風','霧松','潮聲','海芋','霜葉','夏木','秋池','冬青','山嵐','星河','夕照','流螢',
    '墨點','方糖','跳格子','小羅盤','紙飛機','風向球','萬花筒','探照燈','三角尺','小陀螺','六角星','折紙船'
  ],
  en: [
    'Morning Star','Afterglow','Dewdrop','Moonbeam','Clover','Cloudlet','Pebble','Swift',
    'Stardust','North Wind','Amber','Squirrel','Pika','Kestrel','Wildcat','Flying Fish',
    'Sea Otter','Snowy Egret','Blue Jay','Chickadee','Tree Frog','Fawn','Puffin','Red Fox',
    'Sea Breeze','Misty Pine','High Tide','Snowdrop','Frostleaf','Juniper','Stillwater','Holly',
    'Silver Lining','Milky Way','Sunset','Firefly','Ink Spot','Sugar Cube','Hopscotch','Compass',
    'Paper Plane','Pinwheel','Prism','Lantern','Square One','Spinning Top','Six Point Star','Paper Boat'
  ]
}

export function nicknameSuggestion(current: string, locale: Locale) {
  const choices = nicknames[locale].filter(name => name !== current)
  return choices[Math.floor(Math.random()*choices.length)]
}

export function readNickname() {
  try { return localStorage.getItem(nicknameKey) ?? '' } catch { return '' }
}

export function saveNickname(value: string) {
  if (value.length > 24) throw new Error('Invalid nickname')
  localStorage.setItem(nicknameKey,value.trim())
}

export function downloadBackup() {
  const data = {
    format:'schulte-table-backup', version:1, nickname:readNickname(),
    presets:readPresets(), rounds:readRounds()
  }
  download(new File([JSON.stringify(data,null,2)],'schulte-table-backup.json',{type:'application/json'}))
}

export async function restoreBackup(file: File) {
  const data = JSON.parse(await file.text())
  if (data?.format !== 'schulte-table-backup' || data.version !== 1 || typeof data.nickname !== 'string'
    || data.nickname.length > 24 || !Array.isArray(data.presets) || !Array.isArray(data.rounds)) throw new Error('Invalid backup')

  const entries = new Map<string,string>()
  let presets = 0, rounds = 0
  for (const value of data.presets) {
    const preset = storedPreset(value)
    if (!preset) throw new Error('Invalid preset')
    const key = storagePrefix+preset.id
    if (entries.has(key) || localStorage.getItem(key) !== null) continue
    entries.set(key,JSON.stringify(preset))
    presets++
  }
  for (const value of data.rounds) {
    const round = storedRound(value)
    if (!round) throw new Error('Invalid round')
    const key = roundPrefix+round.id
    if (entries.has(key) || localStorage.getItem(key) !== null) continue
    entries.set(key,JSON.stringify(round))
    rounds++
  }
  const applied: string[] = []
  try {
    if (localStorage.getItem(nicknameKey) === null && data.nickname.trim()) entries.set(nicknameKey,data.nickname.trim())
    for (const [key,value] of entries) {
      localStorage.setItem(key,value)
      applied.push(key)
    }
  } catch (error) {
    for (const key of applied) localStorage.removeItem(key)
    throw error
  }
  return { presets, rounds }
}
