import React from 'react';

export default function QuizAnalytics({
  quiz,
  analytics,
  loading,
  sessions,
  busy,
  onBack,
  onOpenSession,
  onDeleteSession,
}) {
  const quizSessions = sessions.filter((session) => session.quiz_id === quiz.id);

  return (
    <div className="page analytics-page">
      <div className="topline"><button className="back-link" onClick={onBack}>← Atelier admin</button></div>
      <div className="page-heading"><p className="eyebrow">{quiz.category}</p><h1>{quiz.title}</h1><p>Résultats cumulés des tentatives individuelles et des sessions en direct.</p></div>
      {loading
        ? <div className="empty-state"><p>Chargement des statistiques…</p></div>
        : analytics && <>
          <section className="analytics-summary">
            <div><strong>{analytics.participant_count}</strong><span>participants uniques</span></div>
            <p>Les pourcentages sont calculés sur les réponses reçues à chaque question.</p>
          </section>
          <section className="analytics-questions">
            <div className="section-heading"><div><p className="eyebrow">Réponses cumulées</p><h2>Résultats par question</h2></div></div>
            {(analytics.questions || []).map((question, index) => (
              <article className="analytics-question" key={question.question_id}>
                <div className="analytics-question-heading"><div><p className="eyebrow">Question {index + 1}</p><h3>{question.prompt}</h3></div><span>{question.total_responses} réponse{question.total_responses === 1 ? '' : 's'}</span></div>
                {question.image_url && <img className="analytics-question-image" src={question.image_url} alt={question.image_alt || `Illustration : ${question.prompt}`} />}
                <div className="analytics-answer-list">
                  {(question.answers || []).map((answer) => (
                    <div className={`analytics-answer ${answer.is_correct ? 'is-correct' : ''}`} key={answer.answer_id}>
                      <div><span>{answer.answer_text}{answer.is_correct ? ' · Bonne réponse' : ''}</span><strong>{answer.response_count} · {answer.percentage}%</strong></div>
                      <div className="session-progress"><span style={{ width: `${answer.percentage}%` }} /></div>
                    </div>
                  ))}
                </div>
              </article>
            ))}
            {analytics.questions?.length === 0 && <div className="empty-state"><p>Ce quiz ne contient pas encore de question.</p></div>}
          </section>
          <p className="analytics-history-note">Les tentatives individuelles réalisées avant l’activation de l’historique ne contiennent pas le détail des choix. Les nouvelles tentatives et les réponses des sessions sont comptabilisées.</p>
          <section className="analytics-sessions">
            <div className="section-heading"><div><p className="eyebrow">Sessions en direct</p><h2>Résultats de chaque session</h2></div><span className="level-count">{quizSessions.length} session{quizSessions.length === 1 ? '' : 's'}</span></div>
            {quizSessions.length === 0
              ? <div className="empty-state"><p>Aucune session en direct n’a encore été créée pour ce quiz.</p></div>
              : <div className="active-session-list">{quizSessions.map((session) => <article className="active-session-row" key={session.id}><div><strong>{session.mode === 'kahoot' ? 'Mode Kahoot' : 'Mode libre'} · {session.join_code}</strong><span>{session.status === 'lobby' ? 'Salle d’attente' : session.status === 'finished' ? 'Terminée' : 'En cours'}</span></div><div className="session-row-actions"><button className="button button-outline" onClick={() => onOpenSession(session)}>Voir les résultats</button><button className="button button-danger" disabled={busy} onClick={() => onDeleteSession(session)}>Supprimer</button></div></article>)}</div>}
          </section>
        </>}
    </div>
  );
}
