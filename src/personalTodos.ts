export const importantScore = 55

// 서버 V_TODO_PRIORITY와 같은 점수표: 중요도×10 + 마감 점수
// (지남 35, 오늘 30, 내일 25, 2~3일 15, 4~7일 5, 그 외·마감 없음 0). today는 오전 4시 기준 날짜
export function priorityScore(importance: number, dueDate: string | null | undefined, today: string) {
  if (!dueDate) return importance * 10
  const days = Math.round((Date.parse(dueDate) - Date.parse(today)) / 86_400_000)
  const urgency = days < 0 ? 35 : days === 0 ? 30 : days === 1 ? 25 : days <= 3 ? 15 : days <= 7 ? 5 : 0
  return importance * 10 + urgency
}

// 오늘 날짜 (한국 시간, 하루 경계 오전 4시)
export function businessDateKey(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' })
    .format(new Date(now.getTime() - 4 * 60 * 60 * 1000))
}
