export const LIMIT = 2 * 60 * 60 * 1000 // 2 часа в мс
const pad = (n) => String(n).padStart(2, '0')

// Биологические сутки начинаются в 04:00
export const bioDay = (d = new Date()) => {
  const x = new Date(d.getTime() - 4 * 3600e3)
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`
}
export const dayDiff = (a, b) => Math.round((new Date(a) - new Date(b)) / 864e5)

// Переход с уровня L на L+1 = 150 + L*50 XP
export function levelInfo(xp) {
  let level = 1, rest = xp
  while (rest >= 150 + level * 50) { rest -= 150 + level * 50; level++ }
  return { level, into: rest, need: 150 + level * 50 }
}

// Если наступили новые сутки — возвращает патч для сброса дня (и стрика при 2 пропусках подряд)
export function rollover(p) {
  const t = bioDay()
  if (p.day_key === t) return null
  const patch = { day_key: t, stage: 1, branch: null, picked: null, contacts: 0, messages: 0, tv_used_ms: 0, tv_started_at: null, balm_task: null, balm_done: false }
  if (p.last_done_day && p.streak > 0 && dayDiff(t, p.last_done_day) >= 3) patch.streak = 0
  return patch
}

export const fmt = (ms) => {
  const s = Math.ceil(ms / 1000)
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
}
