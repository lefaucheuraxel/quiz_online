import React from 'react';

export default function AdminQuizList({ quizzes, demo, busy, onDetails, onToggle, onDelete }) {
  return (
    <div className="admin-quiz-list">
      {quizzes.map((quiz) => (
        <div className="admin-quiz-row" key={quiz.id}>
          <div><span className="category-chip">{quiz.category}</span><h3>{quiz.title}</h3><p>{quiz.description || 'Aucune description pour le moment.'}</p></div>
          <div className="admin-quiz-actions">
            <span className={`publish-state ${quiz.published ? 'is-published' : ''}`}>{quiz.published ? 'Publié' : 'Brouillon'}</span>
            {!demo && <button className="button button-outline" onClick={() => onDetails(quiz)}>Détails</button>}
            <button className="button button-outline" onClick={() => onToggle(quiz)}>{quiz.published ? 'Masquer' : 'Publier'}</button>
            {!demo && <button className="button button-danger" disabled={busy} onClick={() => onDelete(quiz)}>Supprimer</button>}
          </div>
        </div>
      ))}
    </div>
  );
}
