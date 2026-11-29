import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import CampusDashboard, { useCampusClock } from '../layouts/CampusDashboard'
import { getCharacter } from '../characters'
import { levelMinimums, promotionStreak } from '../config'
import { readProfile } from '../profile'
import '../styles/overdue-settlement.css'
import '../styles/level-change.css'

export default function LevelChange({ before, after, points, onContinue }: {
  before: number
  after: number
  points: number
  onContinue: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const promotion = after > before
  const character = getCharacter(readProfile().character)

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className="settlement-dialog level-change"
      data-direction={promotion ? 'up' : 'down'}
      aria-labelledby="level-change-title"
      onCancel={(event) => { event.preventDefault(); onContinue() }}
    >
      <h2 id="level-change-title">{promotion ? 'LEVEL UP!' : 'LEVEL DOWN'}</h2>
      <img className="level-change-character" src={character.image} alt="" />
      <div className="level-change-levels">
        <span>Lv.{before}</span><span aria-hidden="true">→</span><strong>Lv.{after}</strong>
      </div>
      <p>{promotion
        ? <>성장 포인트 {points} · 연속 전부 완료 {promotionStreak}일 달성!<br />연속 일수는 다시 0부터 시작해요.</>
        : <>성장 포인트 {points}<br />포인트가 최소점({levelMinimums[before - 1]}) 아래로 내려갔어요.</>}</p>
      <footer className="settlement-actions">
        <button type="button" onClick={onContinue}>성적표 보기</button>
      </footer>
    </dialog>
  )
}

export function LevelChangePreview() {
  const now = useCampusClock()
  const navigate = useNavigate()
  return (
    <CampusDashboard now={now} growthPoints={31} level={3}>
      <div className="today-plan" aria-hidden="true" />
      <LevelChange before={2} after={3} points={31} onContinue={() => navigate('/home')} />
    </CampusDashboard>
  )
}
