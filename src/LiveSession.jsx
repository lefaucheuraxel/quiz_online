import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './lib/supabase.js';

export default function LiveSession({ sessionId, user, onExit }) {
  const [session, setSession] = useState(null);
  const [quiz, setQuiz] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [responses, setResponses] = useState([]);
  const [results, setResults] = useState({});
  const [selections, setSelections] = useState({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const isHost = session?.host_id === user.id;

  const refresh = useCallback(async () => {
    const { data: sessionData, error: sessionError } = await supabase
      .from('quiz_sessions')
      .select('*')
      .eq('id', sessionId)
      .maybeSingle();
    if (sessionError) return setNotice(`Impossible d’actualiser la session : ${sessionError.message}`);
    if (!sessionData) return setNotice('Cette session n’est plus disponible.');

    const [quizResult, levelResult, participantResult, responseResult] = await Promise.all([
      supabase.from('quizzes').select('id,title,category').eq('id', sessionData.quiz_id).maybeSingle(),
      supabase.from('quiz_levels').select('id,title,sort_order').eq('quiz_id', sessionData.quiz_id).order('sort_order'),
      supabase.from('quiz_session_participants').select('session_id,user_id,joined_at').eq('session_id', sessionId),
      supabase.from('quiz_session_answers').select('session_id,user_id,question_id,answer_id,answered_at').eq('session_id', sessionId),
    ]);
    const firstError = [quizResult, levelResult, participantResult, responseResult].find((item) => item.error);
    if (firstError) return setNotice(`Impossible de charger la session : ${firstError.error.message}`);

    const levelRows = levelResult.data || [];
    const levelIds = levelRows.map((level) => level.id);
    const { data: questionRows, error: questionError } = levelIds.length
      ? await supabase.from('questions').select('*').in('level_id', levelIds).order('sort_order')
      : { data: [], error: null };
    if (questionError) return setNotice(`Impossible de charger les questions : ${questionError.message}`);

    const orderedQuestions = [...(questionRows || [])].sort((a, b) => {
      const levelOrder = levelRows.find((level) => level.id === a.level_id)?.sort_order - levelRows.find((level) => level.id === b.level_id)?.sort_order;
      return levelOrder || a.sort_order - b.sort_order;
    });
    const questionIds = orderedQuestions.map((question) => question.id);
    const { data: answerRows, error: answerError } = questionIds.length
      ? await supabase.from('answers').select('id,question_id,answer_text,sort_order').in('question_id', questionIds).order('sort_order')
      : { data: [], error: null };
    if (answerError) return setNotice(`Impossible de charger les choix : ${answerError.message}`);

    const participantRows = participantResult.data || [];
    const userIds = [...new Set([sessionData.host_id, ...participantRows.map((row) => row.user_id)])];
    const { data: profiles, error: profileError } = await supabase.from('profiles').select('id,display_name').in('id', userIds);
    if (profileError) return setNotice(`Impossible de charger les noms : ${profileError.message}`);

    const answerById = new Map((answerRows || []).map((answer) => [answer.id, answer]));
    const questionById = new Map(orderedQuestions.map((question) => [question.id, question]));
    const profileById = new Map((profiles || []).map((profile) => [profile.id, profile]));
    const responseRows = (responseResult.data || []).map((row) => ({
      ...row,
      answer_text: answerById.get(row.answer_id)?.answer_text || 'Réponse indisponible',
      question_prompt: questionById.get(row.question_id)?.prompt || 'Question',
      player_name: profileById.get(row.user_id)?.display_name || 'Joueur',
    }));
    const questionData = orderedQuestions.map((question) => ({
      ...question,
      answers: (answerRows || []).filter((answer) => answer.question_id === question.id),
    }));

    const visibleResultQuestions = isHost
      ? sessionData.mode === 'kahoot' && sessionData.status !== 'finished'
        ? questionData.filter((question) => question.id === sessionData.current_question_id)
        : questionData
      : sessionData.mode === 'kahoot' && sessionData.results_revealed
        ? questionData.filter((question) => question.id === sessionData.current_question_id)
        : sessionData.mode === 'self_paced' && sessionData.status === 'finished'
          ? questionData
          : [];
    const resultEntries = await Promise.all(visibleResultQuestions.map(async (question) => {
      const { data, error } = await supabase.rpc('live_question_results', {
        p_session_id: sessionId,
        p_question_id: question.id,
      });
      return { questionId: question.id, data, error };
    }));
    const resultError = resultEntries.find((entry) => entry.error);
    if (resultError) return setNotice(`Impossible de charger les résultats : ${resultError.error.message}`);

    setSession(sessionData);
    setQuiz(quizResult.data);
    setParticipants(participantRows.map((row) => ({
      ...row,
      display_name: profileById.get(row.user_id)?.display_name || 'Joueur',
    })));
    setQuestions(questionData);
    setResponses(responseRows);
    setResults(Object.fromEntries(resultEntries.map((entry) => [entry.questionId, entry.data || []])));
    setSelections((current) => {
      const next = { ...current };
      responseRows.filter((row) => row.user_id === user.id).forEach((row) => {
        next[row.question_id] = row.answer_id;
      });
      return next;
    });
    setNotice('');
  }, [isHost, sessionId, user.id]);

  useEffect(() => {
    refresh();
    const channel = supabase
      .channel(`live-session-${sessionId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_sessions', filter: `id=eq.${sessionId}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_session_participants', filter: `session_id=eq.${sessionId}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_session_answers', filter: `session_id=eq.${sessionId}` }, refresh)
      .subscribe();
    const poll = window.setInterval(refresh, 2500);
    return () => {
      window.clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [refresh, sessionId]);

  const currentQuestion = questions.find((question) => question.id === session?.current_question_id);
  const ownAnswers = useMemo(() => responses.filter((response) => response.user_id === user.id), [responses, user.id]);
  const hostAnswerCount = responses.filter((response) => response.question_id === currentQuestion?.id).length;
  const totalAnswers = participants.length * questions.length;

  async function runSessionAction(action, args = {}) {
    setBusy(true);
    setNotice('');
    const { error } = await supabase.rpc(action, { p_session_id: sessionId, ...args });
    setBusy(false);
    if (error) return setNotice(error.message);
    await refresh();
  }

  async function submitAnswer(questionId) {
    const answerId = selections[questionId];
    if (!answerId) return setNotice('Choisissez une réponse avant de valider.');
    setBusy(true);
    setNotice('');
    const { error } = await supabase.rpc('submit_live_answer', {
      p_session_id: sessionId,
      p_question_id: questionId,
      p_answer_id: answerId,
    });
    setBusy(false);
    if (error) return setNotice(error.message);
    await refresh();
  }

  if (!session) {
    return <main className="page live-page"><button className="back-link" onClick={onExit}>← Retour</button><div className="empty-state"><p>{notice || 'Chargement de la session…'}</p></div></main>;
  }

  const title = quiz?.title || 'Session de quiz';
  const isKahoot = session.mode === 'kahoot';
  const finished = session.status === 'finished';

  return (
    <main className="page live-page">
      <div className="topline">
        <button className="back-link" onClick={onExit}>← Quitter la session</button>
        <span className={`live-status status-${session.status}`}>{session.status === 'lobby' ? 'Salle d’attente' : finished ? 'Terminée' : 'En direct'}</span>
      </div>
      {notice && <div className="global-notice live-notice" role="alert"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Fermer">×</button></div>}
      <header className="live-heading">
        <p className="eyebrow">{isKahoot ? 'Mode Kahoot' : 'Mode libre'} · Code {session.join_code}</p>
        <h1>{title}</h1>
        <p>{isHost ? 'Partagez le code avec les joueurs connectés, puis suivez leurs réponses.' : 'Session organisée par votre hôte.'}</p>
      </header>

      {isHost ? (
        <section className="host-session">
          <div className="live-overview">
            <div className="join-code-card"><span>Code à partager</span><strong>{session.join_code}</strong><small>{participants.length} participant{participants.length === 1 ? '' : 's'} connecté{participants.length === 1 ? '' : 's'}</small></div>
            <div className="live-stat"><strong>{responses.length}<small>/{totalAnswers || 0}</small></strong><span>réponses reçues</span></div>
            <div className="live-stat"><strong>{totalAnswers ? Math.round((responses.length / totalAnswers) * 100) : 0}%</strong><span>du parcours répondu</span></div>
          </div>

          {session.status === 'lobby' && (
            <section className="live-panel">
              <div className="live-panel-heading"><div><p className="eyebrow">Salle d’attente</p><h2>Les joueurs rejoignent la partie</h2></div><span className="level-count">{participants.length} présent{participants.length === 1 ? '' : 's'}</span></div>
              <ParticipantList participants={participants} />
              <button className="button button-dark" disabled={busy || participants.length === 0} onClick={() => runSessionAction('start_live_session')}>Démarrer la session</button>
            </section>
          )}

          {session.status === 'active' && isKahoot && currentQuestion && (
            <>
              <section className="live-panel host-current-question">
                <div className="live-panel-heading"><div><p className="eyebrow">Question {questions.findIndex((question) => question.id === currentQuestion.id) + 1} / {questions.length}</p><h2>{currentQuestion.prompt}</h2></div><span className="level-count">{hostAnswerCount}/{participants.length} réponses</span></div>
                {currentQuestion.image_url && <img className="live-question-image" src={currentQuestion.image_url} alt={currentQuestion.image_alt || ''} />}
                {!session.results_revealed
                  ? <div className="live-controls"><p>Les réponses individuelles restent visibles pour vous pendant que les joueurs répondent.</p><button className="button button-dark" disabled={busy} onClick={() => runSessionAction('reveal_live_question')}>Fermer et afficher les résultats</button></div>
                  : <>
                    <AnswerResults results={results[currentQuestion.id] || []} />
                    <ResponseTable responses={responses.filter((response) => response.question_id === currentQuestion.id)} />
                    <button className="button button-dark" disabled={busy} onClick={() => runSessionAction('advance_live_question')}>{questions[questions.findIndex((question) => question.id === currentQuestion.id) + 1] ? 'Question suivante' : 'Terminer la session'} →</button>
                  </>}
              </section>
            </>
          )}

          {session.status === 'active' && !isKahoot && (
            <>
              <section className="live-panel">
                <div className="live-panel-heading"><div><p className="eyebrow">Suivi des réponses</p><h2>Progression par joueur</h2></div><button className="button button-outline" disabled={busy} onClick={() => runSessionAction('finish_live_session')}>Terminer la session</button></div>
                <ParticipantProgress participants={participants} responses={responses} questions={questions} />
              </section>
              <section className="live-panel">
                <div className="live-panel-heading"><div><p className="eyebrow">Résultats en direct</p><h2>Répartition par question</h2></div></div>
                {questions.map((question, index) => (
                  <div className="live-question-results" key={question.id}>
                    <h3>Question {index + 1} · {question.prompt}</h3>
                    <AnswerResults results={results[question.id] || []} />
                    <ResponseTable responses={responses.filter((response) => response.question_id === question.id)} />
                  </div>
                ))}
              </section>
            </>
          )}

          {finished && (
            <section className="live-panel">
              <div className="live-panel-heading"><div><p className="eyebrow">Session terminée</p><h2>Résultats finaux</h2></div></div>
              {questions.map((question, index) => (
                <div className="live-question-results" key={question.id}>
                  <h3>Question {index + 1} · {question.prompt}</h3>
                  <AnswerResults results={results[question.id] || []} />
                  <ResponseTable responses={responses.filter((response) => response.question_id === question.id)} />
                </div>
              ))}
            </section>
          )}
        </section>
      ) : (
        <section className="player-session">
          {session.status === 'lobby' && <div className="waiting-message"><span className="waiting-pulse" /><div><strong>En attente du lancement</strong><p>L’organisateur démarrera la session quand tout le monde sera prêt.</p></div></div>}
          {session.status === 'active' && isKahoot && currentQuestion && (
            <section className="live-panel player-current-question">
              <p className="eyebrow">Question {questions.findIndex((question) => question.id === currentQuestion.id) + 1} / {questions.length}</p>
              <h2>{currentQuestion.prompt}</h2>
              {currentQuestion.image_url && <img className="live-question-image" src={currentQuestion.image_url} alt={currentQuestion.image_alt || ''} />}
              {!session.accepting_answers && session.results_revealed
                ? <>
                  <p className="waiting-copy">Voici la répartition des réponses. L’organisateur va lancer la suite.</p>
                  <AnswerResults results={results[currentQuestion.id] || []} />
                  <p className="own-answer">Votre choix : <strong>{responses.find((response) => response.user_id === user.id && response.question_id === currentQuestion.id)?.answer_text || 'Aucune réponse'}</strong></p>
                </>
                : ownAnswers.some((response) => response.question_id === currentQuestion.id)
                  ? <div className="waiting-message"><span className="waiting-pulse" /><div><strong>Réponse enregistrée</strong><p>Attendez que l’organisateur affiche les résultats.</p></div></div>
                  : <AnswerPicker question={currentQuestion} selected={selections[currentQuestion.id]} disabled={busy} onSelect={(answerId) => setSelections((current) => ({ ...current, [currentQuestion.id]: answerId }))} onSubmit={() => submitAnswer(currentQuestion.id)} />}
            </section>
          )}
          {session.status === 'active' && !isKahoot && (
            <section className="self-paced-questions">
              {questions.map((question, index) => {
                const submitted = ownAnswers.find((response) => response.question_id === question.id);
                return (
                  <article className="live-panel self-paced-question" key={question.id}>
                    <p className="eyebrow">Question {index + 1} / {questions.length}</p>
                    <h2>{question.prompt}</h2>
                    {question.image_url && <img className="live-question-image" src={question.image_url} alt={question.image_alt || ''} />}
                    <AnswerPicker question={question} selected={selections[question.id]} disabled={busy} onSelect={(answerId) => setSelections((current) => ({ ...current, [question.id]: answerId }))} onSubmit={() => submitAnswer(question.id)} submitLabel={submitted ? 'Mettre à jour ma réponse' : 'Valider ma réponse'} />
                    {submitted && <p className="saved-answer">Réponse enregistrée : <strong>{submitted.answer_text}</strong></p>}
                  </article>
                );
              })}
            </section>
          )}
          {finished && (
            <section className="live-panel">
              <p className="eyebrow">Session terminée</p>
              <h2>Merci d’avoir joué !</h2>
              {isKahoot && currentQuestion && <AnswerResults results={results[currentQuestion.id] || []} />}
              {!isKahoot && questions.map((question, index) => <div className="live-question-results" key={question.id}><h3>Question {index + 1} · {question.prompt}</h3><AnswerResults results={results[question.id] || []} /><p className="own-answer">Votre choix : <strong>{ownAnswers.find((response) => response.question_id === question.id)?.answer_text || 'Aucune réponse'}</strong></p></div>)}
            </section>
          )}
        </section>
      )}
    </main>
  );
}

function ParticipantList({ participants }) {
  if (!participants.length) return <p className="quiet-copy">Aucun joueur n’a rejoint. Partagez le code de session.</p>;
  return <div className="participant-chips">{participants.map((participant) => <span className="participant-chip" key={participant.user_id}><span>{participant.display_name.slice(0, 1).toUpperCase()}</span>{participant.display_name}</span>)}</div>;
}

function ParticipantProgress({ participants, responses, questions }) {
  if (!participants.length) return <p className="quiet-copy">Les joueurs apparaîtront ici dès qu’ils auront rejoint la salle.</p>;
  return (
    <div className="session-table-wrap">
      <table className="session-table">
        <thead><tr><th>Joueur</th><th>Réponses</th><th>Progression</th></tr></thead>
        <tbody>{participants.map((participant) => {
          const answered = responses.filter((response) => response.user_id === participant.user_id).length;
          const percent = questions.length ? Math.round(answered * 100 / questions.length) : 0;
          return <tr key={participant.user_id}><td>{participant.display_name}</td><td>{answered}/{questions.length}</td><td><div className="session-progress"><span style={{ width: `${percent}%` }} /></div>{percent}%</td></tr>;
        })}</tbody>
      </table>
    </div>
  );
}

function ResponseTable({ responses }) {
  if (!responses.length) return <p className="quiet-copy">Aucune réponse pour le moment.</p>;
  return (
    <div className="session-table-wrap">
      <table className="session-table response-table">
        <thead><tr><th>Joueur</th><th>Réponse choisie</th><th>Heure</th></tr></thead>
        <tbody>{responses.map((response) => <tr key={`${response.user_id}-${response.question_id}`}><td>{response.player_name}</td><td>{response.answer_text}</td><td>{new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(response.answered_at))}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

function AnswerResults({ results }) {
  if (!results.length) return <p className="quiet-copy">Les résultats apparaîtront dès la première réponse.</p>;
  return (
    <div className="answer-results">
      {results.map((result) => <div className={`answer-result ${result.is_correct ? 'correct' : ''}`} key={result.answer_id}>
        <div className="answer-result-label"><span>{result.answer_text}</span><strong>{result.response_count} · {result.percentage}%</strong></div>
        <div className="session-progress"><span style={{ width: `${result.percentage}%` }} /></div>
      </div>)}
    </div>
  );
}

function AnswerPicker({ question, selected, disabled, onSelect, onSubmit, submitLabel = 'Valider ma réponse' }) {
  return (
    <>
      <div className="live-answer-options">
        {question.answers.map((answer, index) => <button key={answer.id} type="button" className={selected === answer.id ? 'chosen' : ''} disabled={disabled} onClick={() => onSelect(answer.id)}><span>{String.fromCharCode(65 + index)}</span>{answer.answer_text}</button>)}
      </div>
      <button className="button button-dark" disabled={disabled || !selected} onClick={onSubmit}>{disabled ? 'Enregistrement…' : submitLabel}</button>
    </>
  );
}
