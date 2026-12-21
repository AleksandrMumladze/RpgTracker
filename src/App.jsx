import { useEffect, useRef, useState, useCallback } from 'react'
import { supabase } from './supabase'
import { levelInfo, bioDay, dayDiff, rollover, fmt, LIMIT } from './lib'

const CHORES = ['Подмести пол', 'Навести порядок в комнате', 'Постирать вещи']
const MUSCLES = ['Плечи', 'Спина', 'Ноги']
const BALMS = [
  { t: 'Прокрути бальзам вокруг костяшек 5 раз подряд', xp: 7 },
  { t: 'Покрути бальзам только НЕДОМИНАНТНОЙ (слабой) рукой 15 секунд', xp: 10 },
  { t: 'Перекати бальзам по всем пальцам туда-обратно 3 раза', xp: 6 },
  { t: 'Покрути бальзам ровно между двумя пальцами 10 раз', xp: 8 },
]
const btn = 'w-full py-4 rounded-2xl font-semibold bg-accent active:scale-95 hover:brightness-110 transition disabled:opacity-30 disabled:cursor-not-allowed disabled:active:scale-100'
const ghost = 'w-full py-4 px-4 rounded-2xl font-medium bg-bg border border-line hover:border-accent active:scale-95 transition text-left'

/* ---------- Вход ---------- */
function Auth() {
  const [mode, setMode] = useState('in')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setMsg('')
    const { data, error } = mode === 'in'
      ? await supabase.auth.signInWithPassword({ email, password: pass })
      : await supabase.auth.signUp({ email, password: pass })
    if (error) setMsg(error.message)
    else if (mode === 'up' && !data.session) setMsg('Подтверди email по ссылке из письма, затем войди.')
    setBusy(false)
  }
  const input = 'w-full bg-bg border border-line rounded-xl px-4 py-3 outline-none focus:border-accent'
  return (
    <div className="min-h-screen flex items-center justify-center p-5">
      <form onSubmit={submit} className="w-full max-w-sm bg-card border border-line rounded-3xl p-7 space-y-4 animate-pop">
        <h1 className="text-2xl font-bold">Квест дня</h1>
        <input className={input} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className={input} type="password" placeholder="Пароль (от 6 символов)" value={pass} onChange={(e) => setPass(e.target.value)} minLength={6} required />
        {msg && <p className="text-sm text-amber-300">{msg}</p>}
        <button className={btn} disabled={busy}>{mode === 'in' ? 'Войти' : 'Создать аккаунт'}</button>
        <button type="button" className="w-full text-sm text-mute" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg('') }}>
          {mode === 'in' ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}
        </button>
      </form>
    </div>
  )
}

const Splash = ({ text = 'Загрузка…' }) => <div className="min-h-screen flex items-center justify-center text-mute p-6 text-center">{text}</div>

/* ---------- Карточки ---------- */
function Card({ label, title, xp, children }) {
  return (
    <div className="w-full bg-card border border-line rounded-3xl p-7 shadow-2xl shadow-black/50 space-y-6">
      <div className="space-y-2 text-center">
        <div className="text-sm text-mute">{label}</div>
        {title && <h2 className="text-3xl font-bold leading-tight">{title}</h2>}
        {xp && <div className="inline-block text-sm text-gold bg-gold/10 rounded-full px-3 py-1">+{xp} XP</div>}
      </div>
      {children}
    </div>
  )
}

const Task = ({ label, title, xp, onDone, disabled, children }) => (
  <Card label={label} title={title} xp={xp}>
    {children}
    <button className={btn} onClick={onDone} disabled={disabled}>Выполнил задание</button>
  </Card>
)

// Единый блок статистики выбора: последние 2 раза + счётчики за всё время
function Stats({ kind, options, logs }) {
  const l = logs.filter((x) => x.kind === kind)
  const last = l.slice(-2).map((x) => x.choice)
  const text = last.length === 2 ? `Предпоследний раз: ${last[0]} → Последний раз: ${last[1]}`
    : last.length === 1 ? `Последний раз: ${last[0]}` : 'Пока ничего не выбиралось'
  return (
    <div className="rounded-2xl bg-bg border border-line p-4 text-sm space-y-2">
      <div className="text-mute">{text}</div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {options.map((o) => <span key={o}>{o}: <b>{l.filter((x) => x.choice === o).length}</b></span>)}
      </div>
    </div>
  )
}

const Choice = ({ label, options, onPick, stats }) => (
  <Card label={label} title="Выбери задание">
    <div className="space-y-3">{options.map((o) => <button key={o} className={ghost} onClick={() => onPick(o)}>{o}</button>)}</div>
    {stats}
  </Card>
)

const Counter = ({ label, v, max, onInc }) => (
  <div className="flex items-center justify-between rounded-2xl bg-bg border border-line p-4">
    <div><div className="text-sm text-mute">{label}</div><div className="text-2xl font-bold">{v} / {max}</div></div>
    <button className="w-14 h-14 rounded-xl bg-accent font-bold text-lg active:scale-90 transition disabled:opacity-30" disabled={v >= max} onClick={onInc}>+1</button>
  </div>
)

/* ---------- Таймер сериалов/YouTube ---------- */
function TvTimer({ p, save }) {
  const [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 250); return () => clearInterval(i) }, [])
  const running = !!p.tv_started_at
  const used = Number(p.tv_used_ms) + (running ? Date.now() - new Date(p.tv_started_at).getTime() : 0)
  const left = Math.max(0, LIMIT - used)
  useEffect(() => { if (running && left === 0) save({ tv_used_ms: LIMIT, tv_started_at: null }) })
  return (
    <div className="bg-card border border-line rounded-3xl p-6 space-y-4 text-center">
      <div className="text-sm text-mute">Сериалы / YouTube (лимит 2 часа)</div>
      {left === 0 && !running ? (
        <p className="text-amber-300 font-medium">Лимит YouTube/сериалов на сегодня исчерпан</p>
      ) : (
        <>
          <div className={`text-5xl font-bold tabular-nums ${running ? 'text-accent' : ''}`}>{fmt(left)}</div>
          {running
            ? <button className={btn} onClick={() => save({ tv_used_ms: Math.round(Math.min(LIMIT, used)), tv_started_at: null })}>Пауза</button>
            : <button className={btn} onClick={() => save({ tv_started_at: new Date().toISOString() })}>Старт</button>}
        </>
      )}
    </div>
  )
}

/* ---------- Особый квест ---------- */
function Quest({ level, dishes, onCook }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const doneToday = dishes.some((d) => d.day === bioDay())
  if (level < 15) return <div className="rounded-3xl border border-dashed border-line p-5 text-center text-mute">🔒 Особый квест: Приготовить новое блюдо (Откроется на 15 уровне)</div>
  return (
    <div className="space-y-3">
      {doneToday ? (
        <div className="rounded-3xl border border-line bg-card p-5 text-center text-mute">Сегодня блюдо уже приготовлено</div>
      ) : open ? (
        <div className="rounded-3xl border border-gold/60 bg-card p-5 space-y-3">
          <input className="w-full bg-bg border border-line rounded-xl px-4 py-3 outline-none focus:border-gold" placeholder="Название блюда (необязательно)" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="w-full py-4 rounded-2xl font-semibold bg-gold text-black active:scale-95 transition" onClick={() => { onCook(name); setOpen(false); setName('') }}>Приготовил! +300 XP</button>
        </div>
      ) : (
        <button className="w-full py-5 rounded-3xl font-semibold bg-gold text-black animate-glow active:scale-95 transition" onClick={() => setOpen(true)}>🍳 Особый квест: Приготовить новое блюдо</button>
      )}
      <div className="text-center text-sm text-mute">
        Приготовлено блюд: <b className="text-slate-100">{dishes.length}</b>
        {dishes.length > 0 && <> · последнее: {dishes[dishes.length - 1].name}</>}
      </div>
    </div>
  )
}

/* ---------- Мини-блок «Бальзам-прайминг» (только этап 1) ---------- */
function Balm({ p, onRoll, onDone }) {
  const box = 'w-[92%] mx-auto rounded-2xl border border-line bg-card/60 p-4 text-center'
  const task = p.balm_task == null ? null : BALMS[p.balm_task]
  if (p.balm_done && task) return <div className={`${box} text-sm text-mute`}>✅ Разминка выполнена (+{task.xp} XP)</div>
  if (!task) return (
    <button onClick={onRoll} className={`${box} block hover:border-accent active:scale-95 transition`}>
      <div className="text-sm font-medium">🌀 Сначала покрутить бальзам</div>
      <div className="text-xs text-mute mt-1">Необязательно • +6–10 XP</div>
    </button>
  )
  return (
    <div className={`${box} space-y-3`}>
      <div className="text-sm">{task.t}</div>
      <div className="inline-block text-xs text-gold bg-gold/10 rounded-full px-2.5 py-0.5">+{task.xp} XP</div>
      <button className="w-full py-2.5 rounded-xl text-sm font-medium bg-accent/80 active:scale-95 hover:brightness-110 transition" onClick={onDone}>Готово, забрать XP</button>
    </div>
  )
}

/* ---------- Игра ---------- */
function Game({ uid }) {
  const [p, setP] = useState(null)
  const [logs, setLogs] = useState([])
  const [dishes, setDishes] = useState([])
  const [toasts, setToasts] = useState([])
  const [menu, setMenu] = useState(false)
  const [warn, setWarn] = useState(false)
  const [err, setErr] = useState('')
  const pr = useRef(null)
  pr.current = p

  const toast = (text, type = 'xp') => {
    const id = Math.random()
    setToasts((t) => [...t, { id, text, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800)
  }

  const save = useCallback(async (patch) => {
    pr.current = { ...pr.current, ...patch }
    setP((prev) => ({ ...prev, ...patch }))
    const { error } = await supabase.from('profiles').update(patch).eq('user_id', uid)
    if (error) toast('Не удалось сохранить: ' + error.message, 'err')
  }, [uid])

  useEffect(() => {
    (async () => {
      let { data: row, error } = await supabase.from('profiles').select('*').eq('user_id', uid).maybeSingle()
      if (!error && !row) ({ data: row, error } = await supabase.from('profiles').insert({ user_id: uid }).select().single())
      if (error || !row) return setErr('Не удалось загрузить данные. Проверь, что SQL-скрипт выполнен, а ключи в .env верные.')
      const [l, d] = await Promise.all([
        supabase.from('choice_log').select('kind,choice,created_at').order('created_at'),
        supabase.from('dishes').select('name,day,created_at').order('created_at'),
      ])
      setLogs(l.data || []); setDishes(d.data || [])
      const patch = rollover(row)
      if (patch) { row = { ...row, ...patch }; supabase.from('profiles').update(patch).eq('user_id', uid).then(() => {}) }
      if (row.last_done_day && dayDiff(bioDay(), row.last_done_day) === 2) setWarn(true)
      setP(row)
    })()
  }, [uid])

  // Смена суток в 04:00, пока вкладка открыта
  useEffect(() => {
    const t = () => { const c = pr.current; if (!c) return; const patch = rollover(c); if (patch) save(patch) }
    const i = setInterval(t, 30000)
    document.addEventListener('visibilitychange', t)
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', t) }
  }, [save])

  const award = (base) => {
    const c = pr.current
    const crit = Math.random() < 0.15
    const gain = crit ? base * 2 : base
    const total = c.total_xp + gain
    if (crit) toast(`⚡ Крит дисциплины! Двойной опыт! +${gain} XP`, 'crit'); else toast(`+${gain} XP`)
    const nl = levelInfo(total).level
    if (nl > levelInfo(c.total_xp).level) setTimeout(() => toast(`🆙 Новый уровень: ${nl}!`, 'level'), 450)
    return { total_xp: total }
  }
  const done = (xp, extra = {}) => save({ ...award(xp), stage: pr.current.stage + 1, branch: null, picked: null, ...extra })
  const finishDay = () => {
    const c = pr.current, t = bioDay()
    const streak = c.last_done_day === t ? c.streak : c.streak + 1
    done(100, { streak, last_done_day: t })
    setTimeout(() => toast(`🔥 День засчитан! Серия: ${streak} дн.`, 'level'), 900)
  }
  const pick = (kind, choice) => {
    setLogs((l) => [...l, { kind, choice, created_at: new Date().toISOString() }])
    supabase.from('choice_log').insert({ kind, choice }).then(({ error }) => error && toast(error.message, 'err'))
    save({ picked: choice })
  }
  const cook = (name) => {
    const n = name.trim() || 'Новое блюдо', day = bioDay()
    setDishes((d) => [...d, { name: n, day, created_at: new Date().toISOString() }])
    supabase.from('dishes').insert({ name: n, day }).then(({ error }) => error && toast(error.message, 'err'))
    save(award(300))
  }
  const rollBalm = () => { if (pr.current.balm_task == null) save({ balm_task: Math.floor(Math.random() * BALMS.length) }) }
  const doneBalm = () => {
    const c = pr.current
    if (c.balm_done || c.balm_task == null) return
    save({ ...award(BALMS[c.balm_task].xp), balm_done: true })
  }
  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), profile: p, choice_log: logs, dishes }, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = 'rpg-progress.json'; a.click()
  }

  if (err) return <Splash text={err} />
  if (!p) return <Splash />
  const li = levelInfo(p.total_xp), S = p.stage
  let view

  if (S === 1) view = (
    <div className="space-y-4">
      <Task label="Утренний старт" title="Заправить кровать" xp={15} onDone={() => done(15)} />
      <Balm p={p} onRoll={rollBalm} onDone={doneBalm} />
    </div>
  )
  else if (S === 2) view = p.picked
    ? <Task label="Бытовое задание" title={p.picked} xp={40} onDone={() => done(40)} />
    : <Choice label="Бытовой выбор" options={CHORES} onPick={(o) => pick('chore', o)} stats={<Stats kind="chore" options={CHORES} logs={logs} />} />
  else if (S === 3) view = <Task label="Питание" title="Позавтракать" xp={15} onDone={() => done(15)} />
  else if (S === 4) {
    if (!p.branch) view = (
      <Card label="Что сегодня?" title="Выбери направление">
        <div className="space-y-3">
          <button className={ghost} onClick={() => save({ branch: 'workout' })}>Тренировка</button>
          <button className={ghost} onClick={() => save({ branch: 'outfit' })}>Выбор одежды</button>
        </div>
      </Card>
    )
    else if (p.branch === 'outfit') view = <Task label="Выбор одежды" title="Собрать 3 образа" xp={30} onDone={() => done(30)} />
    else if (!p.picked) view = <Choice label="Тренировка" options={MUSCLES} onPick={(o) => pick('workout', o)} stats={<Stats kind="workout" options={MUSCLES} logs={logs} />} />
    else view = <Task label="Тренировка" title={`Тренировка: ${p.picked}`} xp={50} onDone={() => done(50)} />
  }
  else if (S === 5) view = <Task label="Гигиена" title="Помыться" xp={20} onDone={() => done(20)} />
  else if (S === 6) view = (
    <Task label="Ключевое задание" title="Собрать 10 годных контактов и написать пяти" xp={100}
      disabled={p.contacts < 10 || p.messages < 5} onDone={finishDay}>
      <div className="space-y-3">
        <Counter label="Собрано контактов" v={p.contacts} max={10} onInc={() => save({ contacts: Math.min(10, p.contacts + 1) })} />
        <Counter label="Отправлено сообщений" v={p.messages} max={5} onInc={() => save({ messages: Math.min(5, p.messages + 1) })} />
      </div>
    </Task>
  )
  else view = (
    <div className="space-y-4">
      <div className="bg-card border border-line rounded-3xl p-7 text-center space-y-3">
        <h1 className="text-4xl font-bold">Свободное время</h1>
        <p className="text-sm text-mute">Можно погулять, поработать над заказами по ботам/сайтам, отдохнуть — но без TikTok, игр и сжигания дофаминовых рецепторов</p>
      </div>
      <TvTimer p={p} save={save} />
      <Quest level={li.level} dishes={dishes} onCook={cook} />
    </div>
  )

  const tone = { xp: 'bg-card border-line', crit: 'bg-gold text-black border-gold font-semibold', level: 'bg-accent border-accent font-semibold', err: 'bg-red-900 border-red-700' }
  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex items-start justify-between px-5 pt-5">
        <div className="w-40">
          <div className="text-sm font-semibold">Ур. {li.level}</div>
          <div className="h-1.5 bg-line rounded-full mt-1.5 overflow-hidden"><div className="h-full bg-accent transition-all duration-700" style={{ width: `${(li.into / li.need) * 100}%` }} /></div>
          <div className="text-[11px] text-mute mt-1">{li.into} / {li.need} XP</div>
        </div>
        <div className="text-sm text-gold">🔥 Серия: {p.streak} дн.</div>
      </header>
      {warn && (
        <button onClick={() => setWarn(false)} className="mx-5 mt-4 text-left text-sm rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 p-3">
          Вчера был пропуск. Сегодня пропускать нельзя, чтобы сохранить серию!
        </button>
      )}
      <main className="flex-1 flex items-center justify-center p-5">
        <div key={`${S}-${p.branch}-${p.picked}`} className="w-full max-w-md animate-pop">{view}</div>
      </main>

      <div className="fixed top-16 inset-x-0 flex flex-col items-center gap-2 pointer-events-none px-4">
        {toasts.map((t) => <div key={t.id} className={`animate-toast border rounded-2xl px-4 py-3 text-sm shadow-xl ${tone[t.type]}`}>{t.text}</div>)}
      </div>

      <button aria-label="Настройки" onClick={() => setMenu(true)} className="fixed bottom-4 right-4 w-9 h-9 rounded-full text-mute opacity-40 hover:opacity-100 transition">⚙</button>
      {menu && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-5 z-10" onClick={() => setMenu(false)}>
          <div className="w-full max-w-xs bg-card border border-line rounded-3xl p-5 space-y-3 animate-pop" onClick={(e) => e.stopPropagation()}>
            <button className={ghost} onClick={exportJson}>Экспорт прогресса (JSON)</button>
            <button className={ghost} onClick={() => supabase.auth.signOut()}>Выйти</button>
            <button className="w-full text-sm text-mute py-2" onClick={() => setMenu(false)}>Закрыть</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => subscription.unsubscribe()
  }, [])
  if (!ready) return <Splash />
  return session ? <Game key={session.user.id} uid={session.user.id} /> : <Auth />
}
