import { Link } from 'react-router-dom'
import { getCharacter } from '../characters'
import { shortDateFormat } from '../dailyResults'
import type { CharacterId } from '../characters'
import { readProfile } from '../profile'
import '../styles/pass-result.css'

export default function PassResult({ pass, animate }: { pass: { title: string; status: string; senderCharacter?: CharacterId; dueDate: string; from: string }; animate: boolean }) {
  const accepted = pass.status === 'accepted'
  const showAnimation = accepted && animate
  const requester = getCharacter(pass.senderCharacter ?? 'uniform')
  const recipient = getCharacter(readProfile().character)
  const due = pass.dueDate ? `~ ${shortDateFormat.format(new Date(`${pass.dueDate}T00:00:00Z`))}` : '마감 없음'

  return (
    <section className="today-plan daily-report team-board pass-result-board" aria-labelledby="pass-result-title">
      <Link className="report-back team-link" to="/team/passes">◀ 뒤로</Link>
      <header className="today-plan-header">
        <div>
          <h1 id="pass-result-title">할 일 패스</h1>
          <p>{pass.title} · {pass.from} → 나</p>
        </div>
      </header>
      <div className="pass-transfer" data-accepted={accepted} data-animate={showAnimation} aria-hidden="true">
        <img className="pass-transfer-from" src={requester.image} alt="" />
        <div className="pass-transfer-card"><strong>{pass.title}</strong><small>{due}</small></div>
        <div className="pass-transfer-arrows"><span>→</span><span>→</span><span>→</span></div>
        <img className="pass-transfer-to" src={recipient.image} alt="" />
      </div>
      <p className="pass-result-message" data-accepted={accepted} role="status">
        <span className="pass-status" data-status={accepted ? 'accepted' : 'rejected'}>{accepted ? '수락' : '거절'}</span>
        {accepted ? `이제 ${pass.title}의 담당자는 나예요. 오늘 계획에 담을 수 있어요.` : `거절했어요. 담당자는 ${pass.from} 그대로예요.`}
      </p>
      <footer className="pass-result-actions">
        <Link className="team-link" to="/team/passes">패스 목록</Link>
        <Link className="team-link pass-open" to="/home">오늘 계획으로</Link>
      </footer>
    </section>
  )
}
